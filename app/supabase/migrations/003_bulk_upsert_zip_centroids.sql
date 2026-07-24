-- Bulk load US ZIP centroids (used by scripts/seed-zips.ts).
CREATE OR REPLACE FUNCTION bulk_upsert_zip_centroids(rows jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  n integer;
BEGIN
  INSERT INTO zip_centroids (zip, city, state_code, geom)
  SELECT
    r->>'zip',
    NULLIF(r->>'city', ''),
    (r->>'state')::char(2),
    geography_point((r->>'lng')::double precision, (r->>'lat')::double precision)
  FROM jsonb_array_elements(rows) AS r
  WHERE r->>'zip' ~ '^\d{5}$'
    AND r->>'state' ~ '^[A-Z]{2}$'
    AND (r->>'lat')::double precision BETWEEN -90 AND 90
    AND (r->>'lng')::double precision BETWEEN -180 AND 180
  ON CONFLICT (zip) DO UPDATE SET
    city = EXCLUDED.city,
    state_code = EXCLUDED.state_code,
    geom = EXCLUDED.geom;

  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

GRANT EXECUTE ON FUNCTION bulk_upsert_zip_centroids TO service_role;
