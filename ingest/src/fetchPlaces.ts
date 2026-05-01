import { writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Bangalore (BBMP) bounding box.
const BBOX = { south: 12.83, west: 77.46, north: 13.14, east: 77.78 };

const AMENITIES = ["restaurant", "cafe", "fast_food", "bakery", "food_court"];

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

type Place = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  amenity: string;
  cuisine: string[];
  tags: Record<string, string>;
};

function buildQuery(): string {
  const filter = AMENITIES.join("|");
  const { south, west, north, east } = BBOX;
  return `
[out:json][timeout:180];
(
  node["amenity"~"^(${filter})$"](${south},${west},${north},${east});
  way["amenity"~"^(${filter})$"](${south},${west},${north},${east});
);
out center tags;
`.trim();
}

async function fetchOverpass(): Promise<OverpassElement[]> {
  const body = new URLSearchParams({ data: buildQuery() });
  console.log(`[ingest] querying Overpass for Bangalore eateries…`);
  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    throw new Error(`Overpass error ${res.status}: ${await res.text()}`);
  }
  const json = (await res.json()) as { elements: OverpassElement[] };
  return json.elements;
}

function normalize(elements: OverpassElement[]): Place[] {
  const places: Place[] = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = tags.name?.trim();
    if (!name) continue;

    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat == null || lng == null) continue;

    const amenity = tags.amenity ?? "restaurant";
    const cuisine = (tags.cuisine ?? "")
      .split(/[;,]/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    places.push({
      id: `${el.type}/${el.id}`,
      name,
      lat,
      lng,
      amenity,
      cuisine,
      tags,
    });
  }
  return places;
}

async function main() {
  const elements = await fetchOverpass();
  const places = normalize(elements);
  console.log(`[ingest] ${elements.length} raw → ${places.length} named places`);

  const here = dirname(fileURLToPath(import.meta.url));
  const out = resolve(here, "../../data/places.json");
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(places, null, 2));
  console.log(`[ingest] wrote ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
