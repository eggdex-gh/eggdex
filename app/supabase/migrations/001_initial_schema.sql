-- EggDex initial schema: PostGIS, stores, observations, invites, lookups

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Lookup: brands
CREATE TABLE brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Lookup: store chains
CREATE TABLE store_chains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Zip centroids for map fallback / fly-to
CREATE TABLE zip_centroids (
  zip TEXT PRIMARY KEY,
  city TEXT,
  state_code CHAR(2) NOT NULL,
  geom GEOGRAPHY(POINT, 4326) NOT NULL
);

CREATE INDEX zip_centroids_geom_idx ON zip_centroids USING GIST (geom);
CREATE INDEX zip_centroids_state_idx ON zip_centroids (state_code);

-- Physical store locations
CREATE TABLE store_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id UUID REFERENCES store_chains(id) ON DELETE SET NULL,
  chain_name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  state_code CHAR(2) NOT NULL,
  zip TEXT NOT NULL,
  geom GEOGRAPHY(POINT, 4326) NOT NULL,
  place_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX store_locations_geom_idx ON store_locations USING GIST (geom);
CREATE INDEX store_locations_zip_idx ON store_locations (zip);
CREATE INDEX store_locations_chain_idx ON store_locations (chain_name);

-- Price observations
CREATE TYPE observation_source AS ENUM ('seed', 'user');
CREATE TYPE observation_trust AS ENUM ('verified', 'eggregator', 'unverified');
CREATE TYPE egg_size AS ENUM ('S', 'M', 'L', 'XL');
CREATE TYPE egg_color AS ENUM ('white', 'brown');

CREATE TABLE price_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_location_id UUID NOT NULL REFERENCES store_locations(id) ON DELETE CASCADE,
  brand TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  count INTEGER NOT NULL CHECK (count > 0),
  unit_cost NUMERIC(10, 4) NOT NULL CHECK (unit_cost >= 0),
  size egg_size NOT NULL DEFAULT 'L',
  color egg_color NOT NULL DEFAULT 'white',
  is_organic BOOLEAN NOT NULL DEFAULT false,
  is_cage_free BOOLEAN NOT NULL DEFAULT false,
  is_free_range BOOLEAN NOT NULL DEFAULT false,
  is_pasture_raised BOOLEAN NOT NULL DEFAULT false,
  purchased BOOLEAN NOT NULL DEFAULT false,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source observation_source NOT NULL DEFAULT 'user',
  trust observation_trust NOT NULL DEFAULT 'unverified',
  submitter_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX price_obs_store_idx ON price_observations (store_location_id);
CREATE INDEX price_obs_observed_idx ON price_observations (observed_at DESC);
CREATE INDEX price_obs_trust_idx ON price_observations (trust);
CREATE INDEX price_obs_brand_idx ON price_observations (brand);

-- Invite codes for authorized eggregators (store hash only)
CREATE TABLE invite_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  max_uses INTEGER, -- NULL = unlimited
  uses_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ
);

-- Simple rate-limit buckets (used by Edge Function via service role)
CREATE TABLE submit_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  hit_count INTEGER NOT NULL DEFAULT 0
);

-- Latest observation per store (for map pins)
CREATE OR REPLACE VIEW store_latest_prices AS
SELECT DISTINCT ON (po.store_location_id)
  po.id AS observation_id,
  po.store_location_id,
  sl.chain_name,
  sl.address,
  sl.city,
  sl.state_code,
  sl.zip,
  ST_Y(sl.geom::geometry) AS lat,
  ST_X(sl.geom::geometry) AS lng,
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
ORDER BY po.store_location_id, po.observed_at DESC;

-- National average unit cost (verified + eggregator)
CREATE OR REPLACE VIEW avg_unit_cost_trusted AS
SELECT
  ROUND(AVG(unit_cost)::numeric, 4) AS avg_unit_cost,
  COUNT(*)::integer AS sample_count,
  MAX(observed_at) AS last_observed_at
FROM price_observations
WHERE trust IN ('verified', 'eggregator');

-- Bbox map query RPC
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
  WHERE ST_Intersects(
    sl.geom,
    ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)::geography
  )
  AND (include_unverified OR po.trust IN ('verified', 'eggregator'))
  AND (filter_brand IS NULL OR po.brand ILIKE filter_brand)
  AND (filter_organic IS NULL OR po.is_organic = filter_organic)
  AND (filter_cage_free IS NULL OR po.is_cage_free = filter_cage_free)
  AND (filter_free_range IS NULL OR po.is_free_range = filter_free_range)
  AND (filter_pasture IS NULL OR po.is_pasture_raised = filter_pasture)
  AND (filter_purchased IS NULL OR po.purchased = filter_purchased)
  ORDER BY po.observed_at DESC
  LIMIT GREATEST(1, LEAST(limit_n, 2000));
$$;

-- Zip lookup for fly-to
CREATE OR REPLACE FUNCTION lookup_zip(p_zip TEXT)
RETURNS TABLE (
  zip TEXT,
  city TEXT,
  state_code CHAR(2),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    z.zip,
    z.city,
    z.state_code,
    ST_Y(z.geom::geometry),
    ST_X(z.geom::geometry)
  FROM zip_centroids z
  WHERE z.zip = p_zip
  LIMIT 1;
$$;

-- Trends helper: daily avg unit cost
CREATE OR REPLACE FUNCTION get_daily_avg_unit_cost(
  days_back INTEGER DEFAULT 90,
  include_unverified BOOLEAN DEFAULT false
)
RETURNS TABLE (
  day DATE,
  avg_unit_cost NUMERIC,
  sample_count INTEGER
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    (po.observed_at AT TIME ZONE 'UTC')::date AS day,
    ROUND(AVG(po.unit_cost)::numeric, 4) AS avg_unit_cost,
    COUNT(*)::integer AS sample_count
  FROM price_observations po
  WHERE po.observed_at >= now() - (days_back || ' days')::interval
    AND (include_unverified OR po.trust IN ('verified', 'eggregator'))
  GROUP BY 1
  ORDER BY 1;
$$;

-- RLS
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_chains ENABLE ROW LEVEL SECURITY;
ALTER TABLE zip_centroids ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE submit_rate_limits ENABLE ROW LEVEL SECURITY;

-- Public read on lookups + stores + observations
CREATE POLICY brands_public_read ON brands FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY chains_public_read ON store_chains FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY zip_public_read ON zip_centroids FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY stores_public_read ON store_locations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY prices_public_read ON price_observations FOR SELECT TO anon, authenticated USING (true);

-- No direct public writes — Edge Function / service role only
-- (service role bypasses RLS)

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON brands, store_chains, zip_centroids, store_locations, price_observations TO anon, authenticated;
GRANT SELECT ON store_latest_prices, avg_unit_cost_trusted TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_observations_in_bbox TO anon, authenticated;
GRANT EXECUTE ON FUNCTION lookup_zip TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_daily_avg_unit_cost TO anon, authenticated;

-- Helpers for seed scripts / Edge Function (service role)
CREATE OR REPLACE FUNCTION geography_point(lng DOUBLE PRECISION, lat DOUBLE PRECISION)
RETURNS GEOGRAPHY
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography;
$$;

CREATE OR REPLACE FUNCTION upsert_zip_centroid(
  p_zip TEXT,
  p_city TEXT,
  p_state CHAR(2),
  p_lng DOUBLE PRECISION,
  p_lat DOUBLE PRECISION
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO zip_centroids (zip, city, state_code, geom)
  VALUES (p_zip, p_city, p_state, geography_point(p_lng, p_lat))
  ON CONFLICT (zip) DO UPDATE SET
    city = EXCLUDED.city,
    state_code = EXCLUDED.state_code,
    geom = EXCLUDED.geom;
END;
$$;

CREATE OR REPLACE FUNCTION upsert_store_location(
  p_chain_name TEXT,
  p_address TEXT,
  p_city TEXT,
  p_state CHAR(2),
  p_zip TEXT,
  p_lng DOUBLE PRECISION,
  p_lat DOUBLE PRECISION,
  p_chain_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  store_id UUID;
BEGIN
  SELECT id INTO store_id
  FROM store_locations
  WHERE chain_name = p_chain_name
    AND zip = p_zip
    AND address IS NOT DISTINCT FROM p_address
  LIMIT 1;

  IF store_id IS NULL THEN
    INSERT INTO store_locations (chain_id, chain_name, address, city, state_code, zip, geom)
    VALUES (p_chain_id, p_chain_name, p_address, p_city, p_state, p_zip, geography_point(p_lng, p_lat))
    RETURNING id INTO store_id;
  ELSE
    UPDATE store_locations
    SET
      city = COALESCE(p_city, city),
      state_code = p_state,
      geom = geography_point(p_lng, p_lat),
      chain_id = COALESCE(p_chain_id, chain_id),
      updated_at = NOW()
    WHERE id = store_id;
  END IF;

  RETURN store_id;
END;
$$;

