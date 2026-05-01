const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

export type Mood = { id: string; label: string; emoji: string };

export type SearchResult = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  amenity: string;
  cuisine: string[];
  distanceMeters: number;
  walkMinutes: number;
  driveMinutes: number;
};

export async function fetchMoods(): Promise<Mood[]> {
  const res = await fetch(`${API_URL}/moods`);
  if (!res.ok) throw new Error(`moods ${res.status}`);
  return res.json();
}

export async function search(params: {
  lat: number;
  lng: number;
  mood?: string;
  radiusKm?: number;
}): Promise<{ count: number; results: SearchResult[] }> {
  const q = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
    radius: String(params.radiusKm ?? 5),
  });
  if (params.mood) q.set("mood", params.mood);
  const res = await fetch(`${API_URL}/search?${q.toString()}`);
  if (!res.ok) throw new Error(`search ${res.status}`);
  return res.json();
}
