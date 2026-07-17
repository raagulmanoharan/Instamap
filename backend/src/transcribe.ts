// Optional audio transcription. Off unless WHISPER_MODEL is set. Uses the
// `whisper` CLI (openai-whisper) if present; any failure yields undefined so
// the pipeline never breaks on a missing binary.

import { spawn } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { config } from "./config.js";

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

export async function transcribeAudio(
  videoPath: string,
  dir: string
): Promise<string | undefined> {
  if (!config.whisperModel) return undefined;

  await run("whisper", [
    videoPath,
    "--model",
    config.whisperModel,
    "--output_format",
    "txt",
    "--output_dir",
    dir,
    "--fp16",
    "False",
    "--verbose",
    "False",
  ]);

  const stem = basename(videoPath).replace(/\.[^.]+$/, "");
  const out = (await readdir(dir)).find(
    (f) => f === `${stem}.txt` || f.endsWith(".txt")
  );
  if (!out) return undefined;
  const txt = (await readFile(join(dir, out), "utf8")).replace(/\s+/g, " ").trim();
  return txt || undefined;
}
