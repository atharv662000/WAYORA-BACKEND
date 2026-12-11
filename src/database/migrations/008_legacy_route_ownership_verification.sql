BEGIN;

DO $$
DECLARE
  legacy_route_id UUID := '82bfd1d3-2f49-4d52-b11a-3e32999bf8cc';
  legacy_owner_id UUID := 'af3aea35-5a0a-44a8-abf6-7a64c0eb2480';
  fallback_admin_id UUID;
  ride_count INTEGER;
  distinct_driver_count INTEGER;
  matching_driver_ride_count INTEGER;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM routes
    WHERE id = legacy_route_id
      AND created_by = legacy_owner_id
  ) THEN
    RAISE NOTICE
      'Legacy route ownership is already repaired or the route is not legacy-owned; no change needed.';
    RETURN;
  END IF;

  SELECT COUNT(*), COUNT(DISTINCT ri.driver_id)
  INTO ride_count, distinct_driver_count
  FROM rides ri
  WHERE ri.route_id = legacy_route_id;

  SELECT COUNT(*)
  INTO matching_driver_ride_count
  FROM rides ri
  WHERE ri.route_id = legacy_route_id
    AND ri.driver_id = legacy_owner_id;

  IF ride_count > 0
     AND distinct_driver_count = 1
     AND matching_driver_ride_count = ride_count
  THEN
    RAISE NOTICE
      'Preserving route owner: all rides on route % are owned by driver %.',
      legacy_route_id,
      legacy_owner_id;
    RETURN;
  END IF;

  SELECT u.id
  INTO fallback_admin_id
  FROM users u
  JOIN user_roles r ON r.id = u.role_id
  WHERE r.role_name = 'admin'
    AND u.is_active = true
  ORDER BY u.created_at ASC
  LIMIT 1;

  IF fallback_admin_id IS NULL THEN
    RAISE EXCEPTION
      'Cannot repair legacy route %: no active admin is available.',
      legacy_route_id;
  END IF;

  UPDATE routes
  SET created_by = fallback_admin_id
  WHERE id = legacy_route_id
    AND created_by = legacy_owner_id;
END $$;

COMMIT;

-- Verification queries:
-- SELECT r.id, r.created_by, u.full_name, ur.role_name
-- FROM routes r
-- JOIN users u ON u.id = r.created_by
-- JOIN user_roles ur ON ur.id = u.role_id
-- WHERE r.id = '82bfd1d3-2f49-4d52-b11a-3e32999bf8cc';
--
-- SELECT COUNT(*) AS ride_count,
--        COUNT(DISTINCT driver_id) AS distinct_driver_count
-- FROM rides
-- WHERE route_id = '82bfd1d3-2f49-4d52-b11a-3e32999bf8cc';
--
-- SELECT COUNT(*) AS matching_owner_ride_count
-- FROM rides
-- WHERE route_id = '82bfd1d3-2f49-4d52-b11a-3e32999bf8cc'
--   AND driver_id = 'af3aea35-5a0a-44a8-abf6-7a64c0eb2480';
--
-- SELECT COUNT(*) AS stop_count
-- FROM route_stops
-- WHERE route_id = '82bfd1d3-2f49-4d52-b11a-3e32999bf8cc';
--
-- SELECT COUNT(*) AS booking_count
-- FROM bookings b
-- JOIN rides ri ON ri.id = b.ride_id
-- WHERE ri.route_id = '82bfd1d3-2f49-4d52-b11a-3e32999bf8cc';
