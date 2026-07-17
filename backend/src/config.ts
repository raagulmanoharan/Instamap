// Central config, all sourced from environment variables so nothing secret
// is committed. Everything here is optional except where noted; the app runs
// for free with none of the paid keys set.

export const config = {
  port: Number(process.env.PORT ?? 3000),

  /**
   * Path to a Netscape-format cookies.txt exported from a logged-in Instagram
   * session. Instagram requires this to fetch most reels reliably. Without it,
   * extraction still tries anonymously but often fails with "login required".
   */
  instagramCookiesFile: process.env.IG_COOKIES_FILE || undefined,

  /** Optional: enables Google Places enrichment (ratings + review snippets). */
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || undefined,

  /** Optional: enables LLM-based parsing (more accurate than the heuristic). */
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || undefined,

  /** Optional default city to disambiguate places (e.g. "Bengaluru"). */
  defaultCity: process.env.DEFAULT_CITY || undefined,

  /**
   * Best-effort audio transcription via a local whisper CLI. Off by default
   * because it is heavy; set to a model name (e.g. "base") to enable.
   */
  whisperModel: process.env.WHISPER_MODEL || undefined,

  /** Where the saved list is persisted. */
  dataFile: process.env.DATA_FILE || "../data/reels.json",

  /**
   * Simple shared secret. If set, POST /api/reels requires header
   * `x-api-token: <token>` so a public URL isn't wide open. The iOS Shortcut
   * sends this header.
   */
  apiToken: process.env.API_TOKEN || undefined,
};

/** A User-Agent that looks like a real browser; helps with anonymous fetches. */
export const BROWSER_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) " +
  "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
