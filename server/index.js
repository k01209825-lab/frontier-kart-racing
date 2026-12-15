'use strict';

const { createMultiplayerServer } = require('./wsServer');

const mode = (process.env.MODE || process.argv[2] || 'online').toLowerCase();
const port = Number(process.env.PORT || (mode === 'local' ? 8765 : 8080));
const serveStatic = mode === 'local' || process.env.SERVE_STATIC === 'true';

const server = createMultiplayerServer({ port, mode, serveStatic });

server.start().then((info) => {
  console.log(`[FKR Server] Mode: ${info.mode.toUpperCase()} | Port: ${info.port}`);
  console.log(`[FKR Server] Local WS  : ${info.localWsUrl}`);
  if (info.serveStatic) {
    console.log(`[FKR Server] Local HTTP: ${info.localHttpUrl}`);
  }
  if (info.lan.length > 0) {
    console.log('[FKR Server] LAN Interfaces (Wi-Fi / Hotspot):');
    info.lan.forEach((iface) => {
      console.log(`  - ${iface.name}: ${iface.httpUrl}  |  WS: ${iface.wsUrl}`);
    });
  }
}).catch((err) => {
  console.error('[FKR Server] Failed to start:', err.message);
  process.exit(1);
});

process.on('SIGINT', async () => {
  console.log('\n[FKR Server] Shutting down...');
  await server.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await server.stop();
  process.exit(0);
});
