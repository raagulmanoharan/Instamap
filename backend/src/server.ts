// HTTP API + static web UI.
//
//   POST /api/reels     { url }            -> extract, parse, enrich, save
//   GET  /api/reels                        -> list saved places
//   POST /api/reels/:id/visited { visited } -> toggle visited
//   DELETE /api/reels/:id                  -> remove
//
// The POST /api/reels endpoint is what the iOS Shortcut / Android share target
// calls with the shared reel URL.

import express from "express";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { extractSignals, parseShortcode, ExtractionError } from "./extract.js";
import { parseRestaurant } from "./parse.js";
import { enrichPlace } from "./enrich.js";
import * as store from "./store.js";
import type { SavedReel } from "./types.js";

const here = dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "1mb" }));

// Serve the static web UI from ../../web
app.use(express.static(join(here, "../../web")));

function requireToken(req: express.Request, res: express.Response): boolean {
  if (!config.apiToken) return true;
  if (req.header("x-api-token") === config.apiToken) return true;
  res.status(401).json({ error: "bad or missing x-api-token" });
  return false;
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/reels", async (_req, res) => {
  res.json(await store.list());
});

app.post("/api/reels", async (req, res) => {
  if (!requireToken(req, res)) return;

  // Accept { url } or a raw shared string (share sheets vary).
  const url: string | undefined = req.body?.url ?? req.body?.text ?? req.body?.shared;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "provide { url } with an Instagram reel link" });
  }

  let shortcode: string;
  try {
    shortcode = parseShortcode(url);
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }

  // De-dupe: same reel returns the existing entry.
  const existing = await store.findByShortcode(shortcode);
  if (existing) return res.status(200).json({ ...existing, deduped: true });

  try {
    const signals = await extractSignals(url);
    const parsed = await parseRestaurant(signals);
    const place = await enrichPlace(parsed);

    const saved: SavedReel = {
      id: randomUUID(),
      reelUrl: signals.url,
      addedAt: new Date().toISOString(),
      visited: false,
      parsed,
      place,
      signals,
    };
    await store.add(saved);
    res.status(201).json(saved);
  } catch (e) {
    const msg = e instanceof ExtractionError ? e.message : String(e);
    res.status(502).json({ error: `extraction failed: ${msg}`, shortcode });
  }
});

app.post("/api/reels/:id/visited", async (req, res) => {
  const updated = await store.setVisited(req.params.id, Boolean(req.body?.visited));
  if (!updated) return res.status(404).json({ error: "not found" });
  res.json(updated);
});

app.delete("/api/reels/:id", async (req, res) => {
  const ok = await store.remove(req.params.id);
  res.status(ok ? 204 : 404).end();
});

app.listen(config.port, () => {
  console.log(`Instamap backend listening on :${config.port}`);
  console.log(
    `  extraction: yt-dlp${config.instagramCookiesFile ? " (with cookies)" : " (anonymous)"}` +
      ` | parse: ${config.anthropicApiKey ? "llm" : "heuristic"}` +
      ` | enrich: ${config.googleMapsApiKey ? "google" : "osm"}`
  );
});
