# 🍽️ Instamap

Share an Instagram restaurant reel → it automatically extracts the restaurant,
enriches it with a map/rating/reviews, and drops it into a shared list you and
your partner can browse when deciding where to eat.

No more scrolling old DMs and saved folders.

## How it works

```
 Instagram reel
      │  (share sheet → iOS Shortcut, or Android PWA share target)
      ▼
 POST /api/reels { url }
      │
      ├─ extract   yt-dlp → caption + video   →  ffmpeg+tesseract OCR  →  (optional) whisper transcript
      ├─ parse     fuse signals → { name, city, cuisine }   (free heuristic, or LLM if a key is set)
      ├─ enrich    OpenStreetMap (free) or Google Places (ratings + reviews)
      └─ save      → shared web list
```

Everything runs **free** by default: `yt-dlp` + a heuristic parser +
OpenStreetMap. Optional keys upgrade individual stages without changing anything
else (see `backend/.env.example`).

## Why it needs to be deployed (not run locally in a sandbox)

Reading a reel requires reaching Instagram, and the enrichment reaches a maps
provider. A locked-down dev sandbox blocks those, so the extraction step only
truly runs once deployed to a normal server. The included `Dockerfile` bundles
`yt-dlp`, `ffmpeg`, and `tesseract` so a deploy is one step.

## Quick start (local)

```bash
cd backend
npm install
npm run build
npm start          # → http://localhost:3000
```

Open `http://localhost:3000`, paste a reel link, and Add. (Instagram fetching
needs cookies — see below — but the API, parser, enrichment fallback, and web
list all work immediately.)

## Deploy

Any host that runs a container works (Fly.io, Render, Railway, a VPS):

```bash
docker build -t instamap .
docker run -p 3000:3000 -v $PWD/data:/data \
  -e IG_COOKIES_FILE=/data/ig_cookies.txt \
  -e API_TOKEN=some-long-random-string \
  instamap
```

Then point the iOS Shortcut / Android share target at your deployed URL.

### Instagram cookies (the one thing you must set for reliable fetching)

Instagram usually requires a logged-in session. Export cookies from a browser
where you're logged in (e.g. the "Get cookies.txt LOCALLY" extension) into a
Netscape-format `cookies.txt`, put it where `IG_COOKIES_FILE` points, and you're
set. Use a secondary/throwaway account. This is the unavoidable gray-area part
of pulling other people's reels — there is no official free API for it.

## The share-sheet automation

- **iPhone:** install the one-tap Shortcut → see [`shortcut/README.md`](shortcut/README.md).
- **Android:** install the site as a PWA (Add to Home Screen); it registers as a
  share target automatically via `web/manifest.json`.

## API

| Method | Path | Body | Purpose |
|---|---|---|---|
| `POST` | `/api/reels` | `{ "url": "…" }` | Extract + enrich + save a reel |
| `GET` | `/api/reels` | — | List saved places |
| `POST` | `/api/reels/:id/visited` | `{ "visited": true }` | Mark visited |
| `DELETE` | `/api/reels/:id` | — | Remove |

If `API_TOKEN` is set, `POST /api/reels` requires header `x-api-token`.

## Optional upgrades

| Env var | Effect | Cost |
|---|---|---|
| `GOOGLE_MAPS_API_KEY` | Ratings, review snippets, hours, phone, website | Free tier |
| `ANTHROPIC_API_KEY` | LLM parsing (more robust than heuristic) | Pennies |
| `WHISPER_MODEL` | Transcribe reel audio for extra signal | Free (CPU) |
| `DEFAULT_CITY` | Disambiguate places when the reel omits a city | Free |

## Project layout

```
backend/    Express API + extraction/parse/enrich pipeline (TypeScript)
web/        Static shared list UI + PWA manifest
shortcut/   iOS Shortcut setup guide
Dockerfile  Bundles yt-dlp + ffmpeg + tesseract for deploy
```

## Status

Pipeline is built and tested end-to-end for everything except the two
network-gated external calls (Instagram fetch, maps lookup), which succeed once
deployed. See the PR for the verification notes.
