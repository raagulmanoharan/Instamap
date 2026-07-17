// OCR: sample a handful of frames from the reel with ffmpeg and read any
// on-screen text with tesseract. Restaurant reels very often show the venue
// name / location as text overlays, so this is a strong signal.
//
// Both tools are optional system binaries. If either is missing we resolve to
// undefined rather than throwing, so extraction degrades gracefully.

import { spawn } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args);
    let stderr = "";
    p.stderr.on("data", (d) => (stderr += d.toString()));
    p.on("error", reject);
    p.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} exit ${code}: ${stderr}`))
    );
  });
}

/** Resolve ffmpeg: prefer FFMPEG_PATH, else the pip imageio-ffmpeg binary, else PATH. */
function ffmpegBin(): string {
  return process.env.FFMPEG_PATH || "ffmpeg";
}

/**
 * Extract 1 frame every 2 seconds (cap ~8 frames) and OCR each. Returns the
 * concatenated, de-duplicated text, or undefined if nothing readable.
 */
export async function ocrFrames(
  videoPath: string,
  dir: string
): Promise<string | undefined> {
  // Sample frames: fps=1/2 -> one every 2s; scale up small text a bit.
  await run(ffmpegBin(), [
    "-nostdin",
    "-i",
    videoPath,
    "-vf",
    "fps=1/2,scale=iw*1.5:ih*1.5",
    "-frames:v",
    "8",
    join(dir, "frame_%02d.png"),
  ]);

  const frames = (await readdir(dir))
    .filter((f) => /^frame_\d+\.png$/.test(f))
    .sort();
  if (frames.length === 0) return undefined;

  const chunks: string[] = [];
  for (const f of frames) {
    const base = join(dir, f.replace(/\.png$/, "_ocr"));
    try {
      // tesseract writes <base>.txt
      await run("tesseract", [join(dir, f), base, "--psm", "11"]);
      const txt = await readFile(`${base}.txt`, "utf8");
      const cleaned = txt.replace(/\s+/g, " ").trim();
      if (cleaned) chunks.push(cleaned);
    } catch {
      // tesseract missing or failed on this frame — skip it.
    }
  }

  if (chunks.length === 0) return undefined;
  // De-dupe repeated lines across frames (overlays persist across frames).
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const c of chunks) {
    const key = c.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(c);
    }
  }
  return merged.join(" — ");
}
