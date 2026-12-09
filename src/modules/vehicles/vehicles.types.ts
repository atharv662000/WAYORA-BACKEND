export interface VehicleRecord {
  id: string;
  user_id?: string;
  vehicle_type: string;
  brand: string | null;
  model: string | null;
  registration_number: string;
  seating_capacity: number;
  created_at: Date;
}

export interface CreateVehicleInput {
  vehicle_type: string;
  brand?: string;
  model?: string;
  registration_number: string;
  seating_capacity: number;
}

export type UpdateVehicleInput = Partial<CreateVehicleInput>;

export interface VehicleActor {
  id: string;
  role: string;
}
