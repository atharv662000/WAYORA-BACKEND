export interface RouteRecord {
  id: string;
  name: string | null;
  start_location_id: string | null;
  end_location_id: string | null;
  created_by: string;
  distance_km: number | null;
  estimated_minutes: number | null;
  active: boolean;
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
  pickup?: boolean;
  dropoff?: boolean;
  location_name?: string;
  city?: string | null;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface CreateRouteInput {
  name?: string;
  start_location_id: string;
  end_location_id: string;
  distance_km?: number;
  estimated_minutes?: number;
  intermediate_stop_ids?: string[];
  create_reverse?: boolean;
  active?: boolean;
}

export interface UpdateRouteInput {
  name?: string;
  start_location_id?: string;
  end_location_id?: string;
  distance_km?: number;
  estimated_minutes?: number;
  active?: boolean;
  intermediate_stop_ids?: string[];
}

export interface CreateRouteStopInput {
  location_id: string;
  stop_order: number;
}

export interface RouteActor {
  id: string;
  role: string;
}