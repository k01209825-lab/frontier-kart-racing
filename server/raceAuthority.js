'use strict';

// Server-Authoritative Race Simulation & Anti-Cheat Validation Loop (20 Hz)
// Validates vehicle movement, checkpoints, laps, rankings, item boxes, 6 power-ups,
// kart-to-kart collisions, disconnect autopilot grace period, and official match results!

const TICK_HZ = 20;
const TICK_MS = Math.round(1000 / TICK_HZ);
const POST_FINISH_GRACE_SEC = 22.0;

class RaceAuthority {
  constructor(room, registry, broadcastFn, sendToPlayerFn, onRaceCompleteFn) {
    this.room = room;
    this.registry = registry;
    this.broadcast = broadcastFn;
    this.sendToPlayer = sendToPlayerFn;
    this.onRaceComplete = onRaceCompleteFn;

    this.track = registry.getTrack(room.config.trackId);
    this.totalLaps = Math.max(2, Math.min(5, Number(room.config.laps) || 3));
    this.battleMode = Boolean(room.config.battleMode);
    this.balancedStats = room.config.balancedStats !== false;

    this.phase = 'COUNTDOWN'; // COUNTDOWN | RACING | FINISHED
    this.countdownSec = 3.2;
    this.raceTime = 0;
    this.firstFinishTime = null;
    this.timerHandle = null;
    this.lastTickAt = Date.now();
    this.entitySeq = 1;

    this.itemBoxes = registry.buildItemBoxes(this.track.id, this.battleMode);
    this.hazards = [];     // { id, type:'banana', ownerId, x, y, z, life, armDelay }
    this.projectiles = []; // { id, type:'foam', ownerId, targetId, x, y, z, dx, dz, speed, life }

    // Build racer state map from room players (+ optional AI fill)
    this.racers = new Map();
    const list = room.getActiveRacerList();
    list.forEach((p, slotIdx) => {
      const slot = registry.getStartGridSlot(this.track.id, slotIdx, list.length);
      const kartCfg = registry.getKart(p.kartId);
      const baseMax = kartCfg?.physics?.maxSpeed || 58;
      const boostPow = kartCfg?.physics?.boostPower || 20;
      const upgradeMargin = this.balancedStats ? 0 : 6.0;
      const maxLegalSpeed = baseMax + boostPow + upgradeMargin + 22.0; // Generous downhill + turbo headroom

      this.racers.set(p.id, {
        id: p.id,
        name: p.name,
        slotIndex: slotIdx,
        isBot: Boolean(p.isBot),
        disconnected: false,
        kartId: p.kartId,
        paintIndex: p.paintIndex || 0,
        skinId: p.skinId || 'classic',
        maxLegalSpeed,
        // Live kinematic state
        x: slot.x,
        y: slot.y,
        z: slot.z,
        yaw: slot.yaw,
        speed: 0,
        pitch: 0,
        bank: 0,
        steer: 0,
        drift: 0,
        air: false,
        input: { up: false, down: false, left: false, right: false, drift: false },
        // Authoritative race progression
        trackIndex: slot.trackIndex,
        progress: slot.trackIndex / this.track.samples.length,
        prevProgress: slot.trackIndex / this.track.samples.length,
        lap: 1,
        lapStarted: false,
        checkpointMask: 0,
        lapStartTime: 0,
        bestLapTime: null,
        finished: false,
        finishTime: null,
        rank: slotIdx + 1,
        // Authoritative battle/status timers
        heldPowerup: null,
        powerupCooldown: 0,
        boostTimer: 0,
        shieldTimer: 0,
        magnetTimer: 0,
        foamSlowTimer: 0,
        spinTimer: 0,
        paintTimer: 0,
        coinsCollected: 0,
        battleHits: 0,
        // Anti-cheat strike counter
        lastClientUpdateAt: Date.now(),
        cheatStrikes: 0,
        bumpCooldown: 0
      });
    });
  }

  start() {
    this.lastTickAt = Date.now();
    this.broadcast({
      type: 'RACE_START',
      roomCode: this.room.code,
      config: this.room.config,
      serverNow: this.lastTickAt,
      countdownSec: this.countdownSec,
      racers: this.getInitialRosterPayload(),
      itemBoxes: this.itemBoxes.map((b) => ({ id: b.id, x: b.x, y: b.y, z: b.z, active: b.active }))
    });

    this.timerHandle = setInterval(() => this._tick(), TICK_MS);
  }

  stop() {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  getInitialRosterPayload() {
    const out = [];
    for (const r of this.racers.values()) {
      out.push({
        id: r.id,
        name: r.name,
        slotIndex: r.slotIndex,
        isBot: r.isBot,
        kartId: r.kartId,
        paintIndex: r.paintIndex,
        skinId: r.skinId,
        x: Number(r.x.toFixed(2)),
        y: Number(r.y.toFixed(2)),
        z: Number(r.z.toFixed(2)),
        yaw: Number(r.yaw.toFixed(3)),
        trackIndex: r.trackIndex
      });
    }
    return out;
  }

  getReconnectSnapshot() {
    return {
      phase: this.phase,
      raceTime: Number(this.raceTime.toFixed(2)),
      countdownSec: Number(Math.max(0, this.countdownSec).toFixed(2)),
      config: this.room.config,
      racers: this.getInitialRosterPayload(),
      snapshot: this._buildSnapshotPacket(),
      itemBoxes: this.itemBoxes.map((b) => ({ id: b.id, active: b.active })),
      hazards: this.hazards.map((h) => ({ id: h.id, type: h.type, x: h.x, y: h.y, z: h.z })),
      projectiles: this.projectiles.map((p) => ({ id: p.id, type: p.type, x: p.x, y: p.y, z: p.z }))
    };
  }

  markPlayerConnection(playerId, disconnected) {
    const r = this.racers.get(playerId);
    if (!r) return;
    r.disconnected = Boolean(disconnected);
  }

  // Receive client kinematic state + validate speed / teleport anti-cheat!
  handleClientState(playerId, msg) {
    const r = this.racers.get(playerId);
    if (!r || r.isBot || r.disconnected) return;
    if (this.phase !== 'RACING' || r.finished) return;

    const now = Date.now();
    const dt = Math.max(0.025, Math.min(0.6, (now - r.lastClientUpdateAt) / 1000));
    r.lastClientUpdateAt = now;

    const nx = Number(msg.x);
    const ny = Number(msg.y);
    const nz = Number(msg.z);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) return;

    // Anti-teleport / Anti-speedhack distance clamp!
    const distMoved = Math.hypot(nx - r.x, nz - r.z);
    const maxAllowedMove = Math.max(14, r.maxLegalSpeed * dt * 1.45);
    if (distMoved > maxAllowedMove) {
      r.cheatStrikes += 1;
      if (r.cheatStrikes >= 3) {
        r.cheatStrikes = 0;
        this.sendToPlayer(playerId, {
          type: 'STATE_CORRECTION',
          x: r.x,
          y: r.y,
          z: r.z,
          yaw: r.yaw,
          speed: Math.min(r.speed, 30)
        });
      }
      return;
    }
    r.cheatStrikes = Math.max(0, r.cheatStrikes - 1);

    r.x = nx;
    r.y = Math.max(-10, Math.min(180, ny));
    r.z = nz;
    if (Number.isFinite(msg.yaw)) r.yaw = msg.yaw;
    if (Number.isFinite(msg.spd)) r.speed = Math.max(-25, Math.min(r.maxLegalSpeed, msg.spd));
    if (Number.isFinite(msg.p)) r.pitch = Math.max(-0.9, Math.min(0.9, msg.p));
    if (Number.isFinite(msg.b)) r.bank = Math.max(-0.9, Math.min(0.9, msg.b));
    if (Number.isFinite(msg.st)) r.steer = Math.max(-1, Math.min(1, msg.st));
    if (Number.isFinite(msg.dr)) r.drift = Math.max(-0.6, Math.min(0.6, msg.dr));
    r.air = Boolean(msg.air);
    if (msg.in && typeof msg.in === 'object') {
      r.input = {
        up: Boolean(msg.in.u),
        down: Boolean(msg.in.d),
        left: Boolean(msg.in.l),
        right: Boolean(msg.in.r),
        drift: Boolean(msg.in.dr)
      };
    }

    // Track spline projection + Authoritative Checkpoint / Lap progression!
    this._advanceRacerProgress(r);
  }

  // Authoritative Power-Up Usage Request!
  handleUsePowerup(playerId) {
    const user = this.racers.get(playerId);
    if (!user || this.phase !== 'RACING' || user.finished) return;
    if (!user.heldPowerup || user.powerupCooldown > 0) return;

    const id = user.heldPowerup;
    const def = this.registry.powerups[id];
    if (!def) return;

    user.heldPowerup = null;
    user.powerupCooldown = def.cooldown || 0.8;

    const fwdX = -Math.sin(user.yaw);
    const fwdZ = -Math.cos(user.yaw);

    if (id === 'turbo') {
      user.boostTimer = Math.max(user.boostTimer, def.duration || 2.1);
      this.broadcast({ type: 'ITEM_EFFECT', kind: 'turbo', userId: user.id, duration: user.boostTimer });
      return;
    }

    if (id === 'shield') {
      user.shieldTimer = def.duration || 5.5;
      this.broadcast({ type: 'ITEM_EFFECT', kind: 'shield', userId: user.id, duration: user.shieldTimer });
      return;
    }

    if (id === 'magnet') {
      user.magnetTimer = def.duration || 5.0;
      user.coinsCollected += 2;
      this.broadcast({ type: 'ITEM_EFFECT', kind: 'magnet', userId: user.id, duration: user.magnetTimer });
      return;
    }

    if (id === 'banana') {
      const entityId = `ban_${this.entitySeq++}`;
      const bx = user.x - fwdX * 3.4;
      const bz = user.z - fwdZ * 3.4;
      const q = this.registry.queryProgress(this.track.id, bx, user.y, bz, user.trackIndex);
      const by = (q.sample ? q.sample.y : user.y) + 0.08;
      const hz = { id: entityId, type: 'banana', ownerId: user.id, x: bx, y: by, z: bz, life: 22.0, armDelay: 0.85 };
      this.hazards.push(hz);
      this.broadcast({ type: 'ENTITY_SPAWN', entity: { id: hz.id, type: 'banana', ownerId: user.id, x: bx, y: by, z: bz } });
      return;
    }

    if (id === 'paint') {
      const rivals = Array.from(this.racers.values()).filter((v) => v.id !== user.id && !v.finished);
      const ahead = rivals.filter((v) => v.rank < user.rank);
      const targets = ahead.length > 0 ? ahead.slice(0, 2) : rivals.slice(0, 1);
      const hitIds = [];
      const blockedIds = [];
      for (const t of targets) {
        if (t.shieldTimer > 0) {
          t.shieldTimer = 0;
          blockedIds.push(t.id);
        } else {
          t.paintTimer = Math.max(t.paintTimer, def.duration || 2.8);
          user.battleHits += 1;
          hitIds.push(t.id);
        }
      }
      this.broadcast({
        type: 'ITEM_EFFECT',
        kind: 'paint',
        userId: user.id,
        hitIds,
        blockedIds,
        duration: def.duration || 2.8
      });
      return;
    }

    if (id === 'foam') {
      const entityId = `foam_${this.entitySeq++}`;
      const target = this._findHomingTarget(user);
      const proj = {
        id: entityId,
        type: 'foam',
        ownerId: user.id,
        targetId: target ? target.id : null,
        x: user.x + fwdX * 3.0,
        y: user.y + 1.0,
        z: user.z + fwdZ * 3.0,
        dx: fwdX,
        dz: fwdZ,
        speed: 96,
        life: 4.2
      };
      this.projectiles.push(proj);
      this.broadcast({
        type: 'ENTITY_SPAWN',
        entity: { id: proj.id, type: 'foam', ownerId: user.id, x: proj.x, y: proj.y, z: proj.z }
      });
    }
  }

  _findHomingTarget(user) {
    let best = null;
    let bestScore = Infinity;
    for (const v of this.racers.values()) {
      if (v.id === user.id || v.finished) continue;
      const d = Math.hypot(v.x - user.x, v.z - user.z);
      const score = d * (v.rank < user.rank ? 0.55 : 1.35);
      if (score < bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  _rollPowerupForRank(rank, totalRacers) {
    const ratio = totalRacers > 1 ? (rank - 1) / (totalRacers - 1) : 0;
    const weights = ratio < 0.34
      ? { turbo: 0.14, shield: 0.28, paint: 0.10, foam: 0.12, banana: 0.26, magnet: 0.10 }
      : (ratio > 0.66
        ? { turbo: 0.32, shield: 0.14, paint: 0.16, foam: 0.22, banana: 0.06, magnet: 0.10 }
        : { turbo: 0.22, shield: 0.18, paint: 0.16, foam: 0.18, banana: 0.14, magnet: 0.12 });
    let r = Math.random();
    for (const id of this.registry.powerupIds) {
      r -= (weights[id] || 0.15);
      if (r <= 0) return id;
    }
    return 'turbo';
  }

  _advanceRacerProgress(r) {
    const q = this.registry.queryProgress(this.track.id, r.x, r.y, r.z, r.trackIndex);
    r.trackIndex = q.index;
    r.prevProgress = r.progress;
    r.progress = q.progress;

    if (r.finished) return;

    if (!r.lapStarted) {
      if (r.prevProgress > 0.7 && r.progress < 0.25) {
        r.lapStarted = true;
        r.lapStartTime = this.raceTime;
      }
      return;
    }

    // Strict 3-sector bitmask checkpoint validation (identical to Single-Player rules!)
    if (r.progress >= 0.16 && r.progress < 0.46) r.checkpointMask |= 1;
    if (r.progress >= 0.42 && r.progress < 0.72) r.checkpointMask |= 2;
    if (r.progress >= 0.68 && r.progress < 0.94) r.checkpointMask |= 4;

    if (r.checkpointMask === 7 && r.prevProgress > 0.80 && r.progress < 0.22) {
      const lapDur = this.raceTime - r.lapStartTime;
      if (r.bestLapTime === null || lapDur < r.bestLapTime) r.bestLapTime = lapDur;
      r.lapStartTime = this.raceTime;
      r.checkpointMask = 0;
      r.lap += 1;

      if (r.lap > this.totalLaps) {
        r.finished = true;
        r.finishTime = this.raceTime;
        if (this.firstFinishTime === null) this.firstFinishTime = this.raceTime;
        this.broadcast({
          type: 'RACER_FINISHED',
          racerId: r.id,
          finishTime: Number(r.finishTime.toFixed(2)),
          bestLapTime: r.bestLapTime ? Number(r.bestLapTime.toFixed(2)) : null
        });
      } else {
        this.broadcast({
          type: 'LAP_COMPLETE',
          racerId: r.id,
          lap: r.lap,
          totalLaps: this.totalLaps
        });
      }
    }
  }

  _stepServerAutopilot(r, dt) {
    // Smooth server-side spline cruise for AI Bot Fill slots & temporarily disconnected players!
    const samples = this.track.samples;
    const N = samples.length;
    const baseSpd = r.disconnected ? 34 : (44 + (r.slotIndex % 3) * 2.5);
    let targetSpd = r.finished ? 26 : baseSpd;
    if (r.boostTimer > 0) targetSpd += 14;
    if (r.foamSlowTimer > 0) targetSpd *= 0.62;
    if (r.spinTimer > 0) targetSpd *= 0.45;

    r.speed += (targetSpd - r.speed) * Math.min(1, dt * 4);
    const nextIdx = (r.trackIndex + 5) % N;
    const s = samples[nextIdx];
    const lane = ((r.slotIndex % 3) - 1) * 2.6;
    const tx = s.x + s.rx * lane;
    const tz = s.z + s.rz * lane;
    const desiredYaw = Math.atan2(-(tx - r.x), -(tz - r.z));
    let diff = desiredYaw - r.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    r.yaw += diff * Math.min(1, dt * 6.5);
    r.steer = Math.max(-1, Math.min(1, diff * 1.6));

    r.x += -Math.sin(r.yaw) * r.speed * dt;
    r.z += -Math.cos(r.yaw) * r.speed * dt;
    const curS = samples[r.trackIndex];
    r.y += ((curS ? curS.y : r.y) + 0.1 - r.y) * Math.min(1, dt * 10);

    this._advanceRacerProgress(r);

    // Bots also tactically use held power-ups!
    if (r.isBot && r.heldPowerup && r.powerupCooldown <= 0 && Math.random() < dt * 0.7) {
      this.handleUsePowerup(r.id);
    }
  }

  _tick() {
    const now = Date.now();
    const dt = Math.min(0.1, Math.max(0.01, (now - this.lastTickAt) / 1000));
    this.lastTickAt = now;

    if (this.phase === 'COUNTDOWN') {
      this.countdownSec -= dt;
      if (this.countdownSec <= 0) {
        this.countdownSec = 0;
        this.phase = 'RACING';
        this.broadcast({ type: 'RACE_GO', serverNow: now });
      }
      this.broadcast(this._buildSnapshotPacket());
      return;
    }

    if (this.phase === 'FINISHED') return;

    this.raceTime += dt;

    // 1. Decay timers & step Bots / Disconnected autopilot racers
    for (const r of this.racers.values()) {
      if (r.powerupCooldown > 0) r.powerupCooldown = Math.max(0, r.powerupCooldown - dt);
      if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
      if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - dt);
      if (r.magnetTimer > 0) r.magnetTimer = Math.max(0, r.magnetTimer - dt);
      if (r.foamSlowTimer > 0) r.foamSlowTimer = Math.max(0, r.foamSlowTimer - dt);
      if (r.spinTimer > 0) r.spinTimer = Math.max(0, r.spinTimer - dt);
      if (r.paintTimer > 0) r.paintTimer = Math.max(0, r.paintTimer - dt);
      if (r.bumpCooldown > 0) r.bumpCooldown = Math.max(0, r.bumpCooldown - dt);

      if (r.isBot || r.disconnected || r.finished) {
        this._stepServerAutopilot(r, dt);
      }
    }

    // 2. Authoritative Item Box Pickups & Respawns
    const totalRacers = this.racers.size;
    for (const box of this.itemBoxes) {
      if (!box.active) {
        box.respawnTimer -= dt;
        if (box.respawnTimer <= 0) {
          box.active = true;
          this.broadcast({ type: 'ITEM_BOX_STATE', boxId: box.id, active: true });
        }
        continue;
      }
      for (const r of this.racers.values()) {
        if (r.finished || r.heldPowerup) continue;
        if (Math.abs(r.y - box.y) > 4.5) continue;
        const dx = r.x - box.x;
        const dz = r.z - box.z;
        if (dx * dx + dz * dz < 2.65 * 2.65) {
          box.active = false;
          box.respawnTimer = 4.2;
          const rolled = this._rollPowerupForRank(r.rank, totalRacers);
          r.heldPowerup = rolled;
          this.broadcast({ type: 'ITEM_BOX_STATE', boxId: box.id, active: false, pickerId: r.id });
          if (!r.isBot) {
            this.sendToPlayer(r.id, { type: 'ITEM_GRANTED', powerupId: rolled });
          }
          break;
        }
      }
    }

    // 3. Authoritative Banana Trap Collisions
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      h.armDelay = Math.max(0, h.armDelay - dt);
      if (h.life <= 0) {
        this.hazards.splice(i, 1);
        this.broadcast({ type: 'ENTITY_REMOVE', id: h.id });
        continue;
      }
      for (const r of this.racers.values()) {
        if (r.finished) continue;
        if (r.id === h.ownerId && h.armDelay > 0) continue;
        if (Math.abs(r.y - h.y) > 3.5) continue;
        const dx = r.x - h.x;
        const dz = r.z - h.z;
        if (dx * dx + dz * dz < 2.2 * 2.2) {
          this.hazards.splice(i, 1);
          this.broadcast({ type: 'ENTITY_REMOVE', id: h.id });
          if (r.shieldTimer > 0) {
            r.shieldTimer = 0;
            this.broadcast({ type: 'ITEM_HIT', kind: 'banana', targetId: r.id, ownerId: h.ownerId, shielded: true });
          } else {
            r.spinTimer = 1.35;
            const owner = this.racers.get(h.ownerId);
            if (owner && owner.id !== r.id) owner.battleHits += 1;
            this.broadcast({ type: 'ITEM_HIT', kind: 'banana', targetId: r.id, ownerId: h.ownerId, shielded: false });
          }
          break;
        }
      }
    }

    // 4. Authoritative Homing Foam Launcher Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        this.broadcast({ type: 'ENTITY_REMOVE', id: p.id });
        continue;
      }
      if (p.targetId) {
        const tgt = this.racers.get(p.targetId);
        if (tgt && !tgt.finished) {
          const toX = tgt.x - p.x;
          const toZ = tgt.z - p.z;
          const len = Math.hypot(toX, toZ) || 1;
          p.dx += ((toX / len) - p.dx) * Math.min(1, dt * 4.5);
          p.dz += ((toZ / len) - p.dz) * Math.min(1, dt * 4.5);
          const nLen = Math.hypot(p.dx, p.dz) || 1;
          p.dx /= nLen;
          p.dz /= nLen;
        }
      }
      p.x += p.dx * p.speed * dt;
      p.z += p.dz * p.speed * dt;
      const q = this.registry.queryProgress(this.track.id, p.x, p.y, p.z, -1);
      if (q.sample) p.y = q.sample.y + 1.0;

      let hit = false;
      for (const r of this.racers.values()) {
        if (r.id === p.ownerId || r.finished) continue;
        if (Math.abs(r.y - p.y) > 4.2) continue;
        const dx = r.x - p.x;
        const dz = r.z - p.z;
        if (dx * dx + dz * dz < 2.6 * 2.6) {
          hit = true;
          this.projectiles.splice(i, 1);
          this.broadcast({ type: 'ENTITY_REMOVE', id: p.id });
          if (r.shieldTimer > 0) {
            r.shieldTimer = 0;
            this.broadcast({ type: 'ITEM_HIT', kind: 'foam', targetId: r.id, ownerId: p.ownerId, shielded: true });
          } else {
            r.foamSlowTimer = 2.6;
            const owner = this.racers.get(p.ownerId);
            if (owner) owner.battleHits += 1;
            this.broadcast({ type: 'ITEM_HIT', kind: 'foam', targetId: r.id, ownerId: p.ownerId, shielded: false });
          }
          break;
        }
      }
      if (hit) continue;
    }

    // 5. Server-Authoritative Kart-to-Kart Bump Detection (up to 6 karts!)
    const racerArr = Array.from(this.racers.values());
    for (let i = 0; i < racerArr.length; i++) {
      for (let j = i + 1; j < racerArr.length; j++) {
        const a = racerArr[i];
        const b = racerArr[j];
        if (a.bumpCooldown > 0 && b.bumpCooldown > 0) continue;
        if (Math.abs(a.y - b.y) > 2.6) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distSq = dx * dx + dz * dz;
        const minDist = 2.55;
        if (distSq > 0.001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          a.bumpCooldown = 0.35;
          b.bumpCooldown = 0.35;
          this.broadcast({
            type: 'KART_BUMP',
            aId: a.id,
            bId: b.id,
            nx: Number(nx.toFixed(3)),
            nz: Number(nz.toFixed(3)),
            push: Number(((minDist - dist) * 0.65).toFixed(2))
          });
        }
      }
    }

    // 6. Update Official Standings (1..6)
    this._updateStandings();

    // 7. Broadcast Compact 20 Hz World Snapshot
    this.broadcast(this._buildSnapshotPacket());

    // 8. Check Race Completion (all finished OR post-1st grace timer expired!)
    const allHumanFinished = racerArr.filter((r) => !r.isBot && !r.disconnected).every((r) => r.finished);
    const allFinished = racerArr.every((r) => r.finished);
    const graceExpired = this.firstFinishTime !== null && (this.raceTime - this.firstFinishTime) >= POST_FINISH_GRACE_SEC;

    if (allFinished || (allHumanFinished && this.firstFinishTime !== null && (this.raceTime - this.firstFinishTime) >= 3.0) || graceExpired) {
      this._finalizeRace();
    }
  }

  _getRaceScore(r) {
    if (r.finished) return this.totalLaps + 100 - (r.finishTime || 999) * 0.001;
    const prog = r.lapStarted ? r.progress : (r.progress > 0.5 ? r.progress - 1 : r.progress);
    return (r.lap - 1) + prog;
  }

  _updateStandings() {
    const sorted = Array.from(this.racers.values()).sort((a, b) => this._getRaceScore(b) - this._getRaceScore(a));
    sorted.forEach((r, idx) => { r.rank = idx + 1; });
    return sorted;
  }

  _buildSnapshotPacket() {
    const rList = [];
    for (const r of this.racers.values()) {
      rList.push({
        id: r.id,
        x: Number(r.x.toFixed(2)),
        y: Number(r.y.toFixed(2)),
        z: Number(r.z.toFixed(2)),
        yaw: Number(r.yaw.toFixed(3)),
        spd: Number(r.speed.toFixed(1)),
        p: Number(r.pitch.toFixed(2)),
        b: Number(r.bank.toFixed(2)),
        st: Number(r.steer.toFixed(2)),
        dr: Number(r.drift.toFixed(2)),
        air: r.air ? 1 : 0,
        lap: r.lap,
        rk: r.rank,
        fin: r.finished ? 1 : 0,
        bst: r.boostTimer > 0 ? 1 : 0,
        shd: r.shieldTimer > 0 ? 1 : 0,
        mag: r.magnetTimer > 0 ? 1 : 0,
        fm: r.foamSlowTimer > 0 ? 1 : 0,
        spn: r.spinTimer > 0 ? 1 : 0,
        dc: r.disconnected ? 1 : 0
      });
    }
    const projs = this.projectiles.map((p) => ({
      id: p.id,
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      z: Number(p.z.toFixed(2))
    }));
    return {
      type: 'SNAPSHOT',
      t: Number(this.raceTime.toFixed(2)),
      cd: Number(Math.max(0, this.countdownSec).toFixed(2)),
      ph: this.phase,
      r: rList,
      pr: projs
    };
  }

  _finalizeRace() {
    this.phase = 'FINISHED';
    this.stop();
    const sorted = this._updateStandings();
    const coinTable = [150, 115, 90, 70, 55, 45];
    const xpTable = [80, 65, 52, 42, 34, 28];

    const standings = sorted.map((r, idx) => ({
      rank: idx + 1,
      id: r.id,
      name: r.name,
      kartId: r.kartId,
      isBot: r.isBot,
      finished: r.finished,
      finishTime: r.finishTime ? Number(r.finishTime.toFixed(2)) : null,
      bestLapTime: r.bestLapTime ? Number(r.bestLapTime.toFixed(2)) : null,
      battleHits: r.battleHits,
      rewardCoins: coinTable[idx] || 40,
      rewardXp: xpTable[idx] || 25
    }));

    this.broadcast({
      type: 'RACE_RESULTS',
      standings
    });

    if (typeof this.onRaceComplete === 'function') {
      this.onRaceComplete(standings);
    }
  }
}

module.exports = { RaceAuthority };
