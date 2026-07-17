// Extraction: turn a reel URL into raw signals (caption, uploader, on-screen
// text, transcript). Free stack — yt-dlp for the video + caption, ffmpeg +
// tesseract for OCR, optional whisper for audio.

import { spawn } from "node:child_process";
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { config, BROWSER_UA } from "./config.js";
import { ocrFrames } from "./ocr.js";
import { transcribeAudio } from "./transcribe.js";
import type { ReelSignals } from "./types.js";

export class ExtractionError extends Error {}

/** Pull the shortcode out of any reel/reels/p URL. */
export function parseShortcode(url: string): string {
  const m = url.match(/instagram\.com\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/);
  if (!m) throw new ExtractionError(`Not an Instagram reel/post URL: ${url}`);
  return m[1];
}

interface YtdlpJson {
  description?: string;
  uploader?: string;
  uploader_id?: string;
  channel?: string;
  title?: string;
}

/** Run yt-dlp, downloading the video and dumping metadata JSON to `dir`. */
function runYtdlp(url: string, dir: string): Promise<YtdlpJson> {
  const args = [
    "--no-warnings",
    "--no-playlist",
    "--user-agent",
    BROWSER_UA,
    "--write-info-json",
    "-f",
    "mp4/bestvideo+bestaudio/best",
    "-o",
    join(dir, "reel.%(ext)s"),
  ];
  if (config.instagramCookiesFile) {
    args.push("--cookies", config.instagramCookiesFile);
  }
  args.push(url);

  return new Promise((resolve, reject) => {
    const p = spawn("yt-dlp", args);
    let stderr = "";
    p.stderr.on("data", (d) => (stderr += d.toString()));
    p.on("error", (e) =>
      reject(new ExtractionError(`yt-dlp not runnable: ${e.message}`))
    );
    p.on("close", async (code) => {
      if (code !== 0) {
        const hint = /login|rate|429|cookies/i.test(stderr)
          ? " (Instagram wants a logged-in session — set IG_COOKIES_FILE)"
          : "";
        return reject(
          new ExtractionError(`yt-dlp failed (exit ${code})${hint}: ${stderr.trim()}`)
        );
      }
      try {
        const files = await readdir(dir);
        const infoName = files.find((f) => f.endsWith(".info.json"));
        if (!infoName) return resolve({});
        const raw = await readFile(join(dir, infoName), "utf8");
        resolve(JSON.parse(raw) as YtdlpJson);
      } catch (e) {
        reject(new ExtractionError(`could not read yt-dlp metadata: ${String(e)}`));
      }
    });
  });
}

async function findVideo(dir: string): Promise<string | undefined> {
  const files = await readdir(dir);
  const vid = files.find((f) => /\.(mp4|mkv|webm)$/i.test(f));
  return vid ? join(dir, vid) : undefined;
}

/**
 * Extract all available signals from a reel. Caption/uploader come from yt-dlp;
 * OCR and transcription are best-effort and never fail the whole extraction.
 */
export async function extractSignals(url: string): Promise<ReelSignals> {
  const shortcode = parseShortcode(url);
  const canonical = `https://www.instagram.com/reel/${shortcode}/`;
  const dir = await mkdtemp(join(tmpdir(), "instamap-"));

  try {
    const meta = await runYtdlp(canonical, dir);
    const videoPath = await findVideo(dir);

    let onScreenText: string | undefined;
    let transcript: string | undefined;

    if (videoPath) {
      // Both are best-effort: a missing tesseract/whisper just yields undefined.
      onScreenText = await ocrFrames(videoPath, dir).catch(() => undefined);
      if (config.whisperModel) {
        transcript = await transcribeAudio(videoPath, dir).catch(() => undefined);
      }
    }

    return {
      url: canonical,
      shortcode,
      caption: meta.description?.trim() || undefined,
      uploader: meta.uploader || meta.channel || meta.uploader_id || undefined,
      onScreenText: onScreenText?.trim() || undefined,
      transcript: transcript?.trim() || undefined,
    };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
