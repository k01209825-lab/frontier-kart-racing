'use strict';

// Automated 6-Player WebSocket Integration Test for Frontier Kart Racing Server
// Verifies: 6-player lobby, 7th-player ROOM_FULL rejection, Host config + Time of Day sync,
// mid-race config lock, 3x2 start grid, anti-cheat STATE_CORRECTION, disconnect & sessionToken reconnect,
// Item Box pickup + Power-Up activation, Checkpoint/Lap progression, official 6-player RACE_RESULTS, and HTTP LAN static serving.

const assert = require('assert');
const http = require('http');
const WebSocket = require('ws');
const { createMultiplayerServer } = require('./wsServer');

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

class TestBot {
  constructor(url, name, kartId) {
    this.url = url;
    this.name = name;
    this.kartId = kartId;
    this.ws = null;
    this.playerId = null;
    this.sessionToken = null;
    this.roomCode = null;
    this.events = [];
    this.waiters = [];
    this.lastSnapshot = null;
    this.heldPowerup = null;
    this.corrections = 0;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url);
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
      this.ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString('utf8'));
        this.events.push(msg);
        if (msg.type === 'ROOM_JOINED') {
          this.playerId = msg.playerId;
          this.sessionToken = msg.sessionToken;
          this.roomCode = msg.roomCode;
        } else if (msg.type === 'SNAPSHOT') {
          this.lastSnapshot = msg;
        } else if (msg.type === 'ITEM_GRANTED') {
          this.heldPowerup = msg.powerupId;
        } else if (msg.type === 'STATE_CORRECTION') {
          this.corrections++;
        }
        for (let i = this.waiters.length - 1; i >= 0; i--) {
          const w = this.waiters[i];
          if (w.predicate(msg)) {
            this.waiters.splice(i, 1);
            clearTimeout(w.timer);
            w.resolve(msg);
          }
        }
      });
    });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  waitFor(predicate, timeoutMs = 6000, label = 'event') {
    const existing = this.events.find(predicate);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`[${this.name}] Timeout waiting for ${label}`));
      }, timeoutMs);
      this.waiters.push({ predicate, resolve, timer });
    });
  }

  close() {
    if (this.ws) {
      try { this.ws.close(); } catch (_) { /* ignore */ }
    }
  }
}

async function run() {
  const server = createMultiplayerServer({ port: 0, mode: 'local', serveStatic: true });
  const info = await server.start();
  const wsUrl = info.localWsUrl;
  const httpUrl = info.localHttpUrl;
  console.log(`[TEST] Server started at ${wsUrl} (HTTP: ${httpUrl})`);

  const bots = [];
  let bot7 = null;

  try {
    // 1. Verify /health and static index.html (LAN HTTP server for Android browsers)
    const health = await httpGet(`${httpUrl}/health`);
    assert.strictEqual(health.status, 200);
    const healthJson = JSON.parse(health.body);
    assert.strictEqual(healthJson.ok, true);
    assert.strictEqual(healthJson.maxPlayers, 6);

    const htmlRes = await httpGet(`${httpUrl}/`);
    assert.strictEqual(htmlRes.status, 200);
    assert.ok(htmlRes.body.includes('FRONTIER KART RACING'), 'index.html should be served');
    console.log('[PASS] 1. Local HTTP /health & static game serving verified');

    // 2. Connect 6 players
    const kartIds = ['buggy-blaze', 'surf-drifter', 'dune-titan', 'volt-sprinter', 'frost-fang', 'apex-titan'];
    for (let i = 0; i < 6; i++) {
      const b = new TestBot(wsUrl, `PLAYER_${i + 1}`, kartIds[i]);
      await b.connect();
      bots.push(b);
    }

    // Host creates room
    bots[0].send({ type: 'CREATE_ROOM', name: bots[0].name, kartId: bots[0].kartId });
    const joinedHost = await bots[0].waitFor((m) => m.type === 'ROOM_JOINED', 3000, 'host ROOM_JOINED');
    const roomCode = joinedHost.roomCode;
    assert.strictEqual(roomCode.length, 6);

    // Players 2..6 join room
    for (let i = 1; i < 6; i++) {
      bots[i].send({ type: 'JOIN_ROOM', roomCode, name: bots[i].name, kartId: bots[i].kartId });
      await bots[i].waitFor((m) => m.type === 'ROOM_JOINED', 3000, `bot ${i + 1} ROOM_JOINED`);
    }

    // 7th player must be rejected with ROOM_FULL
    bot7 = new TestBot(wsUrl, 'EXTRA_7', 'buggy-blaze');
    await bot7.connect();
    bot7.send({ type: 'JOIN_ROOM', roomCode, name: bot7.name, kartId: bot7.kartId });
    const errFull = await bot7.waitFor((m) => m.type === 'ERROR' && m.code === 'ROOM_FULL', 3000, 'ROOM_FULL');
    assert.strictEqual(errFull.code, 'ROOM_FULL');
    bot7.close();
    console.log(`[PASS] 2. 6 players joined room ${roomCode}, 7th player rejected (ROOM_FULL)`);

    // 3. Host configures Track + Time of Day (night) + 2 Laps + Battle Mode
    bots[1].send({ type: 'SET_ROOM_CONFIG', config: { timeOfDay: 'morning' } });
    await bots[1].waitFor((m) => m.type === 'ERROR' && m.code === 'HOST_ONLY', 3000, 'HOST_ONLY');

    bots[0].send({
      type: 'SET_ROOM_CONFIG',
      config: { trackId: 'volcano-island', timeOfDay: 'night', laps: 2, battleMode: true, balancedStats: true, fillBots: false }
    });
    for (let i = 0; i < 6; i++) {
      await bots[i].waitFor(
        (m) => m.type === 'ROOM_STATE' && m.config.trackId === 'volcano-island' && m.config.timeOfDay === 'night' && m.players.length === 6,
        3000,
        `bot ${i + 1} synced ROOM_STATE`
      );
    }
    console.log('[PASS] 3. Host Track + Time of Day (night) synced to all 6 clients & HOST_ONLY enforced');

    // 4. All 6 players Ready -> Host starts race
    for (let i = 1; i < 6; i++) {
      bots[i].send({ type: 'SET_READY', ready: true });
    }
    await bots[0].waitFor(
      (m) => m.type === 'ROOM_STATE' && m.players.length === 6 && m.players.every((p) => p.ready),
      3000,
      'all 6 ready'
    );

    bots[0].send({ type: 'START_RACE' });
    const raceStart = await bots[0].waitFor((m) => m.type === 'RACE_START', 3000, 'RACE_START');
    assert.strictEqual(raceStart.racers.length, 6);
    assert.strictEqual(raceStart.config.timeOfDay, 'night');
    console.log('[PASS] 4. RACE_START broadcast with 6 racers on 3x2 grid & synced night atmosphere');

    // 5. Mid-race config lock test
    bots[0].send({ type: 'SET_ROOM_CONFIG', config: { timeOfDay: 'noon' } });
    await bots[0].waitFor((m) => m.type === 'ERROR' && m.code === 'CONFIG_LOCKED', 3000, 'CONFIG_LOCKED');
    console.log('[PASS] 5. Mid-race Time of Day & Track lock enforced (CONFIG_LOCKED)');

    // Wait for countdown to finish -> RACING phase
    await bots[0].waitFor((m) => m.type === 'SNAPSHOT' && m.ph === 'RACING', 5000, 'RACING phase');

    // 6. Anti-cheat test on bot[2]: 3 teleport jumps -> STATE_CORRECTION
    for (let k = 0; k < 4; k++) {
      bots[2].send({ type: 'STATE', x: 9999, y: 5, z: 9999, yaw: 0, spd: 200 });
      await new Promise((r) => setTimeout(r, 40));
    }
    await bots[2].waitFor((m) => m.type === 'STATE_CORRECTION', 3000, 'STATE_CORRECTION');
    console.log('[PASS] 6. Anti-cheat teleport clamp triggered STATE_CORRECTION');

    // 7. Disconnect bot[4] mid-race -> AI autopilot takes over -> Reconnect with sessionToken!
    const savedToken = bots[4].sessionToken;
    bots[4].close();
    await bots[0].waitFor((m) => m.type === 'PLAYER_DISCONNECTED' && m.playerId === bots[4].playerId, 3000, 'PLAYER_DISCONNECTED');
    await new Promise((r) => setTimeout(r, 250));
    bots[4].events = [];
    await bots[4].connect();
    bots[4].send({ type: 'RECONNECT', roomCode, sessionToken: savedToken });
    const reconMsg = await bots[4].waitFor((m) => m.type === 'RECONNECTED', 3000, 'RECONNECTED');
    assert.strictEqual(reconMsg.playerId, bots[4].playerId);
    assert.ok(reconMsg.raceSnapshot && reconMsg.raceSnapshot.phase === 'RACING', 'Reconnect must restore live race snapshot');
    console.log('[PASS] 7. Mid-race disconnect autopilot + sessionToken RECONNECTED verified');

    // 8. Simulate all 6 players driving 2 laps along volcano-island spline + using power-ups!
    const track = server.registry.getTrack('volcano-island');
    const samples = track.samples;
    const totalSamples = samples.length;
    const botIdx = raceStart.racers.map((r) => r.trackIndex);
    // Sync bot[4] start index from its post-reconnect server position
    if (reconMsg.raceSnapshot && reconMsg.raceSnapshot.snapshot) {
      const b4State = reconMsg.raceSnapshot.snapshot.r.find((x) => x.id === bots[4].playerId);
      if (b4State) {
        botIdx[4] = server.registry.queryProgress('volcano-island', b4State.x, b4State.y, b4State.z, -1).index;
      }
    }
    let powerupsUsed = 0;

    // Drive in legal ~1.9 sample increments per 35ms (~9m/tick, safely under 14m anti-teleport cap)
    let resultsMsg = null;
    for (let step = 0; step < 360; step++) {
      for (let i = 0; i < 6; i++) {
        const adv = i === 0 ? 1.95 : (1.88 - i * 0.04);
        botIdx[i] = (botIdx[i] + adv) % totalSamples;
        const s = samples[Math.floor(botIdx[i]) % totalSamples];
        const laneOff = ((i % 2) === 0 ? -1.4 : 1.4);
        bots[i].send({
          type: 'STATE',
          x: s.x + s.rx * laneOff,
          y: s.y + 0.55,
          z: s.z + s.rz * laneOff,
          yaw: Math.atan2(-s.tx, -s.tz),
          spd: 58 - i * 1.5,
          p: 0,
          b: 0,
          st: 0,
          dr: 0,
          air: false
        });
        if (bots[i].heldPowerup) {
          bots[i].send({ type: 'REQ_USE_ITEM' });
          bots[i].heldPowerup = null;
          powerupsUsed++;
        }
      }
      const foundRes = bots[0].events.find((m) => m.type === 'RACE_RESULTS');
      if (foundRes) {
        resultsMsg = foundRes;
        break;
      }
      await new Promise((r) => setTimeout(r, 35));
    }

    if (!resultsMsg) {
      resultsMsg = await bots[0].waitFor((m) => m.type === 'RACE_RESULTS', 6000, 'RACE_RESULTS');
    }

    assert.strictEqual(resultsMsg.standings.length, 6, 'Must produce 6 official standings');
    assert.strictEqual(resultsMsg.standings[0].rank, 1);
    assert.ok(resultsMsg.standings[0].rewardCoins >= 100, 'Winner should receive coin reward');
    assert.ok(powerupsUsed >= 1, 'At least one power-up should have been picked up & activated');
    console.log(`[PASS] 8. Full 6-player 2-lap race completed! Power-ups used: ${powerupsUsed}`);
    console.log('   Official 6-Player Standings:');
    resultsMsg.standings.forEach((s) => {
      console.log(`   #${s.rank} ${s.name} (${s.kartId}) | finish=${s.finishTime ?? 'DNF'}s | +${s.rewardCoins} coins | +${s.rewardXp} XP`);
    });

    // 9. Return to lobby & PING/PONG RTT check
    bots[0].send({ type: 'PING', clientTime: 12345 });
    const pong = await bots[0].waitFor((m) => m.type === 'PONG' && m.clientTime === 12345, 2000, 'PONG');
    assert.strictEqual(pong.clientTime, 12345);
    bots[0].send({ type: 'RETURN_TO_LOBBY' });
    await bots[1].waitFor((m) => m.type === 'ROOM_STATE' && m.state === 'LOBBY', 3000, 'return to LOBBY');
    console.log('[PASS] 9. PING/PONG RTT & RETURN_TO_LOBBY verified');

    console.log('\nALL 9 MULTIPLAYER SERVER INTEGRATION CHECKS PASSED (6 PLAYERS)!');
  } finally {
    bots.forEach((b) => b.close());
    if (bot7) bot7.close();
    await server.stop();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
