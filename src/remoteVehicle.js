// Frontier Kart Racing - 6-Player Remote Kart Interpolation & Floating 3D Nameplates
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});
  const THREE = window.THREE;
  if (!THREE) return;

  const INTERP_DELAY_MS = 85;
  const MAX_EXTRAP_SEC = 0.12;

  function shortestAngleLerp(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  function createNameplateSprite(name, isBot = false, rank = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    const draw = (label, botFlag, rk, disconnected = false) => {
      ctx.clearRect(0, 0, 256, 64);

      // Pill background
      const bg = disconnected
        ? 'rgba(239, 68, 68, 0.85)'
        : (botFlag ? 'rgba(30, 41, 59, 0.80)' : 'rgba(12, 28, 48, 0.86)');
      ctx.fillStyle = bg;
      ctx.strokeStyle = disconnected ? '#fecaca' : (botFlag ? '#94a3b8' : '#38bdf8');
      ctx.lineWidth = 4;

      const x = 10, y = 10, w = 236, h = 44, r = 22;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const text = disconnected
        ? `${label} (AI)`
        : (rk > 0 ? `#${rk} ${label}` : label);
      ctx.font = '800 22px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text.slice(0, 18), 128, 33);
    };

    draw(name, isBot, rank, false);
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.4, 0.85, 1);
    sprite.position.set(0, 2.75, 0);
    sprite.userData = {
      canvas,
      ctx,
      tex,
      lastKey: `${name}|${isBot}|${rank}|0`,
      updateLabel(newRank, disconnected) {
        const key = `${name}|${isBot}|${newRank}|${disconnected ? 1 : 0}`;
        if (key === this.lastKey) return;
        this.lastKey = key;
        draw(name, isBot, newRank, disconnected);
        this.tex.needsUpdate = true;
      }
    };
    return sprite;
  }

  class RemoteKartManager {
    constructor(scene, qualityPresetId = 'HIGH') {
      this.scene = scene;
      this.qualityPresetId = qualityPresetId;
      this.entries = new Map(); // racerId -> { id, vehicle, buffer, nameplate, latest, isBot }
    }

    spawnRemoteRacer(racerInfo, track, isNight = false) {
      const kartCfg = FKR.getKartById(racerInfo.kartId) || FKR.KARTS[0];
      const paintSwatch = (FKR.PAINT_SWATCHES && FKR.PAINT_SWATCHES[racerInfo.paintIndex]) || null;
      const paintHex = paintSwatch ? paintSwatch.hex : null;
      const allowCast = this.qualityPresetId === 'high' || this.qualityPresetId === 'ultra';
      const minimapPalette = ['#00e5ff', '#ffbe0b', '#c77dff', '#34d399', '#fb7185', '#f97316'];

      const vehicle = new FKR.KartVehicle(kartCfg, {
        isPlayer: false,
        name: racerInfo.name,
        paintHex,
        skinId: racerInfo.skinId || 'classic',
        upgrades: null,
        castShadow: allowCast,
        minimapColor: minimapPalette[(racerInfo.slotIndex || 0) % minimapPalette.length]
      });
      vehicle.racerId = racerInfo.id;

      if (isNight && typeof vehicle.setNightLights === 'function') {
        vehicle.setNightLights(true);
      }

      const initSnap = {
        time: performance.now(),
        x: racerInfo.x,
        y: racerInfo.y,
        z: racerInfo.z,
        yaw: racerInfo.yaw,
        spd: 0,
        p: 0,
        b: 0,
        st: 0,
        dr: 0,
        air: 0,
        lap: 1,
        rk: racerInfo.slotIndex + 1,
        fin: 0,
        bst: 0,
        shd: 0,
        mag: 0,
        fm: 0,
        spn: 0,
        dc: 0
      };
      vehicle.applyRemoteSnapshot(initSnap, 0.016);

      const nameplate = createNameplateSprite(racerInfo.name, racerInfo.isBot, racerInfo.slotIndex + 1);
      vehicle.mesh.add(nameplate);
      this.scene.add(vehicle.mesh);

      this.entries.set(racerInfo.id, {
        id: racerInfo.id,
        name: racerInfo.name,
        isBot: Boolean(racerInfo.isBot),
        vehicle,
        nameplate,
        buffer: [initSnap],
        latest: initSnap
      });

      return vehicle;
    }

    pushSnapshot(snapshotPacket, localPlayerId) {
      if (!snapshotPacket || !Array.isArray(snapshotPacket.r)) return;
      const now = performance.now();

      for (const s of snapshotPacket.r) {
        if (s.id === localPlayerId) continue;
        const entry = this.entries.get(s.id);
        if (!entry) continue;

        const stamped = { ...s, time: now };
        entry.buffer.push(stamped);
        entry.latest = stamped;
        if (entry.buffer.length > 10) entry.buffer.shift();
      }
    }

    update(dt) {
      const renderTime = performance.now() - INTERP_DELAY_MS;

      for (const entry of this.entries.values()) {
        const buf = entry.buffer;
        if (buf.length === 0) continue;

        let state;
        if (buf.length === 1 || renderTime <= buf[0].time) {
          state = buf[0];
        } else if (renderTime >= buf[buf.length - 1].time) {
          // Mild velocity dead-reckoning capped at 120ms to hide Wi-Fi/4G packet jitter!
          const last = buf[buf.length - 1];
          const extrap = Math.min(MAX_EXTRAP_SEC, (renderTime - last.time) / 1000);
          const fwdX = -Math.sin(last.yaw);
          const fwdZ = -Math.cos(last.yaw);
          state = {
            ...last,
            x: last.x + fwdX * (last.spd || 0) * extrap,
            z: last.z + fwdZ * (last.spd || 0) * extrap
          };
        } else {
          // Interpolate between bracketing server snapshots
          let a = buf[0];
          let b = buf[buf.length - 1];
          for (let i = 0; i < buf.length - 1; i++) {
            if (buf[i].time <= renderTime && buf[i + 1].time >= renderTime) {
              a = buf[i];
              b = buf[i + 1];
              break;
            }
          }
          const span = Math.max(1, b.time - a.time);
          const t = Math.max(0, Math.min(1, (renderTime - a.time) / span));
          state = {
            ...b,
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            z: a.z + (b.z - a.z) * t,
            yaw: shortestAngleLerp(a.yaw, b.yaw, t),
            spd: a.spd + (b.spd - a.spd) * t,
            p: a.p + (b.p - a.p) * t,
            b: a.b + (b.b - a.b) * t,
            st: a.st + (b.st - a.st) * t,
            dr: a.dr + (b.dr - a.dr) * t
          };
        }

        entry.vehicle.applyRemoteSnapshot(state, dt);
        if (entry.nameplate && entry.nameplate.userData) {
          entry.nameplate.userData.updateLabel(state.rk || 0, Boolean(state.dc));
        }
      }
    }

    getVehicles() {
      const out = [];
      for (const e of this.entries.values()) out.push(e.vehicle);
      return out;
    }

    getVehicleById(id) {
      return this.entries.get(id)?.vehicle || null;
    }

    dispose() {
      for (const entry of this.entries.values()) {
        if (entry.nameplate) {
          entry.nameplate.userData?.tex?.dispose();
          entry.nameplate.material?.dispose();
        }
        this.scene.remove(entry.vehicle.mesh);
      }
      this.entries.clear();
    }
  }

  FKR.RemoteKartManager = RemoteKartManager;
})();
