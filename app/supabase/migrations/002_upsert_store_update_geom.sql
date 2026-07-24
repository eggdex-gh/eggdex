-- When a store already exists (same chain+zip+address), refresh geom/city
-- so a corrected geocode is not stuck on a bad prior insert.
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
