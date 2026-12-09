import { pool } from '../../config/db.js';
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
  VehicleActor,
  VehicleRecord,
} from './vehicles.types.js';

export async function insertVehicle(
  userId: string,
  input: CreateVehicleInput,
): Promise<VehicleRecord> {
  const result = await pool.query<VehicleRecord>(
    `INSERT INTO vehicles
      (user_id, vehicle_type, brand, model, registration_number, seating_capacity)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, user_id, vehicle_type, brand, model,
               registration_number, seating_capacity, created_at`,
    [
      userId,
      input.vehicle_type,
      input.brand ?? null,
      input.model ?? null,
      input.registration_number,
      input.seating_capacity,
    ],
  );

  return result.rows[0]!;
}

export async function findVehiclesByActor(actor: VehicleActor) {
  const result =
    actor.role === 'admin'
      ? await pool.query<VehicleRecord>(
          `SELECT id, user_id, vehicle_type, brand, model,
                  registration_number, seating_capacity, created_at
           FROM vehicles
           ORDER BY created_at DESC`,
        )
      : await pool.query<VehicleRecord>(
          `SELECT id, vehicle_type, brand, model,
                  registration_number, seating_capacity, created_at
           FROM vehicles
           WHERE user_id = $1
           ORDER BY created_at DESC`,
          [actor.id],
        );

  return {
    count: result.rowCount,
    vehicles: result.rows,
  };
}

export async function findVehicleById(
  id: string,
): Promise<VehicleRecord | null> {
  const result = await pool.query<VehicleRecord>(
    `SELECT id, user_id, vehicle_type, brand, model,
            registration_number, seating_capacity, created_at
     FROM vehicles
     WHERE id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function updateVehicleById(
  id: string,
  data: UpdateVehicleInput,
): Promise<VehicleRecord | null> {
  const result = await pool.query<VehicleRecord>(
    `UPDATE vehicles
     SET vehicle_type = COALESCE($1, vehicle_type),
         brand = COALESCE($2, brand),
         model = COALESCE($3, model),
         registration_number = COALESCE($4, registration_number),
         seating_capacity = COALESCE($5, seating_capacity)
     WHERE id = $6
     RETURNING id, user_id, vehicle_type, brand, model,
               registration_number, seating_capacity, created_at`,
    [
      data.vehicle_type ?? null,
      data.brand ?? null,
      data.model ?? null,
      data.registration_number ?? null,
      data.seating_capacity ?? null,
      id,
    ],
  );

  return result.rows[0] ?? null;
}

export async function deleteVehicleById(id: string): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM vehicles
     WHERE id = $1
     RETURNING id`,
    [id],
  );

  return (result.rowCount ?? 0) > 0;
}
