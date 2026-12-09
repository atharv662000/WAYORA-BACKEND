export interface RouteRecord {
  id: string;
  start_location_id: string | null;
  end_location_id: string | null;
  created_by: string;
  distance_km: number | null;
  estimated_minutes: number | null;
  created_at: Date;
  start_location_name?: string;
  start_city?: string;
  end_location_name?: string;
  end_city?: string;
}

export interface RouteStopRecord {
  id: string;
  route_id: string;
  location_id: string;
  stop_order: number;
  location_name?: string;
  city?: string | null;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface CreateRouteInput {
  start_location_id: string;
  end_location_id: string;
  distance_km?: number;
  estimated_minutes?: number;
}

export interface UpdateRouteInput {
  start_location_id?: string;
  end_location_id?: string;
  distance_km?: number;
  estimated_minutes?: number;
}

export interface CreateRouteStopInput {
  location_id: string;
  stop_order: number;
}

export interface RouteActor {
  id: string;
  role: string;
}