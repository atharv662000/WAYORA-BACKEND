import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const vehicleSchema = z.object({
  vehicle_type: z.string().trim().min(2).max(30),
  brand: z.string().trim().max(80).optional(),
  model: z.string().trim().max(80).optional(),
  registration_number: z
    .string()
    .trim()
    .min(4)
    .max(30)
    .transform((value) => value.toUpperCase()),
  seating_capacity: z.number().int().min(1).max(20),
});

export const updateVehicleSchema = vehicleSchema.partial();
