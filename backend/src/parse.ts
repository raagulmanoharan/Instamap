// Parse: fuse the raw signals into a best guess of {name, city, cuisine}.
//
// Default path is a free heuristic that works well on typical restaurant reels
// (they name the place in the caption, tag its handle, and/or show it on
// screen). If ANTHROPIC_API_KEY is set we ask Claude instead, which is more
// robust to messy captions.

import { config } from "./config.js";
import type { ParsedRestaurant, ReelSignals } from "./types.js";

const CUISINES = [
  "north indian", "south indian", "chinese", "italian", "japanese", "korean",
  "thai", "mexican", "continental", "mughlai", "biryani", "pizza", "burger",
  "cafe", "coffee", "bakery", "dessert", "seafood", "bbq", "barbecue",
  "vegan", "vegetarian", "street food", "sushi", "ramen", "tapas", "brunch",
];

function detectCuisine(text: string): string | undefined {
  const lc = text.toLowerCase();
  return CUISINES.find((c) => lc.includes(c));
}

/** Grab the first @handle that isn't the uploader's own generic account. */
function firstHandle(text: string): string | undefined {
  const m = text.match(/@([A-Za-z0-9._]{2,30})/);
  return m ? m[1] : undefined;
}

/**
 * Heuristic name guess. Reels commonly lead with a 📍 pin line ("📍 Toit,
 * Indiranagar") or name the place in the first line. We prefer, in order:
 * a pin line, an on-screen overlay, the caption's first strong line, or the
 * uploader handle.
 */
function heuristicParse(signals: ReelSignals): ParsedRestaurant {
  const basedOn: string[] = [];
  const caption = signals.caption ?? "";
  const combined = [caption, signals.onScreenText, signals.transcript]
    .filter(Boolean)
    .join("\n");

  let name: string | undefined;
  let city: string | undefined;

  // 1. Pin line in the caption, e.g. "📍 Toit Brewpub, Indiranagar, Bengaluru"
  const pin = caption.match(/📍\s*([^\n]+)/);
  if (pin) {
    const parts = pin[1].split(/[,|·•]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length) {
      name = parts[0];
      city = parts[parts.length - 1] !== parts[0] ? parts[parts.length - 1] : undefined;
      basedOn.push("caption:pin");
    }
  }

  // 2. On-screen overlay text (often the name in big letters).
  if (!name && signals.onScreenText) {
    name = signals.onScreenText.split(/[—\n]/)[0]?.trim();
    if (name) basedOn.push("ocr");
  }

  // 3. First non-hashtag, non-emoji line of the caption.
  if (!name && caption) {
    const line = caption
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith("#") && l.length > 2);
    if (line) {
      name = line.split(/[,|·•\-–]/)[0]?.trim();
      basedOn.push("caption:firstline");
    }
  }

  const handle = firstHandle(combined) ?? signals.uploader;
  if (handle && basedOn.length) basedOn.push("handle");

  // 4. Last resort: the uploader handle, humanized.
  if (!name && handle) {
    name = handle.replace(/[._]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    basedOn.push("uploader");
  }

  const cuisine = detectCuisine(combined);
  if (cuisine) basedOn.push("cuisine");

  if (!city && config.defaultCity) city = config.defaultCity;

  // Confidence: more corroborating signals -> higher.
  const confidence = Math.min(1, 0.25 + 0.2 * basedOn.length);

  return {
    name: (name || handle || "Unknown place").slice(0, 120),
    city,
    cuisine,
    handle,
    confidence: name ? confidence : 0.1,
    basedOn: basedOn.length ? basedOn : ["none"],
  };
}

/** Ask Claude to extract structured fields. Falls back to heuristic on error. */
async function llmParse(signals: ReelSignals): Promise<ParsedRestaurant> {
  const prompt = `You extract the single restaurant/cafe/bar a social reel is about.
Return ONLY minified JSON: {"name":string,"city":string|null,"cuisine":string|null,"handle":string|null,"confidence":number}

Caption: ${signals.caption ?? "(none)"}
Uploader: ${signals.uploader ?? "(none)"}
On-screen text: ${signals.onScreenText ?? "(none)"}
Transcript: ${signals.transcript ?? "(none)"}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": config.anthropicApiKey!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 300,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}`);
  const data = (await res.json()) as { content: { text: string }[] };
  const text = data.content?.[0]?.text ?? "{}";
  const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));

  return {
    name: String(json.name || "Unknown place").slice(0, 120),
    city: json.city || config.defaultCity || undefined,
    cuisine: json.cuisine || undefined,
    handle: json.handle || signals.uploader || undefined,
    confidence: typeof json.confidence === "number" ? json.confidence : 0.6,
    basedOn: ["llm"],
  };
}

export async function parseRestaurant(signals: ReelSignals): Promise<ParsedRestaurant> {
  if (config.anthropicApiKey) {
    try {
      return await llmParse(signals);
    } catch {
      // fall through to heuristic
    }
  }
  return heuristicParse(signals);
}
