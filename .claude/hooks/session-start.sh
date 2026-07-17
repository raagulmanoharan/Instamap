#!/bin/bash
# SessionStart hook — makes a fresh web session immediately able to extract
# reels: installs yt-dlp (Instagram) + a portable ffmpeg (frames/audio), then
# installs and builds the backend. Idempotent and safe to re-run.
#
# tesseract (OCR) is intentionally NOT installed here — the sandbox's apt is
# egress-blocked, so OCR only runs on the deployed Docker image. The pipeline
# degrades gracefully without it (caption is the primary signal).
set -euo pipefail

# Only run in Claude Code on the web; local devs manage their own tools.
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

echo "[instamap hook] installing extraction tools…"

# yt-dlp + portable ffmpeg via pip (both reachable through the proxy).
pip install --quiet --disable-pip-version-check yt-dlp imageio-ffmpeg || {
  echo "[instamap hook] pip install failed" >&2
  exit 1
}

# Expose the pip-provided ffmpeg binary to the pipeline via FFMPEG_PATH.
FFMPEG_BIN="$(python3 -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())' 2>/dev/null || true)"
if [ -n "${FFMPEG_BIN}" ] && [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  echo "export FFMPEG_PATH=\"${FFMPEG_BIN}\"" >> "$CLAUDE_ENV_FILE"
fi

# Backend deps + build.
if [ -d "${CLAUDE_PROJECT_DIR}/backend" ]; then
  cd "${CLAUDE_PROJECT_DIR}/backend"
  npm install --no-audit --no-fund
  npm run build
fi

echo "[instamap hook] ready — yt-dlp $(yt-dlp --version 2>/dev/null || echo '?'), ffmpeg ${FFMPEG_BIN:-missing}"
