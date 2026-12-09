import {
  deleteVehicleById,
  findVehicleById,
  findVehiclesByActor,
  insertVehicle,
  updateVehicleById,
} from './vehicles.repository.js';
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
  VehicleActor,
} from './vehicles.types.js';

export class VehicleServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

async function verifyVehicleOwnership(id: string, actor: VehicleActor) {
  const vehicle = await findVehicleById(id);

  if (!vehicle) {
    throw new VehicleServiceError(404, 'Vehicle not found.');
  }

  if (actor.role !== 'admin' && vehicle.user_id !== actor.id) {
    throw new VehicleServiceError(
      403,
      'You are not authorized to manage this vehicle.',
    );
  }

  return vehicle;
}

export async function createVehicleService(
  userId: string,
  input: CreateVehicleInput,
) {
  return insertVehicle(userId, input);
}

export async function getMyVehiclesService(actor: VehicleActor) {
  return findVehiclesByActor(actor);
}

export async function updateVehicleService(
  id: string,
  actor: VehicleActor,
  data: UpdateVehicleInput,
) {
  await verifyVehicleOwnership(id, actor);

  const updated = await updateVehicleById(id, data);
  if (!updated) {
    throw new VehicleServiceError(404, 'Vehicle not found.');
  }

  return updated;
}

export async function deleteVehicleService(id: string, actor: VehicleActor) {
  await verifyVehicleOwnership(id, actor);

  const deleted = await deleteVehicleById(id);
  if (!deleted) {
    throw new VehicleServiceError(404, 'Vehicle not found.');
  }
}
