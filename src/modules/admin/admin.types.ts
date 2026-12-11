export type DriverVerificationStatus =
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'suspended';

export interface AdminHealthStatus {
  status: string;
  adminId: string;
}

export interface AdminDriverVehicle {
  id: string;
  vehicle_type: string;
  brand: string | null;
  model: string | null;
  registration_number: string;
  seating_capacity: number;
  created_at: Date;
}

export interface AdminDriverRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  is_active: boolean;
  is_verified: boolean;
  verification_status: DriverVerificationStatus;
  verification_reason: string | null;
  verified_at: Date | null;
  verified_by: string | null;
  verification_updated_at: Date | null;
  created_at: Date;
  vehicles: AdminDriverVehicle[];
}
