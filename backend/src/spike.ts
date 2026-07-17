// Spike runner: extract -> parse -> enrich a single reel, printing every stage
// so we can eyeball exactly what the pipeline pulled out. Usage:
//
//   IG_COOKIES_FILE=../data/ig_cookies.txt npm run spike -- <reel-url>
//
// FFMPEG_PATH is auto-filled from imageio-ffmpeg if present (see the
// SessionStart hook), so frame sampling works even without a system ffmpeg.

import { extractSignals } from "./extract.js";
import { parseRestaurant } from "./parse.js";
import { enrichPlace } from "./enrich.js";
import { config } from "./config.js";

const url = process.argv[2] || "https://www.instagram.com/reel/DaxSbYIIVPr/";

function h(title: string) {
  console.log(`\n${"─".repeat(60)}\n${title}\n${"─".repeat(60)}`);
}

async function main() {
  console.log(`Reel: ${url}`);
  console.log(
    `Config → cookies:${config.instagramCookiesFile ? "yes" : "NO"} ` +
      `parse:${config.anthropicApiKey ? "llm" : "heuristic"} ` +
      `enrich:${config.googleMapsApiKey ? "google" : "osm"}`
  );

  h("1. EXTRACT (yt-dlp + OCR)");
  const signals = await extractSignals(url);
  console.log("caption     :", signals.caption ?? "(none)");
  console.log("uploader    :", signals.uploader ?? "(none)");
  console.log("onScreenText:", signals.onScreenText ?? "(none — OCR unavailable in sandbox)");
  console.log("transcript  :", signals.transcript ?? "(none — whisper off)");

  h("2. PARSE (restaurant guess)");
  const parsed = await parseRestaurant(signals);
  console.log(JSON.stringify(parsed, null, 2));

  h("3. ENRICH (map / rating / reviews)");
  const place = await enrichPlace(parsed);
  console.log(JSON.stringify(place, null, 2));

  h("RESULT");
  console.log(
    `${place.name}${place.city ? ` · ${place.city}` : ""}` +
      `${place.rating ? ` · ★${place.rating} (${place.reviewCount ?? 0})` : ""}`
  );
  console.log(`Directions: ${place.directionsUrl}`);
}

main().catch((e) => {
  console.error("\nSPIKE FAILED:", e.message || e);
  process.exit(1);
});
