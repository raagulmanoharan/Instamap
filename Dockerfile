# Instamap backend — bundles the whole free extraction stack so a deploy is
# fully self-contained: yt-dlp (Instagram), ffmpeg (frames/audio), tesseract (OCR).
FROM node:22-slim

# System tools for extraction. yt-dlp is fetched as a static binary so it stays
# current independent of apt.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg tesseract-ocr ca-certificates curl \
    && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
         -o /usr/local/bin/yt-dlp \
    && chmod a+rx /usr/local/bin/yt-dlp \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY backend/ ./
RUN npm install --no-save typescript @types/node @types/express && npm run build

# Web UI is served by the backend from ../../web
COPY web/ /app/web/

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_FILE=/data/reels.json
VOLUME ["/data"]
EXPOSE 3000

CMD ["node", "dist/server.js"]
