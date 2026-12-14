BEGIN;

ALTER TABLE routes
ADD COLUMN IF NOT EXISTS name VARCHAR(100),
ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE routes r
SET name = sl.name || ' → ' || el.name
FROM locations sl, locations el
WHERE r.name IS NULL
  AND sl.id = r.start_location_id
  AND el.id = r.end_location_id;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM routes
    WHERE start_location_id IS NOT NULL
      AND end_location_id IS NOT NULL
    GROUP BY start_location_id, end_location_id
    HAVING COUNT(*) > 1
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'routes_start_end_unique'
    ) THEN
      ALTER TABLE routes
      ADD CONSTRAINT routes_start_end_unique
      UNIQUE (start_location_id, end_location_id);
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_routes_active
ON routes(active);

COMMIT;
