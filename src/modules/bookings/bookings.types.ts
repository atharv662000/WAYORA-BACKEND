export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export interface BookingRecord {
  id: string;
  ride_id: string;
  passenger_id: string;
  pickup_id: string | null;
  drop_id: string | null;
  seats_booked: number;
  total_amount: number;
  status: BookingStatus;
  created_at?: Date;
}

export interface CreateBookingInput {
  ride_id: string;
  seats_booked: number;
  pickup_id?: string;
  drop_id?: string;
}

export interface UpdateBookingStatusInput {
  status: BookingStatus;
}
