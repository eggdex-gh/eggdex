-- Lock the public write path down to the Edge Function, fix the brand filter,
-- and move the Trends aggregates server-side.
--
-- Supabase's ALTER DEFAULT PRIVILEGES grants ALL on every new function in
-- `public` to anon/authenticated, so the SECURITY DEFINER upserts below were
-- directly callable with the public anon key -- bypassing RLS, the payload
-- validation in submit-price, and its rate limiting. Every new function added
-- here therefore needs an explicit REVOKE.
--
-- postgis lives in `public` and pgcrypto in `extensions` on this project, so
-- pinned search_paths must list both.

-- ---------------------------------------------------------------------------
-- 1. Revoke the anon/authenticated write RPCs
-- ---------------------------------------------------------------------------

REVOKE ALL ON FUNCTION upsert_store_location(
  TEXT, TEXT, TEXT, CHAR(2), TEXT, DOUBLE PRECISION, DOUBLE PRECISION, UUID
) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION upsert_zip_centroid(
  TEXT, TEXT, CHAR(2), DOUBLE PRECISION, DOUBLE PRECISION
) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION bulk_upsert_zip_centroids(jsonb)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION upsert_store_location(
  TEXT, TEXT, TEXT, CHAR(2), TEXT, DOUBLE PRECISION, DOUBLE PRECISION, UUID
) TO service_role;

GRANT EXECUTE ON FUNCTION upsert_zip_centroid(
  TEXT, TEXT, CHAR(2), DOUBLE PRECISION, DOUBLE PRECISION
) TO service_role;

GRANT EXECUTE ON FUNCTION bulk_upsert_zip_centroids(jsonb) TO service_role;

-- ---------------------------------------------------------------------------
-- 2. Pin search_path on the SECURITY DEFINER functions
-- ---------------------------------------------------------------------------

ALTER FUNCTION upsert_store_location(
  TEXT, TEXT, TEXT, CHAR(2), TEXT, DOUBLE PRECISION, DOUBLE PRECISION, UUID
) SET search_path = public, extensions, pg_temp;

ALTER FUNCTION upsert_zip_centroid(
  TEXT, TEXT, CHAR(2), DOUBLE PRECISION, DOUBLE PRECISION
) SET search_path = public, extensions, pg_temp;

ALTER FUNCTION bulk_upsert_zip_centroids(jsonb)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION geography_point(DOUBLE PRECISION, DOUBLE PRECISION)
  SET search_path = public, extensions, pg_temp;

-- ---------------------------------------------------------------------------
-- 3. Least-privilege table grants
--
-- RLS already blocks anon writes, but the blanket GRANT ALL means a future
-- permissive policy (or a disabled RLS toggle) would immediately expose
-- writes. Reads stay open; the service role is untouched.
-- ---------------------------------------------------------------------------

REVOKE ALL ON TABLE brands, store_chains, zip_centroids, store_locations, price_observations
  FROM anon, authenticated;
GRANT SELECT ON TABLE brands, store_chains, zip_centroids, store_locations, price_observations
  TO anon, authenticated;

-- Never client-readable: invite hashes and rate-limit buckets.
REVOKE ALL ON TABLE invite_codes, submit_rate_limits FROM anon, authenticated;

-- Views run as their owner by default, which would bypass RLS on the tables
-- underneath if a policy is ever narrowed.
ALTER VIEW store_latest_prices SET (security_invoker = true);
ALTER VIEW avg_unit_cost_trusted SET (security_invoker = true);

-- ---------------------------------------------------------------------------
-- 4. Brand filter + planar bbox
--
-- Brand: substring match instead of an exact ILIKE. The previous
-- `po.brand ILIKE filter_brand` had no wildcards, so the map's free-text brand
-- box matched only complete brand names ('Great' returned 0 rows, 'Great Value'
-- returned 92). position() avoids building a LIKE pattern so a user typing %
-- or _ cannot inject wildcards.
--
-- Bbox: casting ST_MakeEnvelope to geography makes edges great-circle arcs
-- that bow poleward — Miami (25.76°) fell below the "lat 24" south edge, and
-- Honolulu was invisible at wide zooms. Use planar && against the screen
-- rectangle (correct for a map viewport) and clamp wrapped map.getBounds().
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS store_locations_geom_planar_idx
  ON store_locations USING GIST ((geom::geometry));

CREATE OR REPLACE FUNCTION get_observations_in_bbox(
  min_lng DOUBLE PRECISION,
  min_lat DOUBLE PRECISION,
  max_lng DOUBLE PRECISION,
  max_lat DOUBLE PRECISION,
  include_unverified BOOLEAN DEFAULT false,
  filter_brand TEXT DEFAULT NULL,
  filter_organic BOOLEAN DEFAULT NULL,
  filter_cage_free BOOLEAN DEFAULT NULL,
  filter_free_range BOOLEAN DEFAULT NULL,
  filter_pasture BOOLEAN DEFAULT NULL,
  filter_purchased BOOLEAN DEFAULT NULL,
  limit_n INTEGER DEFAULT 500
)
RETURNS TABLE (
  observation_id UUID,
  store_location_id UUID,
  chain_name TEXT,
  address TEXT,
  city TEXT,
  state_code CHAR(2),
  zip TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  brand TEXT,
  price NUMERIC,
  count INTEGER,
  unit_cost NUMERIC,
  size egg_size,
  color egg_color,
  is_organic BOOLEAN,
  is_cage_free BOOLEAN,
  is_free_range BOOLEAN,
  is_pasture_raised BOOLEAN,
  purchased BOOLEAN,
  observed_at TIMESTAMPTZ,
  source observation_source,
  trust observation_trust,
  submitter_label TEXT
)
LANGUAGE sql
STABLE
SET search_path = public, extensions, pg_temp
AS $$
  SELECT
    po.id,
    po.store_location_id,
    sl.chain_name,
    sl.address,
    sl.city,
    sl.state_code,
    sl.zip,
    ST_Y(sl.geom::geometry),
    ST_X(sl.geom::geometry),
    po.brand,
    po.price,
    po.count,
    po.unit_cost,
    po.size,
    po.color,
    po.is_organic,
    po.is_cage_free,
    po.is_free_range,
    po.is_pasture_raised,
    po.purchased,
    po.observed_at,
    po.source,
    po.trust,
    po.submitter_label
  FROM price_observations po
  JOIN store_locations sl ON sl.id = po.store_location_id
  WHERE (sl.geom::geometry) && ST_MakeEnvelope(
    GREATEST(LEAST(min_lng, max_lng), -180),
    GREATEST(LEAST(min_lat, max_lat), -90),
    LEAST(GREATEST(min_lng, max_lng), 180),
    LEAST(GREATEST(min_lat, max_lat), 90),
    4326
  )
  AND (include_unverified OR po.trust IN ('verified', 'eggregator'))
  AND (
    filter_brand IS NULL
    OR btrim(filter_brand) = ''
    OR position(lower(btrim(filter_brand)) in lower(po.brand)) > 0
  )
  AND (filter_organic IS NULL OR po.is_organic = filter_organic)
  AND (filter_cage_free IS NULL OR po.is_cage_free = filter_cage_free)
  AND (filter_free_range IS NULL OR po.is_free_range = filter_free_range)
  AND (filter_pasture IS NULL OR po.is_pasture_raised = filter_pasture)
  AND (filter_purchased IS NULL OR po.purchased = filter_purchased)
  ORDER BY po.observed_at DESC
  LIMIT GREATEST(1, LEAST(limit_n, 2000));
$$;

-- ---------------------------------------------------------------------------
-- 5. Atomic rate limiting
--
-- submit-price previously did SELECT-then-UPDATE, so concurrent requests all
-- read the same hit_count and raced past the cap. The upsert below takes a row
-- lock, serialising concurrent bumps. Returns true when the caller is allowed.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION bump_rate_limit(
  p_bucket TEXT,
  p_window_seconds INTEGER,
  p_max_hits INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_hits INTEGER;
  v_cutoff TIMESTAMPTZ := now() - make_interval(secs => GREATEST(p_window_seconds, 1));
BEGIN
  INSERT INTO submit_rate_limits AS srl (bucket_key, window_start, hit_count)
  VALUES (p_bucket, now(), 1)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    window_start = CASE
      WHEN srl.window_start < v_cutoff THEN now()
      ELSE srl.window_start
    END,
    hit_count = CASE
      WHEN srl.window_start < v_cutoff THEN 1
      ELSE srl.hit_count + 1
    END
  RETURNING srl.hit_count INTO v_hits;

  RETURN v_hits <= GREATEST(p_max_hits, 1);
END;
$$;

REVOKE ALL ON FUNCTION bump_rate_limit(TEXT, INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION bump_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

-- ---------------------------------------------------------------------------
-- 6. Server-side Trends aggregates
--
-- The client previously pulled a capped 800-row bbox sample and averaged it in
-- JavaScript, which both truncated as data grew and silently dropped Alaska
-- and Hawaii (its bbox stopped at -125 longitude).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION get_trends_overview(
  days_back INTEGER DEFAULT 90,
  include_unverified BOOLEAN DEFAULT false
)
RETURNS TABLE (
  avg_unit_cost NUMERIC,
  sample_count INTEGER,
  location_count INTEGER,
  last_observed_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SET search_path = public, extensions, pg_temp
AS $$
  SELECT
    ROUND(AVG(po.unit_cost)::numeric, 4),
    COUNT(*)::integer,
    COUNT(DISTINCT po.store_location_id)::integer,
    MAX(po.observed_at)
  FROM price_observations po
  WHERE po.observed_at >= now() - make_interval(days => GREATEST(days_back, 1))
    AND (include_unverified OR po.trust IN ('verified', 'eggregator'));
$$;

CREATE OR REPLACE FUNCTION get_brand_unit_cost_stats(
  days_back INTEGER DEFAULT 90,
  include_unverified BOOLEAN DEFAULT false,
  limit_n INTEGER DEFAULT 12
)
RETURNS TABLE (
  brand TEXT,
  avg_unit_cost NUMERIC,
  min_unit_cost NUMERIC,
  sample_count INTEGER
)
LANGUAGE sql
STABLE
SET search_path = public, extensions, pg_temp
AS $$
  SELECT
    po.brand,
    ROUND(AVG(po.unit_cost)::numeric, 4),
    ROUND(MIN(po.unit_cost)::numeric, 4),
    COUNT(*)::integer
  FROM price_observations po
  WHERE po.observed_at >= now() - make_interval(days => GREATEST(days_back, 1))
    AND (include_unverified OR po.trust IN ('verified', 'eggregator'))
  GROUP BY po.brand
  ORDER BY AVG(po.unit_cost) ASC
  LIMIT GREATEST(1, LEAST(limit_n, 100));
$$;

-- p_direction: 'low' for the cheapest observations, 'high' for the priciest.
CREATE OR REPLACE FUNCTION get_price_extremes(
  p_direction TEXT DEFAULT 'low',
  days_back INTEGER DEFAULT 90,
  include_unverified BOOLEAN DEFAULT false,
  limit_n INTEGER DEFAULT 8
)
RETURNS TABLE (
  observation_id UUID,
  store_location_id UUID,
  chain_name TEXT,
  address TEXT,
  city TEXT,
  state_code CHAR(2),
  zip TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  brand TEXT,
  price NUMERIC,
  count INTEGER,
  unit_cost NUMERIC,
  size egg_size,
  color egg_color,
  is_organic BOOLEAN,
  is_cage_free BOOLEAN,
  is_free_range BOOLEAN,
  is_pasture_raised BOOLEAN,
  purchased BOOLEAN,
  observed_at TIMESTAMPTZ,
  source observation_source,
  trust observation_trust,
  submitter_label TEXT
)
LANGUAGE sql
STABLE
SET search_path = public, extensions, pg_temp
AS $$
  SELECT
    po.id,
    po.store_location_id,
    sl.chain_name,
    sl.address,
    sl.city,
    sl.state_code,
    sl.zip,
    ST_Y(sl.geom::geometry),
    ST_X(sl.geom::geometry),
    po.brand,
    po.price,
    po.count,
    po.unit_cost,
    po.size,
    po.color,
    po.is_organic,
    po.is_cage_free,
    po.is_free_range,
    po.is_pasture_raised,
    po.purchased,
    po.observed_at,
    po.source,
    po.trust,
    po.submitter_label
  FROM price_observations po
  JOIN store_locations sl ON sl.id = po.store_location_id
  WHERE po.observed_at >= now() - make_interval(days => GREATEST(days_back, 1))
    AND (include_unverified OR po.trust IN ('verified', 'eggregator'))
  ORDER BY
    CASE WHEN lower(p_direction) = 'high' THEN po.unit_cost END DESC NULLS LAST,
    CASE WHEN lower(p_direction) = 'high' THEN NULL ELSE po.unit_cost END ASC NULLS LAST
  LIMIT GREATEST(1, LEAST(limit_n, 100));
$$;

GRANT EXECUTE ON FUNCTION get_trends_overview(INTEGER, BOOLEAN)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_brand_unit_cost_stats(INTEGER, BOOLEAN, INTEGER)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_price_extremes(TEXT, INTEGER, BOOLEAN, INTEGER)
  TO anon, authenticated;
