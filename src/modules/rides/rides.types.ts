export type RideStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface RideRecord {
  id: string;
  driver_id: string;
  vehicle_id: string;
  route_id: string;
  departure_time: Date | string;
  available_seats: number;
  total_seats: number;
  price_per_seat: number;
  status: RideStatus;
  created_at?: Date;
}

export interface CreateRideInput {
  vehicle_id: string;
  route_id: string;
  departure_time: string;
  available_seats: number;
  total_seats: number;
  price_per_seat: number;
}

export interface UpdateRideInput {
  departure_time?: string;
  available_seats?: number;
  total_seats?: number;
  price_per_seat?: number;
  status?: RideStatus;
}

export interface ListRidesQuery {
  route_id?: string;
  date?: string;
  available_seats?: number;
}
