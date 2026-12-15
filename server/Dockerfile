# Frontier Kart Racing — Online Multiplayer WebSocket Server (WSS via Reverse Proxy / Fly.io / Railway / Render)
FROM node:22-alpine

WORKDIR /app

# Copy dependency manifests and install production ws package only
COPY package.json package-lock.json* ./
RUN npm install --omit=dev ws

# Copy minimal server runtime + shared track/kart config (no Electron binaries needed!)
COPY server ./server
COPY src/config.js ./src/config.js

ENV NODE_ENV=production
ENV MODE=online
ENV PORT=8080

EXPOSE 8080

HEALTHCHECK --interval=20s --timeout=4s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1

CMD ["node", "server/index.js", "online"]
