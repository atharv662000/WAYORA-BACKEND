BEGIN;

ALTER TABLE routes
ADD COLUMN created_by UUID;

UPDATE routes
SET created_by = 'af3aea35-5a0a-44a8-abf6-7a64c0eb2480'
WHERE created_by IS NULL;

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
