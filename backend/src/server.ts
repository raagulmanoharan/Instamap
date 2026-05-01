import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Request, type Response } from "express";
import cors from "cors";
import { MOODS, placeMatchesMood, type Place } from "./moods.js";

const PORT = Number(process.env.PORT ?? 4000);

const here = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(here, "../../data");
const PRIMARY = resolve(DATA_DIR, "places.json");
const FALLBACK = resolve(DATA_DIR, "places.sample.json");

let PLACES: Place[] = [];
let SOURCE = "";

async function loadPlaces() {
  for (const path of [PRIMARY, FALLBACK]) {
    try {
      const raw = await readFile(path, "utf8");
      PLACES = JSON.parse(raw);
      SOURCE = path;
      console.log(`[backend] loaded ${PLACES.length} places from ${path}`);
      return;
    } catch {
      // try next
    }
  }
  console.warn(
    `[backend] no data found. Run 'npm run fetch' in /ingest, or commit data/places.sample.json.`,
  );
  PLACES = [];
}

// Haversine distance in metres.
function distanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// 4.5 km/h walking, 25 km/h driving — rough estimates without a routing API.
function walkMinutes(meters: number): number {
  return meters / 1000 / 4.5 * 60;
}
function driveMinutes(meters: number): number {
  return meters / 1000 / 25 * 60;
}

const app = express();
app.use(cors());

app.get("/health", (_req, res) => {
  res.json({ ok: true, places: PLACES.length, source: SOURCE });
});

app.get("/moods", (_req, res) => {
  res.json(
    MOODS.map((m) => ({ id: m.id, label: m.label, emoji: m.emoji })),
  );
});

app.get("/search", (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const moodId = (req.query.mood as string | undefined)?.trim();
  const radiusKm = Number(req.query.radius ?? 5);
  const limit = Math.min(Number(req.query.limit ?? 30), 100);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: "lat and lng are required numbers" });
  }

  const mood = moodId ? MOODS.find((m) => m.id === moodId) : undefined;
  if (moodId && !mood) {
    return res.status(400).json({ error: `unknown mood '${moodId}'` });
  }

  const radiusM = radiusKm * 1000;
  const out = [];
  for (const p of PLACES) {
    if (mood && !placeMatchesMood(p, mood)) continue;
    const dist = distanceMeters(lat, lng, p.lat, p.lng);
    if (dist > radiusM) continue;
    out.push({
      id: p.id,
      name: p.name,
      lat: p.lat,
      lng: p.lng,
      amenity: p.amenity,
      cuisine: p.cuisine,
      distanceMeters: Math.round(dist),
      walkMinutes: Math.round(walkMinutes(dist)),
      driveMinutes: Math.round(driveMinutes(dist)),
    });
  }

  out.sort((a, b) => a.distanceMeters - b.distanceMeters);
  res.json({ count: out.length, results: out.slice(0, limit) });
});

loadPlaces().then(() => {
  app.listen(PORT, () => {
    console.log(`[backend] listening on http://localhost:${PORT}`);
  });
});
