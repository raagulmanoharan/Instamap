# Instamap

A free-tier MVP that helps you pick a restaurant / cafe / bakery in Bangalore based on **mood** + **walking time from your current location**.

Three pieces:

```
ingest/    Node script that pulls Bangalore eateries from OpenStreetMap (free)
backend/   Express API: /search?lat&lng&mood → list sorted by distance
app/       Expo React Native app: location + mood chips + results
data/      places.json (gitignored) — produced by ingest
```

No paid APIs. Data source is OpenStreetMap via the Overpass API. Distance is computed with the Haversine formula. Reddit / Google / Zomato review enrichment is the v2 layer.

> **Heads up:** `data/places.sample.json` is committed so the backend boots out of the box. Those 12 entries are real Bangalore eatery names but their lat/lngs are **approximate** — for accurate coordinates run `npm run fetch` in `ingest/`. Sample rows have IDs like `sample/1`; real OSM rows look like `node/123456789`.

## Quick start

```bash
# 1) Seed the Bangalore dataset (~30s, writes data/places.json)
cd ingest && npm install && npm run fetch

# 2) Run the API on http://localhost:4000
cd ../backend && npm install && npm run dev

# 3) Run the app (Expo Go on your phone, or simulator)
cd ../app && npm install && npm start
```

Set `EXPO_PUBLIC_API_URL` in `app/.env` to your backend URL (e.g. `http://192.168.1.x:4000` so your phone can reach it on LAN).

## Moods

Defined in `backend/src/moods.ts`. Each mood maps to OSM tags + name keywords. Add new moods by editing that file — no schema change needed.

## Roadmap

- [ ] v2: Reddit mention enrichment (lazy, on tap)
- [ ] v2: Google Places fallback when OSM coverage is thin
- [ ] v2: LLM mood-tagging over aggregated reviews for fuzzier moods
- [ ] v2: Cross-source review aggregation
