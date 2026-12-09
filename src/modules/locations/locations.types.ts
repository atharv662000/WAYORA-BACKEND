export interface LocationRecord {
  id: string;
  name: string;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface CreateLocationInput {
  name: string;
  city?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
}
