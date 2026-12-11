BEGIN;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS verification_status VARCHAR(20),
ADD COLUMN IF NOT EXISTS verification_reason TEXT,
ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS verification_updated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_verification_status_check'
  ) THEN
    ALTER TABLE users
    ADD CONSTRAINT users_verification_status_check
    CHECK (
      verification_status IS NULL
      OR verification_status IN ('pending', 'verified', 'rejected', 'suspended')
    );
  END IF;
END $$;

-- Option 1 Safe Backfill:
-- Existing drivers with is_verified = false -> 'pending'
-- Existing drivers with is_verified = true  -> 'verified'
-- Passengers and admins remain NULL
UPDATE users u
SET verification_status = CASE
      WHEN u.is_verified = TRUE THEN 'verified'
      ELSE 'pending'
    END,
    verified_at = CASE
      WHEN u.is_verified = TRUE THEN COALESCE(u.verified_at, NOW())
      ELSE NULL
    END,
    verification_updated_at = NOW()
FROM user_roles r
WHERE r.id = u.role_id
  AND r.role_name = 'driver'
  AND u.verification_status IS NULL;

CREATE INDEX IF NOT EXISTS idx_users_verification_status
ON users (verification_status)
WHERE verification_status IS NOT NULL;

COMMIT;
