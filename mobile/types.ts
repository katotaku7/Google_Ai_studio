export interface SS {
  id: string;
  name: string;
  time: string;    // "HH:MM" local time
  date: string;    // "YYYY-MM-DD" or ""
  lat: number | null;
  lng: number | null;
  radius: number;  // geofence meters (default 300)
}
