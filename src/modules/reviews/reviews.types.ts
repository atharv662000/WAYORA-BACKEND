export interface ReviewRecord {
  id: string;
  booking_id: string;
  ride_id: string;
  passenger_id: string;
  driver_id: string;
  rating: number;
  review: string | null;
  created_at?: Date;
}

export interface CreateReviewInput {
  booking_id: string;
  rating: number;
  review?: string;
}
