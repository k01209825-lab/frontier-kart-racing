'use strict';

const crypto = require('crypto');
const { RaceAuthority } = require('./raceAuthority');

const MAX_PLAYERS = 6;
const RECONNECT_GRACE_MS = 15000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_TOD = new Set(['morning', 'noon', 'sunset', 'night']);
const BOT_NAMES = ['TIKI BOT', 'CORAL AI', 'LAVA BOT', 'DUNE AI', 'FROST AI', 'TURBO AI'];

function randomId(bytes = 6) {
  return crypto.randomBytes(bytes).toString('hex');
}

function sanitizeName(raw, fallback = 'RACER') {
  const s = String(raw || '').replace(/[^\w\s\-().]/g, '').trim().slice(0, 16);
  return s.length > 0 ? s : fallback;
}

class RoomManager {
  constructor(registry) {
    this.registry = registry;
    this.rooms = new Map();      // roomCode -> room
    this.socketToCtx = new Map(); // ws -> { roomCode, playerId }
  }

  getStats() {
    let players = 0;
    for (const room of this.rooms.values()) {
      players += room.players.size;
    }
    return { rooms: this.rooms.size, players };
  }

  _generateCode() {
    for (let tries = 0; tries < 40; tries++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return 'FKR' + randomId(2).toUpperCase().slice(0, 3);
  }

  _send(ws, payload) {
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch (_) { /* ignore broken pipe */ }
  }

  _broadcast(room, payload, excludePlayerId = null) {
    const raw = JSON.stringify(payload);
    for (const p of room.players.values()) {
      if (excludePlayerId && p.id === excludePlayerId) continue;
      if (p.ws && p.ws.readyState === 1) {
        try { p.ws.send(raw); } catch (_) { /* ignore */ }
      }
    }
  }

  _sendToPlayer(room, playerId, payload) {
    const p = room.players.get(playerId);
    if (p && p.ws) this._send(p.ws, payload);
  }

  _validateKart(kartId) {
    const k = this.registry.getKart(kartId);
    return k ? k.id : this.registry.karts[0].id;
  }

  _validateTrack(trackId) {
    const t = this.registry.getTrack(trackId);
    return t ? t.id : this.registry.tracks[0].id;
  }

  _createPlayerObj(ws, msg, isHost) {
    return {
      id: 'p_' + randomId(5),
      sessionToken: randomId(16),
      ws,
      name: sanitizeName(msg.name, isHost ? 'HOST' : 'RACER'),
      kartId: this._validateKart(msg.kartId),
      paintIndex: Math.max(0, Math.min(8, Number(msg.paintIndex) || 0)),
      skinId: typeof msg.skinId === 'string' ? msg.skinId.slice(0, 20) : 'classic',
      ready: Boolean(isHost),
      isHost: Boolean(isHost),
      connected: true,
      disconnectTimer: null,
      joinedAt: Date.now()
    };
  }

  _serializeRoom(room) {
    const players = [];
    for (const p of room.players.values()) {
      players.push({
        id: p.id,
        name: p.name,
        kartId: p.kartId,
        paintIndex: p.paintIndex,
        skinId: p.skinId,
        ready: p.ready,
        isHost: p.id === room.hostId,
        connected: p.connected
      });
    }
    return {
      type: 'ROOM_STATE',
      roomCode: room.code,
      state: room.state,
      hostId: room.hostId,
      maxPlayers: MAX_PLAYERS,
      config: { ...room.config },
      players
    };
  }

  handleMessage(ws, msg) {
    if (!msg || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'PING':
        this._send(ws, { type: 'PONG', clientTime: msg.clientTime || 0, serverTime: Date.now() });
        return;
      case 'CREATE_ROOM':
        this._handleCreateRoom(ws, msg);
        return;
      case 'JOIN_ROOM':
        this._handleJoinRoom(ws, msg);
        return;
      case 'RECONNECT':
        this._handleReconnect(ws, msg);
        return;
      case 'LEAVE_ROOM':
        this.handleDisconnect(ws, true);
        return;
      case 'SET_PROFILE':
        this._handleSetProfile(ws, msg);
        return;
      case 'SET_READY':
        this._handleSetReady(ws, msg);
        return;
      case 'SET_ROOM_CONFIG':
        this._handleSetRoomConfig(ws, msg);
        return;
      case 'START_RACE':
        this._handleStartRace(ws);
        return;
      case 'RETURN_TO_LOBBY':
        this._handleReturnToLobby(ws);
        return;
      case 'STATE':
        this._handleRaceState(ws, msg);
        return;
      case 'REQ_USE_ITEM':
        this._handleUseItem(ws);
        return;
      default:
        this._send(ws, { type: 'ERROR', code: 'UNKNOWN_TYPE', message: 'Tipe pesan tidak dikenal.' });
    }
  }

  _handleCreateRoom(ws, msg) {
    this.handleDisconnect(ws, true);

    const code = this._generateCode();
    const player = this._createPlayerObj(ws, msg, true);
    const cfg = msg.config && typeof msg.config === 'object' ? msg.config : {};

    const room = {
      code,
      hostId: player.id,
      state: 'LOBBY', // LOBBY | RACING | RESULTS
      createdAt: Date.now(),
      config: {
        trackId: this._validateTrack(cfg.trackId || 'sunset-lagoon'),
        timeOfDay: VALID_TOD.has(cfg.timeOfDay) ? cfg.timeOfDay : 'noon',
        laps: Math.max(2, Math.min(5, Number(cfg.laps) || 3)),
        battleMode: Boolean(cfg.battleMode),
        balancedStats: cfg.balancedStats !== false,
        fillBots: cfg.fillBots !== false
      },
      players: new Map([[player.id, player]]),
      raceAuthority: null,
      lastResults: null,
      getActiveRacerList: () => this._buildActiveRacerList(room)
    };

    this.rooms.set(code, room);
    this.socketToCtx.set(ws, { roomCode: code, playerId: player.id });

    this._send(ws, {
      type: 'ROOM_JOINED',
      roomCode: code,
      playerId: player.id,
      sessionToken: player.sessionToken,
      isHost: true
    });
    this._broadcast(room, this._serializeRoom(room));
  }

  _handleJoinRoom(ws, msg) {
    const code = String(msg.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this._send(ws, { type: 'ERROR', code: 'ROOM_NOT_FOUND', message: `Room ${code || '?'} tidak ditemukan.` });
      return;
    }
    if (room.state !== 'LOBBY') {
      this._send(ws, { type: 'ERROR', code: 'RACE_IN_PROGRESS', message: 'Balapan sedang berlangsung. Tunggu kembali ke lobby.' });
      return;
    }
    if (room.players.size >= MAX_PLAYERS) {
      this._send(ws, { type: 'ERROR', code: 'ROOM_FULL', message: `Room sudah penuh (maksimal ${MAX_PLAYERS} pemain).` });
      return;
    }

    this.handleDisconnect(ws, true);

    const player = this._createPlayerObj(ws, msg, false);
    room.players.set(player.id, player);
    this.socketToCtx.set(ws, { roomCode: code, playerId: player.id });

    this._send(ws, {
      type: 'ROOM_JOINED',
      roomCode: code,
      playerId: player.id,
      sessionToken: player.sessionToken,
      isHost: false
    });
    this._broadcast(room, this._serializeRoom(room));
  }

  _handleReconnect(ws, msg) {
    const code = String(msg.roomCode || '').trim().toUpperCase();
    const token = String(msg.sessionToken || '').trim();
    const room = this.rooms.get(code);
    if (!room || !token) {
      this._send(ws, { type: 'ERROR', code: 'RECONNECT_FAILED', message: 'Sesi reconnect tidak valid atau room sudah ditutup.' });
      return;
    }

    let found = null;
    for (const p of room.players.values()) {
      if (p.sessionToken === token) {
        found = p;
        break;
      }
    }
    if (!found) {
      this._send(ws, { type: 'ERROR', code: 'RECONNECT_EXPIRED', message: 'Token sesi sudah kedaluwarsa.' });
      return;
    }

    if (found.disconnectTimer) {
      clearTimeout(found.disconnectTimer);
      found.disconnectTimer = null;
    }
    if (found.ws && found.ws !== ws) {
      this.socketToCtx.delete(found.ws);
      try { found.ws.close(4001, 'Reconnected from another socket'); } catch (_) { /* ignore */ }
    }

    found.ws = ws;
    found.connected = true;
    this.socketToCtx.set(ws, { roomCode: code, playerId: found.id });

    if (room.raceAuthority) {
      room.raceAuthority.markPlayerConnection(found.id, false);
    }

    this._send(ws, {
      type: 'RECONNECTED',
      roomCode: code,
      playerId: found.id,
      sessionToken: found.sessionToken,
      isHost: room.hostId === found.id,
      roomState: this._serializeRoom(room),
      raceSnapshot: room.raceAuthority ? room.raceAuthority.getReconnectSnapshot() : null,
      lastResults: room.lastResults
    });

    this._broadcast(room, {
      type: 'PLAYER_RECONNECTED',
      playerId: found.id,
      name: found.name
    }, found.id);
    this._broadcast(room, this._serializeRoom(room));
  }

  _getRoomAndPlayer(ws) {
    const ctx = this.socketToCtx.get(ws);
    if (!ctx) return null;
    const room = this.rooms.get(ctx.roomCode);
    if (!room) return null;
    const player = room.players.get(ctx.playerId);
    if (!player) return null;
    return { room, player };
  }

  _handleSetProfile(ws, msg) {
    const ctx = this._getRoomAndPlayer(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.state !== 'LOBBY') return;

    if (msg.name !== undefined) player.name = sanitizeName(msg.name, player.name);
    if (msg.kartId !== undefined) player.kartId = this._validateKart(msg.kartId);
    if (msg.paintIndex !== undefined) player.paintIndex = Math.max(0, Math.min(8, Number(msg.paintIndex) || 0));
    if (msg.skinId !== undefined && typeof msg.skinId === 'string') player.skinId = msg.skinId.slice(0, 20);

    this._broadcast(room, this._serializeRoom(room));
  }

  _handleSetReady(ws, msg) {
    const ctx = this._getRoomAndPlayer(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.state !== 'LOBBY') return;

    player.ready = Boolean(msg.ready);
    this._broadcast(room, this._serializeRoom(room));
  }

  _handleSetRoomConfig(ws, msg) {
    const ctx = this._getRoomAndPlayer(ws);
    if (!ctx) return;
    const { room, player } = ctx;

    // Mid-race lock: config (including Time of Day & Track) cannot be changed after race starts!
    if (room.state !== 'LOBBY') {
      this._send(ws, { type: 'ERROR', code: 'CONFIG_LOCKED', message: 'Pengaturan lintasan & waktu dikunci selama balapan berlangsung.' });
      return;
    }
    if (room.hostId !== player.id) {
      this._send(ws, { type: 'ERROR', code: 'HOST_ONLY', message: 'Hanya Host yang dapat mengubah pengaturan room.' });
      return;
    }

    const cfg = msg.config || msg;
    if (cfg.trackId !== undefined) room.config.trackId = this._validateTrack(cfg.trackId);
    if (cfg.timeOfDay !== undefined && VALID_TOD.has(cfg.timeOfDay)) room.config.timeOfDay = cfg.timeOfDay;
    if (cfg.laps !== undefined) room.config.laps = Math.max(2, Math.min(5, Number(cfg.laps) || 3));
    if (cfg.battleMode !== undefined) room.config.battleMode = Boolean(cfg.battleMode);
    if (cfg.balancedStats !== undefined) room.config.balancedStats = Boolean(cfg.balancedStats);
    if (cfg.fillBots !== undefined) room.config.fillBots = Boolean(cfg.fillBots);

    this._broadcast(room, this._serializeRoom(room));
  }

  _buildActiveRacerList(room) {
    const list = [];
    for (const p of room.players.values()) {
      list.push({
        id: p.id,
        name: p.name,
        kartId: p.kartId,
        paintIndex: p.paintIndex,
        skinId: p.skinId,
        isBot: false
      });
    }

    // Optional AI bot fill up to 6 racers (or minimum 2 if solo host starts)
    const targetCount = room.config.fillBots ? MAX_PLAYERS : Math.max(2, list.length);
    const karts = this.registry.karts;
    let botIdx = 0;
    while (list.length < targetCount && list.length < MAX_PLAYERS) {
      const k = karts[(list.length + botIdx) % karts.length];
      list.push({
        id: `bot_${botIdx + 1}`,
        name: BOT_NAMES[botIdx % BOT_NAMES.length],
        kartId: k.id,
        paintIndex: (botIdx + 2) % 6,
        skinId: 'classic',
        isBot: true
      });
      botIdx++;
    }
    return list;
  }

  _handleStartRace(ws) {
    const ctx = this._getRoomAndPlayer(ws);
    if (!ctx) return;
    const { room, player } = ctx;

    if (room.hostId !== player.id) {
      this._send(ws, { type: 'ERROR', code: 'HOST_ONLY', message: 'Hanya Host yang dapat memulai balapan.' });
      return;
    }
    if (room.state !== 'LOBBY') {
      this._send(ws, { type: 'ERROR', code: 'ALREADY_RACING', message: 'Balapan sudah dimulai.' });
      return;
    }

    // Check all non-host connected players are ready
    for (const p of room.players.values()) {
      if (p.id !== room.hostId && p.connected && !p.ready) {
        this._send(ws, { type: 'ERROR', code: 'NOT_ALL_READY', message: `${p.name} belum siap (READY).` });
        return;
      }
    }

    room.state = 'RACING';
    room.lastResults = null;
    this._broadcast(room, this._serializeRoom(room));

    room.raceAuthority = new RaceAuthority(
      room,
      this.registry,
      (payload) => this._broadcast(room, payload),
      (pid, payload) => this._sendToPlayer(room, pid, payload),
      (standings) => {
        room.state = 'RESULTS';
        room.lastResults = standings;
        this._broadcast(room, this._serializeRoom(room));
      }
    );
    room.raceAuthority.start();
  }

  _handleReturnToLobby(ws) {
    const ctx = this._getRoomAndPlayer(ws);
    if (!ctx) return;
    const { room, player } = ctx;

    if (room.hostId !== player.id && room.state === 'RACING') return;
    if (room.raceAuthority) {
      room.raceAuthority.stop();
      room.raceAuthority = null;
    }
    room.state = 'LOBBY';
    room.lastResults = null;
    for (const p of room.players.values()) {
      p.ready = p.id === room.hostId;
      if (!p.connected) {
        if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
        room.players.delete(p.id);
      }
    }
    if (room.players.size === 0) {
      this.rooms.delete(room.code);
      return;
    }
    this._broadcast(room, this._serializeRoom(room));
  }

  _handleRaceState(ws, msg) {
    const ctx = this._getRoomAndPlayer(ws);
    if (!ctx || !ctx.room.raceAuthority) return;
    ctx.room.raceAuthority.handleClientState(ctx.player.id, msg);
  }

  _handleUseItem(ws) {
    const ctx = this._getRoomAndPlayer(ws);
    if (!ctx || !ctx.room.raceAuthority) return;
    ctx.room.raceAuthority.handleUsePowerup(ctx.player.id);
  }

  _migrateHostIfNeeded(room) {
    const curHost = room.players.get(room.hostId);
    if (curHost && curHost.connected) return;

    let nextHost = null;
    for (const p of room.players.values()) {
      if (p.connected) {
        nextHost = p;
        break;
      }
    }
    if (nextHost) {
      room.hostId = nextHost.id;
      nextHost.isHost = true;
      nextHost.ready = true;
      this._broadcast(room, {
        type: 'HOST_MIGRATED',
        hostId: nextHost.id,
        hostName: nextHost.name
      });
    }
  }

  _cleanupRoomIfEmpty(room) {
    let anyConnected = false;
    for (const p of room.players.values()) {
      if (p.connected) { anyConnected = true; break; }
    }
    if (!anyConnected && room.players.size === 0) {
      if (room.raceAuthority) {
        room.raceAuthority.stop();
        room.raceAuthority = null;
      }
      this.rooms.delete(room.code);
    } else if (!anyConnected && room.state !== 'RACING') {
      if (room.raceAuthority) {
        room.raceAuthority.stop();
        room.raceAuthority = null;
      }
      this.rooms.delete(room.code);
    }
  }

  handleDisconnect(ws, voluntaryLeave = false) {
    const ctx = this.socketToCtx.get(ws);
    if (!ctx) return;
    this.socketToCtx.delete(ws);

    const room = this.rooms.get(ctx.roomCode);
    if (!room) return;
    const player = room.players.get(ctx.playerId);
    if (!player) return;

    player.ws = null;
    player.connected = false;

    // Immediate removal in LOBBY or RESULTS or explicit voluntary LEAVE_ROOM
    if (voluntaryLeave || room.state !== 'RACING') {
      if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
      room.players.delete(player.id);
      if (room.raceAuthority) {
        room.raceAuthority.markPlayerConnection(player.id, true);
      }
      this._migrateHostIfNeeded(room);
      this._cleanupRoomIfEmpty(room);
      if (this.rooms.has(room.code)) {
        this._broadcast(room, { type: 'PLAYER_LEFT', playerId: player.id, name: player.name });
        this._broadcast(room, this._serializeRoom(room));
      }
      return;
    }

    // Mid-race accidental disconnect -> 15s grace period with AI autopilot takeover!
    if (room.raceAuthority) {
      room.raceAuthority.markPlayerConnection(player.id, true);
    }
    this._migrateHostIfNeeded(room);
    this._broadcast(room, {
      type: 'PLAYER_DISCONNECTED',
      playerId: player.id,
      name: player.name,
      graceSec: Math.round(RECONNECT_GRACE_MS / 1000)
    });
    this._broadcast(room, this._serializeRoom(room));

    player.disconnectTimer = setTimeout(() => {
      if (!player.connected && this.rooms.has(room.code)) {
        room.players.delete(player.id);
        this._migrateHostIfNeeded(room);
        let anyHuman = false;
        for (const p of room.players.values()) {
          if (p.connected) { anyHuman = true; break; }
        }
        if (!anyHuman) {
          if (room.raceAuthority) {
            room.raceAuthority.stop();
            room.raceAuthority = null;
          }
          this.rooms.delete(room.code);
        } else {
          this._broadcast(room, { type: 'PLAYER_LEFT', playerId: player.id, name: player.name });
          this._broadcast(room, this._serializeRoom(room));
        }
      }
    }, RECONNECT_GRACE_MS);
  }

  shutdown() {
    for (const room of this.rooms.values()) {
      if (room.raceAuthority) room.raceAuthority.stop();
      for (const p of room.players.values()) {
        if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
        if (p.ws) {
          try { p.ws.close(1001, 'Server shutting down'); } catch (_) { /* ignore */ }
        }
      }
    }
    this.rooms.clear();
    this.socketToCtx.clear();
  }
}

module.exports = { RoomManager, MAX_PLAYERS };
