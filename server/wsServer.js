'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');
const { TrackMetaRegistry } = require('./trackMeta');
const { RoomManager } = require('./roomManager');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

const ALLOWED_STATIC_PREFIXES = ['/index.html', '/style.css', '/src/', '/vendor/', '/build/'];

function getLanAddresses(port) {
  const ifaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, addrs] of Object.entries(ifaces)) {
    if (!addrs) continue;
    for (const info of addrs) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const ip = info.address;
      // Filter link-local 169.254.x.x
      if (ip.startsWith('169.254.')) continue;

      let priority = 50;
      const lowerName = name.toLowerCase();
      if (lowerName.includes('wi-fi') || lowerName.includes('wifi') || lowerName.includes('wlan')) priority += 40;
      if (lowerName.includes('ethernet')) priority += 20;
      if (lowerName.includes('hotspot') || lowerName.includes('local area connection*')) priority += 30;
      if (lowerName.includes('vethernet') || lowerName.includes('virtual') || lowerName.includes('vmware') || lowerName.includes('vbox') || lowerName.includes('wsl') || lowerName.includes('docker')) {
        priority -= 50;
      }
      if (ip.startsWith('192.168.')) priority += 15;
      else if (ip.startsWith('10.')) priority += 10;

      candidates.push({
        name,
        ip,
        priority,
        httpUrl: `http://${ip}:${port}`,
        wsUrl: `ws://${ip}:${port}`
      });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);
  return candidates;
}

function createMultiplayerServer(options = {}) {
  const port = options.port !== undefined ? Number(options.port) : Number(process.env.PORT || 8765);
  const host = options.host || '0.0.0.0';
  const serveStatic = Boolean(options.serveStatic);
  const mode = options.mode || (serveStatic ? 'local' : 'online');
  const staticRoot = path.resolve(options.staticRoot || path.join(__dirname, '..'));

  const registry = new TrackMetaRegistry();
  const roomManager = new RoomManager(registry);
  const startedAt = Date.now();

  const httpServer = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];

    // Health & discovery endpoint
    if (cleanUrl === '/health' || cleanUrl === '/api/health') {
      const stats = roomManager.getStats();
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify({
        ok: true,
        game: 'Frontier Kart Racing',
        mode,
        maxPlayers: 6,
        rooms: stats.rooms,
        players: stats.players,
        uptimeSec: Math.round((Date.now() - startedAt) / 1000)
      }));
      return;
    }

    if (!serveStatic) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Frontier Kart Racing Online WebSocket Server is running. Connect via WSS.');
      return;
    }

    // Safe static file hosting for Local LAN / Wi-Fi / Hotspot browsers (zero Mixed Content!)
    const reqPath = cleanUrl === '/' ? '/index.html' : cleanUrl;
    const isAllowed = ALLOWED_STATIC_PREFIXES.some((p) => reqPath === p || reqPath.startsWith(p));
    if (!isAllowed) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const fullPath = path.resolve(staticRoot, '.' + reqPath);
    if (!fullPath.startsWith(staticRoot)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    fs.stat(fullPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      });
      fs.createReadStream(fullPath).pipe(res);
    });
  });

  const wss = new WebSocketServer({
    server: httpServer,
    maxPayload: 16 * 1024 // 16 KB safety cap
  });

  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.msgCount = 0;
    ws.msgWindowStart = Date.now();

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (rawData) => {
      const now = Date.now();
      if (now - ws.msgWindowStart >= 1000) {
        ws.msgWindowStart = now;
        ws.msgCount = 0;
      }
      ws.msgCount++;
      if (ws.msgCount > 90) return; // Soft rate limit (90 msgs/sec max per client)

      let parsed;
      try {
        parsed = JSON.parse(rawData.toString('utf8'));
      } catch (_) {
        return;
      }
      roomManager.handleMessage(ws, parsed);
    });

    ws.on('close', () => {
      roomManager.handleDisconnect(ws, false);
    });

    ws.on('error', () => {
      roomManager.handleDisconnect(ws, false);
    });
  });

  // Heartbeat to detect dropped mobile Wi-Fi/4G connections within 15-30s
  const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) {
        roomManager.handleDisconnect(ws, false);
        return ws.terminate();
      }
      ws.isAlive = false;
      try { ws.ping(); } catch (_) { /* ignore */ }
    });
  }, 15000);

  let listening = false;
  let actualPort = port;

  function start() {
    return new Promise((resolve, reject) => {
      const onError = (err) => {
        httpServer.off('listening', onListening);
        reject(err);
      };
      const onListening = () => {
        httpServer.off('error', onError);
        listening = true;
        const addr = httpServer.address();
        actualPort = typeof addr === 'object' && addr ? addr.port : port;
        const lan = getLanAddresses(actualPort);
        resolve({
          port: actualPort,
          mode,
          serveStatic,
          localWsUrl: `ws://127.0.0.1:${actualPort}`,
          localHttpUrl: `http://127.0.0.1:${actualPort}`,
          lan
        });
      };
      httpServer.once('error', onError);
      httpServer.once('listening', onListening);
      httpServer.listen(port, host);
    });
  }

  function stop() {
    return new Promise((resolve) => {
      clearInterval(heartbeat);
      roomManager.shutdown();
      wss.close(() => {
        if (!listening) return resolve();
        listening = false;
        httpServer.close(() => resolve());
      });
    });
  }

  function getStatus() {
    const stats = roomManager.getStats();
    return {
      running: listening,
      port: actualPort,
      mode,
      serveStatic,
      localWsUrl: `ws://127.0.0.1:${actualPort}`,
      localHttpUrl: `http://127.0.0.1:${actualPort}`,
      lan: getLanAddresses(actualPort),
      rooms: stats.rooms,
      players: stats.players
    };
  }

  return { start, stop, getStatus, roomManager, registry };
}

module.exports = { createMultiplayerServer, getLanAddresses };
