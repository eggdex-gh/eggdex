-- Planar bbox for map/trends viewports + national Trends overview RPC.
-- (004 already landed on remote; these follow-ups are additive.)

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

GRANT EXECUTE ON FUNCTION get_observations_in_bbox(
  DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION,
  BOOLEAN, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, INTEGER
) TO anon, authenticated;

GRANT EXECUTE ON FUNCTION get_trends_overview(INTEGER, BOOLEAN)
  TO anon, authenticated;
