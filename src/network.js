// Frontier Kart Racing - Unified Online (WSS) & Local LAN (WS) WebSocket Client
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});

  const DEFAULT_ONLINE_URL_KEY = 'fkr_mp_online_url';
  const DEFAULT_LOCAL_HOST_KEY = 'fkr_mp_local_host';
  const DEFAULT_NICKNAME_KEY = 'fkr_mp_nickname';

  class NetworkClient {
    constructor() {
      this.ws = null;
      this.url = '';
      this.mode = 'online'; // 'online' | 'local'
      this.status = 'disconnected'; // disconnected | connecting | connected | reconnecting
      this.listeners = new Map();

      this.playerId = null;
      this.sessionToken = null;
      this.roomCode = null;
      this.isHost = false;
      this.roomState = null;

      this.rttMs = 0;
      this.pingInterval = null;
      this.reconnectTimer = null;
      this.reconnectAttempts = 0;
      this.manualClose = false;
      this.inRace = false;
      this._connectResolver = null;
      this._connectRejecter = null;
    }

    static getSavedNickname() {
      try {
        return localStorage.getItem(DEFAULT_NICKNAME_KEY) || 'PLAYER';
      } catch (_) {
        return 'PLAYER';
      }
    }

    static saveNickname(name) {
      try {
        localStorage.setItem(DEFAULT_NICKNAME_KEY, String(name || 'PLAYER').trim().slice(0, 16) || 'PLAYER');
      } catch (_) { /* ignore */ }
    }

    static getSavedOnlineUrl() {
      try {
        return localStorage.getItem(DEFAULT_ONLINE_URL_KEY) || '';
      } catch (_) {
        return '';
      }
    }

    static saveOnlineUrl(url) {
      try {
        localStorage.setItem(DEFAULT_ONLINE_URL_KEY, String(url || '').trim());
      } catch (_) { /* ignore */ }
    }

    static getSavedLocalHost() {
      try {
        const saved = localStorage.getItem(DEFAULT_LOCAL_HOST_KEY);
        if (saved) return saved;
        // If opened directly from Laptop's Local LAN HTTP server, auto-fill its host!
        const hn = window.location && window.location.hostname ? window.location.hostname : '';
        const isLanIp = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|127\.)/.test(hn);
        if (window.location && window.location.protocol === 'http:' && isLanIp) {
          return window.location.host;
        }
        return '192.168.1.10:8765';
      } catch (_) {
        return '192.168.1.10:8765';
      }
    }

    static saveLocalHost(hostStr) {
      try {
        localStorage.setItem(DEFAULT_LOCAL_HOST_KEY, String(hostStr || '').trim());
      } catch (_) { /* ignore */ }
    }

    static normalizeWsUrl(raw, mode = 'online') {
      let s = String(raw || '').trim();
      if (!s) return '';
      if (s.startsWith('http://')) s = 'ws://' + s.slice(7);
      else if (s.startsWith('https://')) s = 'wss://' + s.slice(8);
      else if (!s.startsWith('ws://') && !s.startsWith('wss://')) {
        if (mode === 'local') {
          if (!s.includes(':')) s += ':8765';
          s = 'ws://' + s;
        } else {
          const isLocalIp = /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(s);
          s = (isLocalIp ? 'ws://' : 'wss://') + s;
        }
      }
      return s;
    }

    on(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
      return () => this.off(type, fn);
    }

    off(type, fn) {
      const set = this.listeners.get(type);
      if (set) set.delete(fn);
    }

    _emit(type, data) {
      const set = this.listeners.get(type);
      if (set) {
        for (const fn of set) {
          try { fn(data); } catch (err) { console.error('[FKR.Network] listener error:', err); }
        }
      }
    }

    connect(wsUrl, mode = 'online') {
      const normalized = NetworkClient.normalizeWsUrl(wsUrl, mode);
      if (!normalized) return Promise.reject(new Error('Alamat server kosong.'));

      this.disconnect(true);
      this.url = normalized;
      this.mode = mode;
      this.manualClose = false;
      this.reconnectAttempts = 0;

      return this._openSocket(false);
    }

    _openSocket(isReconnect) {
      return new Promise((resolve, reject) => {
        this.status = isReconnect ? 'reconnecting' : 'connecting';
        this._emit('STATUS', { status: this.status, url: this.url, mode: this.mode });

        let ws;
        try {
          ws = new WebSocket(this.url);
        } catch (err) {
          this.status = 'disconnected';
          this._emit('STATUS', { status: 'disconnected', error: err.message });
          return reject(err);
        }

        this.ws = ws;
        let settled = false;

        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            try { ws.close(); } catch (_) { /* ignore */ }
            const err = new Error('Timeout menghubungkan ke server multiplayer.');
            this.status = 'disconnected';
            this._emit('STATUS', { status: 'disconnected', error: err.message });
            reject(err);
          }
        }, 7000);

        ws.onopen = () => {
          clearTimeout(timeout);
          this.status = 'connected';
          this.reconnectAttempts = 0;
          this._startPingLoop();
          this._emit('STATUS', { status: 'connected', url: this.url, mode: this.mode });

          if (isReconnect && this.roomCode && this.sessionToken) {
            this.send({
              type: 'RECONNECT',
              roomCode: this.roomCode,
              sessionToken: this.sessionToken
            });
          }

          if (!settled) {
            settled = true;
            resolve(true);
          }
        };

        ws.onmessage = (ev) => {
          let msg;
          try {
            msg = JSON.parse(ev.data);
          } catch (_) {
            return;
          }
          this._handleServerMessage(msg);
        };

        ws.onerror = () => {
          // Handled cleanly in onclose
        };

        ws.onclose = () => {
          clearTimeout(timeout);
          this._stopPingLoop();
          if (this.ws === ws) this.ws = null;

          if (!settled) {
            settled = true;
            this.status = 'disconnected';
            this._emit('STATUS', { status: 'disconnected', error: 'Gagal terhubung ke server.' });
            reject(new Error('Gagal terhubung ke server. Periksa alamat/Wi-Fi/internet.'));
            return;
          }

          if (!this.manualClose && this.roomCode && this.sessionToken && this.reconnectAttempts < 6) {
            this._scheduleReconnect();
          } else {
            this.status = 'disconnected';
            this._emit('STATUS', { status: 'disconnected' });
          }
        };
      });
    }

    _scheduleReconnect() {
      this.reconnectAttempts += 1;
      const delayMs = Math.min(4000, this.reconnectAttempts * 1100);
      this.status = 'reconnecting';
      this._emit('STATUS', {
        status: 'reconnecting',
        attempt: this.reconnectAttempts,
        maxAttempts: 6
      });
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => {
        if (this.manualClose) return;
        this._openSocket(true).catch(() => {
          if (!this.manualClose && this.reconnectAttempts < 6) {
            this._scheduleReconnect();
          } else {
            this.status = 'disconnected';
            this._emit('STATUS', { status: 'disconnected', error: 'Koneksi terputus.' });
          }
        });
      }, delayMs);
    }

    _startPingLoop() {
      this._stopPingLoop();
      const sendPing = () => {
        if (this.isConnected()) {
          this.send({ type: 'PING', clientTime: Date.now() });
        }
      };
      sendPing();
      this.pingInterval = setInterval(sendPing, 2500);
    }

    _stopPingLoop() {
      if (this.pingInterval) {
        clearInterval(this.pingInterval);
        this.pingInterval = null;
      }
    }

    _handleServerMessage(msg) {
      if (!msg || !msg.type) return;

      switch (msg.type) {
        case 'PONG':
          if (msg.clientTime) {
            this.rttMs = Math.max(1, Math.min(999, Date.now() - msg.clientTime));
            this._emit('PING_UPDATE', { rttMs: this.rttMs });
          }
          return;
        case 'ROOM_JOINED':
          this.roomCode = msg.roomCode;
          this.playerId = msg.playerId;
          this.sessionToken = msg.sessionToken;
          this.isHost = Boolean(msg.isHost);
          break;
        case 'RECONNECTED':
          this.roomCode = msg.roomCode;
          this.playerId = msg.playerId;
          this.sessionToken = msg.sessionToken;
          this.isHost = Boolean(msg.isHost);
          if (msg.roomState) this.roomState = msg.roomState;
          break;
        case 'ROOM_STATE':
          this.roomState = msg;
          this.roomCode = msg.roomCode;
          this.isHost = Boolean(this.playerId && msg.hostId === this.playerId);
          this.inRace = msg.state === 'RACING';
          break;
        case 'HOST_MIGRATED':
          this.isHost = Boolean(this.playerId && msg.hostId === this.playerId);
          break;
        case 'RACE_START':
          this.inRace = true;
          break;
        case 'RACE_RESULTS':
          this.inRace = false;
          break;
      }

      this._emit(msg.type, msg);
      this._emit('*', msg);
    }

    isConnected() {
      return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
    }

    send(payload) {
      if (!this.isConnected()) return false;
      try {
        this.ws.send(JSON.stringify(payload));
        return true;
      } catch (_) {
        return false;
      }
    }

    createRoom(profile, config = {}) {
      return this.send({
        type: 'CREATE_ROOM',
        name: profile.name,
        kartId: profile.kartId,
        paintIndex: profile.paintIndex || 0,
        skinId: profile.skinId || 'classic',
        config
      });
    }

    joinRoom(roomCode, profile) {
      return this.send({
        type: 'JOIN_ROOM',
        roomCode: String(roomCode || '').trim().toUpperCase(),
        name: profile.name,
        kartId: profile.kartId,
        paintIndex: profile.paintIndex || 0,
        skinId: profile.skinId || 'classic'
      });
    }

    leaveRoom() {
      this.send({ type: 'LEAVE_ROOM' });
      this.roomCode = null;
      this.sessionToken = null;
      this.roomState = null;
      this.isHost = false;
      this.inRace = false;
    }

    setProfile(profile) {
      return this.send({
        type: 'SET_PROFILE',
        name: profile.name,
        kartId: profile.kartId,
        paintIndex: profile.paintIndex,
        skinId: profile.skinId
      });
    }

    setReady(ready) {
      return this.send({ type: 'SET_READY', ready: Boolean(ready) });
    }

    setRoomConfig(config) {
      return this.send({ type: 'SET_ROOM_CONFIG', config });
    }

    startRace() {
      return this.send({ type: 'START_RACE' });
    }

    returnToLobby() {
      return this.send({ type: 'RETURN_TO_LOBBY' });
    }

    sendRaceState(vehicle, input) {
      if (!this.isConnected() || !vehicle) return;
      this.send({
        type: 'STATE',
        x: Number(vehicle.position.x.toFixed(2)),
        y: Number(vehicle.position.y.toFixed(2)),
        z: Number(vehicle.position.z.toFixed(2)),
        yaw: Number(vehicle.yaw.toFixed(3)),
        spd: Number(vehicle.speed.toFixed(1)),
        p: Number((vehicle.roadPitchVisual || 0).toFixed(2)),
        b: Number((vehicle.roadBankVisual || 0).toFixed(2)),
        st: Number((vehicle.steerVisual || 0).toFixed(2)),
        dr: Number((vehicle.driftVisualAngle || 0).toFixed(2)),
        air: vehicle.isAirborne ? 1 : 0,
        in: input ? {
          u: input.up ? 1 : 0,
          d: input.down ? 1 : 0,
          l: input.left ? 1 : 0,
          r: input.right ? 1 : 0,
          dr: input.drift ? 1 : 0
        } : undefined
      });
    }

    requestUseItem() {
      return this.send({ type: 'REQ_USE_ITEM' });
    }

    disconnect(silent = false) {
      this.manualClose = true;
      clearTimeout(this.reconnectTimer);
      this._stopPingLoop();
      if (this.ws) {
        try {
          if (this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'LEAVE_ROOM' }));
          }
          this.ws.close(1000, 'Client disconnect');
        } catch (_) { /* ignore */ }
        this.ws = null;
      }
      this.roomCode = null;
      this.sessionToken = null;
      this.roomState = null;
      this.playerId = null;
      this.isHost = false;
      this.inRace = false;
      this.status = 'disconnected';
      if (!silent) {
        this._emit('STATUS', { status: 'disconnected' });
      }
    }
  }

  FKR.NetworkClient = NetworkClient;
})();
