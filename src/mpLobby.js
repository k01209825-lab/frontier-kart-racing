// Frontier Kart Racing - Multiplayer Hub & 6-Player Lobby UI Controller
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});

  class MultiplayerController {
    constructor(game) {
      this.game = game;
      this.net = new FKR.NetworkClient();
      this.localHostInfo = null;
      this.connectionMode = 'online'; // 'online' | 'local'
      this.lastConfigKey = '';

      this._bindDom();
      this._bindNetworkEvents();
    }

    _el(id) {
      return document.getElementById(id);
    }

    getLocalProfile() {
      const nickInput = this._el('mp-nickname');
      const rawName = (nickInput && nickInput.value.trim()) || FKR.NetworkClient.getSavedNickname() || 'PLAYER';
      return {
        name: rawName.slice(0, 16),
        kartId: this.game.settings.selectedKartId,
        paintIndex: this.game.settings.selectedPaintIndex || 0,
        skinId: this.game.settings.selectedSkinId || 'classic'
      };
    }

    _setHubStatus(msg, tone = 'info') {
      const el = this._el('mp-hub-status');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden', 'error', 'success');
      if (tone === 'error') el.classList.add('error');
      else if (tone === 'success') el.classList.add('success');
    }

    _setLobbyStatus(msg, tone = 'info') {
      const el = this._el('mp-lobby-status');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden', 'error', 'success');
      if (tone === 'error') el.classList.add('error');
      else if (tone === 'success') el.classList.add('success');
    }

    openHub() {
      const nickEl = this._el('mp-nickname');
      if (nickEl) nickEl.value = FKR.NetworkClient.getSavedNickname();

      const onlineUrlEl = this._el('mp-online-url');
      if (onlineUrlEl && !onlineUrlEl.value) {
        onlineUrlEl.value = FKR.NetworkClient.getSavedOnlineUrl() || 'wss://frontier-kart-mp.fly.dev';
      }

      const localHostEl = this._el('mp-local-host');
      if (localHostEl && !localHostEl.value) {
        localHostEl.value = FKR.NetworkClient.getSavedLocalHost();
      }

      const kartLabel = this._el('mp-hub-kart-label');
      if (kartLabel) {
        const k = FKR.getKartById(this.game.settings.selectedKartId);
        kartLabel.textContent = `${k.name} (${k.driver})`;
      }

      this._refreshElectronHostUi();
      this._setHubStatus('Pilih Online Multiplayer (WSS) atau Local Multiplayer (Wi-Fi / Hotspot — tanpa internet).', 'info');
    }

    async _refreshElectronHostUi() {
      const hostBox = this._el('mp-local-electron-host');
      const clientHint = this._el('mp-local-non-electron-hint');
      const isElectron = Boolean(window.FKR_DESKTOP && window.FKR_DESKTOP.startLocalHost);

      if (hostBox) hostBox.classList.toggle('hidden', !isElectron);
      if (clientHint) clientHint.classList.toggle('hidden', isElectron);

      if (isElectron) {
        try {
          const st = await window.FKR_DESKTOP.getLocalHostStatus();
          if (st && st.running) {
            this.localHostInfo = st;
            this._renderLanInfoBox(st);
          } else if (st && st.lan && st.lan.length > 0) {
            const box = this._el('mp-lan-info-box');
            if (box) {
              box.classList.remove('hidden');
              box.innerHTML = `<div>📡 Wi-Fi / LAN Laptop terdeteksi: <code>${st.lan[0].ip}:8765</code> (Klik tombol Host di atas untuk menyalakan server lokal)</div>`;
            }
          }
        } catch (_) { /* ignore */ }
      }
    }

    _renderLanInfoBox(info) {
      const box = this._el('mp-lan-info-box');
      const stopBtn = this._el('btn-mp-local-stop');
      const lobbyLanBar = this._el('mp-lobby-lan-bar');
      if (stopBtn) stopBtn.classList.toggle('hidden', !info || !info.running);

      if (!info || !info.running) {
        if (box) box.classList.add('hidden');
        if (lobbyLanBar) lobbyLanBar.classList.add('hidden');
        return;
      }

      const primary = (info.lan && info.lan[0]) || { httpUrl: info.localHttpUrl, wsUrl: info.localWsUrl, ip: '127.0.0.1' };
      const html = `
        <div><strong>✅ Local Host Server AKTIF (Port ${info.port})</strong> — Tanpa Internet!</div>
        <div>📱 <strong>Android / Browser Laptop (Wi-Fi / Hotspot sama):</strong> Buka <code>${primary.httpUrl}</code></div>
        <div>🔌 <strong>Alamat Direct WS / APK:</strong> <code>${primary.ip}:${info.port}</code></div>
      `;
      if (box) {
        box.innerHTML = html;
        box.classList.remove('hidden');
      }
      if (lobbyLanBar) {
        lobbyLanBar.innerHTML = `📶 <strong>LOCAL HOST LAN:</strong> Teman di Wi-Fi/Hotspot buka <code>${primary.httpUrl}</code> lalu masukkan kode room <code>${this.net.roomCode || '------'}</code>`;
        lobbyLanBar.classList.remove('hidden');
      }
    }

    _populateTrackAndKartDropdowns() {
      const trackSel = this._el('mp-cfg-track');
      if (trackSel && trackSel.options.length === 0) {
        FKR.TRACKS.forEach((t) => {
          const opt = document.createElement('option');
          opt.value = t.id;
          opt.textContent = `${t.name} (${t.difficulty})`;
          trackSel.appendChild(opt);
        });
      }

      const kartSel = this._el('mp-lobby-kart-select');
      if (kartSel) {
        kartSel.innerHTML = '';
        const unlocked = new Set(this.game.progress.unlockedKarts || [FKR.KARTS[0].id]);
        FKR.KARTS.forEach((k) => {
          if (!unlocked.has(k.id)) return;
          const opt = document.createElement('option');
          opt.value = k.id;
          opt.textContent = `${k.name} (${k.driver})`;
          if (k.id === this.game.settings.selectedKartId) opt.selected = true;
          kartSel.appendChild(opt);
        });
      }
    }

    _bindDom() {
      const onClick = (id, fn) => {
        const el = this._el(id);
        if (el) el.addEventListener('click', () => {
          this.game.sound?.playClick?.();
          fn();
        });
      };

      onClick('btn-mp-hub-back', () => {
        this.game.returnToMenu();
      });

      onClick('btn-mp-hub-garage', () => {
        this.game.openGarage();
      });

      const nickEl = this._el('mp-nickname');
      if (nickEl) {
        nickEl.addEventListener('change', () => {
          FKR.NetworkClient.saveNickname(nickEl.value);
        });
      }

      // Online Create Room
      onClick('btn-mp-online-create', async () => {
        const url = (this._el('mp-online-url')?.value || '').trim();
        if (!url) return this._setHubStatus('Masukkan alamat Server Online (wss://...).', 'error');
        FKR.NetworkClient.saveNickname(this.getLocalProfile().name);
        FKR.NetworkClient.saveOnlineUrl(url);
        this.connectionMode = 'online';
        this._setHubStatus(`Menghubungkan ke server online (${url})...`, 'info');
        try {
          await this.net.connect(url, 'online');
          this.net.createRoom(this.getLocalProfile(), {
            trackId: this.game.settings.selectedTrackId,
            timeOfDay: this.game.settings.selectedTimeOfDay || 'noon',
            laps: this.game.settings.laps || 3,
            battleMode: false,
            balancedStats: true,
            fillBots: true
          });
        } catch (err) {
          this._setHubStatus(`Gagal terhubung ke Online Server: ${err.message}`, 'error');
        }
      });

      // Online Join Room
      onClick('btn-mp-online-join', async () => {
        const url = (this._el('mp-online-url')?.value || '').trim();
        const code = (this._el('mp-online-code')?.value || '').trim().toUpperCase();
        if (!url) return this._setHubStatus('Masukkan alamat Server Online (wss://...).', 'error');
        if (code.length < 4) return this._setHubStatus('Masukkan Kode Room (6 karakter).', 'error');
        FKR.NetworkClient.saveNickname(this.getLocalProfile().name);
        FKR.NetworkClient.saveOnlineUrl(url);
        this.connectionMode = 'online';
        this._setHubStatus(`Bergabung ke room ${code}...`, 'info');
        try {
          await this.net.connect(url, 'online');
          this.net.joinRoom(code, this.getLocalProfile());
        } catch (err) {
          this._setHubStatus(`Gagal bergabung Online: ${err.message}`, 'error');
        }
      });

      // Local Host (Windows Electron 1-Click!)
      onClick('btn-mp-local-host', async () => {
        if (!window.FKR_DESKTOP?.startLocalHost) {
          return this._setHubStatus('Hosting Local Server tersedia di Windows Electron Desktop.', 'error');
        }
        FKR.NetworkClient.saveNickname(this.getLocalProfile().name);
        this.connectionMode = 'local';
        this._setHubStatus('Menyalakan Local LAN Server (Port 8765)...', 'info');
        try {
          const res = await window.FKR_DESKTOP.startLocalHost({ port: 8765 });
          if (!res || !res.ok) throw new Error(res?.error || 'Tidak bisa menyalakan Local Server');
          this.localHostInfo = res;
          this._renderLanInfoBox(res);
          await this.net.connect(res.localWsUrl, 'local');
          this.net.createRoom(this.getLocalProfile(), {
            trackId: this.game.settings.selectedTrackId,
            timeOfDay: this.game.settings.selectedTimeOfDay || 'noon',
            laps: this.game.settings.laps || 3,
            battleMode: false,
            balancedStats: true,
            fillBots: true
          });
        } catch (err) {
          this._setHubStatus(`Gagal memulai Local Host: ${err.message}`, 'error');
        }
      });

      // Stop Local Host
      onClick('btn-mp-local-stop', async () => {
        this.net.disconnect(true);
        if (window.FKR_DESKTOP?.stopLocalHost) {
          await window.FKR_DESKTOP.stopLocalHost();
        }
        this.localHostInfo = null;
        this._renderLanInfoBox(null);
        this._setHubStatus('Local Host Server dihentikan.', 'info');
      });

      // Local Join Room (Wi-Fi / Hotspot)
      onClick('btn-mp-local-join', async () => {
        const hostAddr = (this._el('mp-local-host')?.value || '').trim();
        const code = (this._el('mp-local-code')?.value || '').trim().toUpperCase();
        if (!hostAddr) return this._setHubStatus('Masukkan IP:Port Host (contoh: 192.168.1.10:8765).', 'error');
        if (code.length < 4) return this._setHubStatus('Masukkan Kode Room (6 karakter).', 'error');
        FKR.NetworkClient.saveNickname(this.getLocalProfile().name);
        FKR.NetworkClient.saveLocalHost(hostAddr);
        this.connectionMode = 'local';
        this._setHubStatus(`Menghubungkan ke Local Host ${hostAddr}...`, 'info');
        try {
          await this.net.connect(hostAddr, 'local');
          this.net.joinRoom(code, this.getLocalProfile());
        } catch (err) {
          this._setHubStatus(`Gagal terhubung ke Local Host (${hostAddr}): ${err.message}`, 'error');
        }
      });

      // Lobby Buttons
      onClick('btn-mp-leave', () => {
        this.net.disconnect(true);
        this.game.openMultiplayerHub();
      });

      onClick('mp-lobby-code', () => {
        if (this.net.roomCode && navigator.clipboard) {
          navigator.clipboard.writeText(this.net.roomCode).catch(() => {});
          this._setLobbyStatus(`Kode Room ${this.net.roomCode} disalin ke clipboard!`, 'success');
        }
      });

      onClick('btn-mp-ready', () => {
        const me = this.net.roomState?.players?.find((p) => p.id === this.net.playerId);
        if (!me) return;
        this.net.setReady(!me.ready);
      });

      onClick('btn-mp-start', () => {
        this.net.startRace();
      });

      // Lobby Host Config Controls
      const sendHostConfig = (patch) => {
        if (!this.net.isHost) return;
        this.net.setRoomConfig(patch);
      };

      const trackSel = this._el('mp-cfg-track');
      if (trackSel) trackSel.addEventListener('change', () => sendHostConfig({ trackId: trackSel.value }));

      const lapsSel = this._el('mp-cfg-laps');
      if (lapsSel) lapsSel.addEventListener('change', () => sendHostConfig({ laps: Number(lapsSel.value) }));

      const battleChk = this._el('mp-cfg-battle');
      if (battleChk) battleChk.addEventListener('change', () => sendHostConfig({ battleMode: battleChk.checked }));

      const balChk = this._el('mp-cfg-balanced');
      if (balChk) balChk.addEventListener('change', () => sendHostConfig({ balancedStats: balChk.checked }));

      const botChk = this._el('mp-cfg-bots');
      if (botChk) botChk.addEventListener('change', () => sendHostConfig({ fillBots: botChk.checked }));

      document.querySelectorAll('.mp-tod-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!this.net.isHost) return;
          this.game.sound?.playClick?.();
          sendHostConfig({ timeOfDay: btn.dataset.tod });
        });
      });

      const kartSel = this._el('mp-lobby-kart-select');
      if (kartSel) {
        kartSel.addEventListener('change', () => {
          this.game.settings.selectedKartId = kartSel.value;
          FKR.saveSettings(this.game.settings);
          this.net.setProfile(this.getLocalProfile());
        });
      }
    }

    _bindNetworkEvents() {
      this.net.on('STATUS', (st) => {
        if (st.status === 'reconnecting') {
          this.game.ui.setReconnectBanner(`⚠️ Koneksi terputus — menyambung ulang (${st.attempt}/${st.maxAttempts})...`, true);
        } else if (st.status === 'connected') {
          this.game.ui.setReconnectBanner('', false);
        } else if (st.status === 'disconnected') {
          this.game.ui.updatePingBadge(0, false);
          this.game.ui.setReconnectBanner('', false);
          if (this.game.isMultiplayer) {
            this.game.ui.showBattleToast('⚠️ Terputus dari server multiplayer.');
          }
        }
      });

      this.net.on('PING_UPDATE', ({ rttMs }) => {
        if (this.game.isMultiplayer) {
          this.game.ui.updatePingBadge(rttMs, true);
        }
      });

      this.net.on('ERROR', (msg) => {
        const txt = msg.message || msg.code || 'Terjadi kesalahan jaringan.';
        if (this.game.state === 'MP_HUB') this._setHubStatus(txt, 'error');
        else if (this.game.state === 'MP_LOBBY') this._setLobbyStatus(txt, 'error');
        else this.game.ui.showBattleToast(`⚠️ ${txt}`);
      });

      this.net.on('ROOM_JOINED', () => {
        this._populateTrackAndKartDropdowns();
        this.game.openMultiplayerLobby();
      });

      this.net.on('ROOM_STATE', (roomState) => {
        this._renderLobby(roomState);
      });

      this.net.on('HOST_MIGRATED', (msg) => {
        const notice = msg.hostId === this.net.playerId
          ? '👑 Kamu sekarang menjadi HOST Room!'
          : `👑 ${msg.hostName} menjadi Host baru.`;
        this._setLobbyStatus(notice, 'success');
        if (this.game.isMultiplayer) this.game.ui.showBattleToast(notice);
      });

      this.net.on('PLAYER_DISCONNECTED', (msg) => {
        if (this.game.isMultiplayer) {
          this.game.ui.showBattleToast(`⚠️ ${msg.name} terputus (AI Autopilot ${msg.graceSec}s)`);
        }
      });

      this.net.on('PLAYER_RECONNECTED', (msg) => {
        if (this.game.isMultiplayer) {
          this.game.ui.showBattleToast(`✅ ${msg.name} tersambung kembali!`);
        }
      });

      this.net.on('RECONNECTED', (msg) => {
        this.game.ui.setReconnectBanner('', false);
        if (msg.raceSnapshot && msg.raceSnapshot.phase !== 'FINISHED') {
          this.game.startMultiplayerRace(msg.raceSnapshot, msg.raceSnapshot);
          this.game.ui.showBattleToast('✅ Tersambung kembali ke balapan!');
        } else if (msg.roomState) {
          this._renderLobby(msg.roomState);
          this.game.openMultiplayerLobby();
        }
      });

      this.net.on('RACE_START', (msg) => {
        this.game.startMultiplayerRace(msg, null);
      });

      this.net.on('SNAPSHOT', (msg) => {
        this.game.onMultiplayerSnapshot(msg);
      });

      this.net.on('STATE_CORRECTION', (msg) => {
        this.game.onMultiplayerCorrection(msg);
      });

      this.net.on('ITEM_BOX_STATE', (msg) => {
        this.game.onMultiplayerItemBox(msg);
      });

      this.net.on('ITEM_GRANTED', (msg) => {
        this.game.onMultiplayerItemGranted(msg);
      });

      this.net.on('ITEM_EFFECT', (msg) => {
        this.game.onMultiplayerItemEffect(msg);
      });

      this.net.on('ITEM_HIT', (msg) => {
        this.game.onMultiplayerItemHit(msg);
      });

      this.net.on('ENTITY_SPAWN', (msg) => {
        this.game.onMultiplayerEntitySpawn(msg);
      });

      this.net.on('ENTITY_REMOVE', (msg) => {
        this.game.onMultiplayerEntityRemove(msg);
      });

      this.net.on('KART_BUMP', (msg) => {
        this.game.onMultiplayerKartBump(msg);
      });

      this.net.on('LAP_COMPLETE', (msg) => {
        this.game.onMultiplayerLapComplete(msg);
      });

      this.net.on('RACE_RESULTS', (msg) => {
        this.game.onMultiplayerRaceResults(msg);
      });
    }

    _renderLobby(room) {
      if (!room) return;
      this._populateTrackAndKartDropdowns();

      const codeEl = this._el('mp-lobby-code');
      if (codeEl) codeEl.textContent = `KODE: ${room.roomCode}`;

      const badgeEl = this._el('mp-lobby-mode-badge');
      if (badgeEl) {
        badgeEl.textContent = this.connectionMode === 'local' ? '📶 LOCAL LAN' : '🌍 ONLINE WSS';
      }

      if (this.localHostInfo && this.localHostInfo.running) {
        this._renderLanInfoBox(this.localHostInfo);
      } else {
        const lanBar = this._el('mp-lobby-lan-bar');
        if (lanBar) lanBar.classList.add('hidden');
      }

      const countEl = this._el('mp-lobby-player-count');
      if (countEl) countEl.textContent = `${room.players.length} / ${room.maxPlayers} PEMAIN`;

      // Render 6 player slots
      const slotsEl = this._el('mp-player-slots');
      if (slotsEl) {
        slotsEl.innerHTML = '';
        for (let i = 0; i < room.maxPlayers; i++) {
          const p = room.players[i];
          const row = document.createElement('div');
          if (p) {
            const isMe = p.id === this.net.playerId;
            const kCfg = FKR.getKartById(p.kartId);
            row.className = `mp-slot-row${isMe ? ' is-me' : ''}`;
            row.innerHTML = `
              <div class="mp-slot-left">
                <span class="mp-slot-num">${i + 1}</span>
                <div>
                  <div class="mp-slot-name">${p.isHost ? '👑 ' : ''}${p.name}${isMe ? ' <span class="you-tag">KAMU</span>' : ''}</div>
                  <div class="mp-slot-kart">🏎️ ${kCfg.name}</div>
                </div>
              </div>
              <span class="mp-ready-pill${p.ready ? ' ready' : ''}">${p.isHost ? '👑 HOST' : (p.ready ? '✅ SIAP' : '⏳ BELUM SIAP')}</span>
            `;
          } else {
            row.className = 'mp-slot-row is-empty';
            row.innerHTML = `
              <div class="mp-slot-left">
                <span class="mp-slot-num">${i + 1}</span>
                <div>
                  <div class="mp-slot-name">${room.config.fillBots ? '🤖 Slot AI Bot (Otomatis)' : 'Slot Kosong'}</div>
                  <div class="mp-slot-kart">Bagikan Kode Room ${room.roomCode} untuk bergabung</div>
                </div>
              </div>
              <span class="mp-ready-pill">${room.config.fillBots ? 'AI READY' : 'KOSONG'}</span>
            `;
          }
          slotsEl.appendChild(row);
        }
      }

      // Sync Room Config UI (Host editable, Guest read-only)
      const isHost = this.net.isHost;
      const trackSel = this._el('mp-cfg-track');
      if (trackSel) {
        trackSel.value = room.config.trackId;
        trackSel.disabled = !isHost;
      }
      const lapsSel = this._el('mp-cfg-laps');
      if (lapsSel) {
        lapsSel.value = String(room.config.laps);
        lapsSel.disabled = !isHost;
      }
      const battleChk = this._el('mp-cfg-battle');
      if (battleChk) {
        battleChk.checked = Boolean(room.config.battleMode);
        battleChk.disabled = !isHost;
      }
      const balChk = this._el('mp-cfg-balanced');
      if (balChk) {
        balChk.checked = Boolean(room.config.balancedStats);
        balChk.disabled = !isHost;
      }
      const botChk = this._el('mp-cfg-bots');
      if (botChk) {
        botChk.checked = Boolean(room.config.fillBots);
        botChk.disabled = !isHost;
      }

      document.querySelectorAll('.mp-tod-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tod === room.config.timeOfDay);
        btn.disabled = !isHost;
      });

      // Live background preview of Host's selected Track & Time of Day while waiting in Lobby!
      const cfgKey = `${room.config.trackId}|${room.config.timeOfDay}`;
      if (this.game.state === 'MP_LOBBY' && cfgKey !== this.lastConfigKey) {
        this.lastConfigKey = cfgKey;
        this.game.previewMultiplayerTrackAndTime(room.config.trackId, room.config.timeOfDay);
      }

      // Footer Ready / Start Buttons
      const readyBtn = this._el('btn-mp-ready');
      const startBtn = this._el('btn-mp-start');
      const me = room.players.find((p) => p.id === this.net.playerId);

      if (readyBtn) {
        readyBtn.classList.toggle('hidden', isHost);
        if (me) {
          readyBtn.textContent = me.ready ? '⏳ BATAL SIAP' : '✅ SIAP BALAP (READY)';
        }
      }
      if (startBtn) {
        startBtn.classList.toggle('hidden', !isHost);
        const allReady = room.players.every((p) => p.isHost || p.ready);
        startBtn.disabled = !allReady;
        startBtn.textContent = allReady ? '🏁 MULAI BALAPAN (6 SLOT)' : '⏳ MENUNGGU PEMAIN SIAP...';
      }

      const roleHint = isHost
        ? 'Kamu adalah HOST — pilih Lintasan & Waktu Balapan, lalu klik MULAI BALAPAN.'
        : 'Menunggu HOST mengatur Lintasan & Waktu Balapan — klik SIAP BALAP jika siap!';
      this._setLobbyStatus(roleHint, 'info');
    }

    returnToLobbyFromRace() {
      if (this.net.isConnected()) {
        if (this.net.isHost) {
          this.net.returnToLobby();
        }
        this.game.openMultiplayerLobby();
        if (this.net.roomState) this._renderLobby(this.net.roomState);
      } else {
        this.game.openMultiplayerHub();
      }
    }
  }

  FKR.MultiplayerController = MultiplayerController;
})();
