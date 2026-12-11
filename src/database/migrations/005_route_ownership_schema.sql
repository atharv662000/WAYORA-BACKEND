BEGIN;

ALTER TABLE routes
ADD COLUMN created_by UUID;

DO $$
DECLARE
  fallback_owner UUID;
BEGIN
  SELECT u.id INTO fallback_owner
  FROM users u
  JOIN user_roles r ON r.id = u.role_id
  WHERE r.role_name = 'admin'
  ORDER BY u.created_at ASC
  LIMIT 1;

  IF fallback_owner IS NULL THEN
    RAISE NOTICE 'No admin account available; legacy routes remain unowned.';
  ELSE
    UPDATE routes
    SET created_by = fallback_owner
    WHERE created_by IS NULL;
  END IF;
END $$;

ALTER TABLE routes
ALTER COLUMN created_by SET NOT NULL;

ALTER TABLE routes
ADD CONSTRAINT fk_routes_created_by
FOREIGN KEY (created_by)
REFERENCES users(id)
ON DELETE RESTRICT;

CREATE INDEX idx_routes_created_by
ON routes(created_by);

COMMIT;
