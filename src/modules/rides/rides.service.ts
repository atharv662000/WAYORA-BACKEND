import { notifyRidePassengers } from '../../utils/notify.js';
import {
  deleteRideById,
  findDriverVerificationStatus,
  findRideRouteOwnership,
  findRideDetailsById,
  findRideOwnershipAndSeats,
  findRides,
  findRidesByDriverId,
  findVehicleOwnerById,
  insertRide,
  rideHasBookings,
  updateRideById,
} from './rides.repository.js';
import { sanitizePublicRide } from './rides.privacy.js';
import type {
  CreateRideInput,
  ListRidesQuery,
  UpdateRideInput,
} from './rides.types.js';

export class RideServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export function validateRideRouteOwnership(
  route: { created_by: string } | null,
  _userId: string,
  _userRole: string,
) {
  if (!route) {
    throw new RideServiceError(404, 'Route not found.');
  }
}

export function validateDriverRideApproval(
  driver: {
    is_active: boolean;
    verification_status: string | null;
    verification_reason: string | null;
    role_name: string;
  } | null,
) {
  if (!driver || driver.role_name !== 'driver') {
    throw new RideServiceError(
      403,
      'A driver account is required to publish rides.',
    );
  }
  if (!driver.is_active) {
    throw new RideServiceError(
      403,
      'Your account is inactive or unavailable.',
    );
  }

  if (driver.verification_status !== 'verified') {
    const reasonSuffix = driver.verification_reason
      ? ` Reason: ${driver.verification_reason}`
      : '';
    if (driver.verification_status === 'rejected') {
      throw new RideServiceError(
        403,
        `Your driver verification was rejected and you cannot publish rides.${reasonSuffix}`,
      );
    }
    if (driver.verification_status === 'suspended') {
      throw new RideServiceError(
        403,
        `Your driver account is suspended and cannot publish rides.${reasonSuffix}`,
      );
    }
    throw new RideServiceError(
      403,
      'Your driver account is pending admin verification. You can publish rides once verified.',
    );
  }
}

export async function createRideService(
  driverId: string,
  userRole: string,
  input: CreateRideInput,
) {
  if (userRole !== 'admin' && userRole !== 'driver') {
    throw new RideServiceError(
      403,
      'A driver account is required to publish rides.',
    );
  }

  if (userRole === 'driver') {
    const driver = await findDriverVerificationStatus(driverId);
    validateDriverRideApproval(driver);
  }

  if (input.available_seats > input.total_seats) {
    throw new RideServiceError(400, 'available_seats cannot exceed total_seats.');
  }

  const vehicle = await findVehicleOwnerById(input.vehicle_id);
  if (!vehicle) {
    throw new RideServiceError(404, 'Vehicle not found.');
  }

  if (userRole !== 'admin' && vehicle.user_id !== driverId) {
    throw new RideServiceError(
      403,
      'You can only create rides with your own vehicle.',
    );
  }

  const route = await findRideRouteOwnership(input.route_id);
  validateRideRouteOwnership(route, driverId, userRole);

  return insertRide(driverId, input);
}

export async function getRidesService(query: ListRidesQuery) {
  const rides = await findRides(query);
  return rides.map((ride: Record<string, unknown>) => sanitizePublicRide(ride));
}

export async function getMyRidesService(driverId: string) {
  return findRidesByDriverId(driverId);
}

export async function getRideByIdService(id: string) {
  const ride = await findRideDetailsById(id);
  if (!ride) {
    throw new RideServiceError(404, 'Ride not found.');
  }
  return sanitizePublicRide(ride as Record<string, unknown>);
}

export async function updateRideService(
  id: string,
  userId: string,
  userRole: string,
  input: UpdateRideInput,
) {
  const existing = await findRideOwnershipAndSeats(id);
  if (!existing) {
    throw new RideServiceError(404, 'Ride not found.');
  }

  if (existing.driver_id !== userId && userRole !== 'admin') {
    throw new RideServiceError(403, 'You can only update your own rides.');
  }

  const nextAvailable = input.available_seats ?? existing.available_seats;
  const nextTotal = input.total_seats ?? existing.total_seats;

  if (nextAvailable > nextTotal) {
    throw new RideServiceError(400, 'available_seats cannot exceed total_seats.');
  }

  const updatedRide = await updateRideById(id, input);

  const isCancelled = input.status === 'cancelled';
  await notifyRidePassengers({
    rideId: id,
    excludeUserId: userId,
    title: isCancelled ? 'Ride Cancelled' : 'Ride Updated',
    message: isCancelled
      ? 'A ride you booked has been cancelled by the driver.'
      : 'Details for a ride you booked have been updated.',
    type: isCancelled ? 'ride_cancelled' : 'ride_updated',
  });

  return updatedRide;
}

export async function deleteRideService(
  id: string,
  userId: string,
  userRole: string,
) {
  const existing = await findRideOwnershipAndSeats(id);
  if (!existing) {
    throw new RideServiceError(404, 'Ride not found.');
  }

  if (existing.driver_id !== userId && userRole !== 'admin') {
    throw new RideServiceError(
      403,
      'You are not authorized to delete this ride.',
    );
  }

  const hasBookings = await rideHasBookings(id);
  if (hasBookings) {
    throw new RideServiceError(
      409,
      'Cannot delete a ride that has existing bookings.',
    );
  }

  await deleteRideById(id);
}
