// Frontier Kart Racing - Battle Racing System: Item Boxes, Track Coins & 6 Cartoon Power-Ups
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});
  const THREE = window.THREE;
  if (!THREE) return;
  const { POWERUPS, POWERUP_IDS } = FKR;

function createItemBoxTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#ff5a36');
  grad.addColorStop(0.5, '#ffbe0b');
  grad.addColorStop(1, '#00d2ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 18;
  ctx.strokeRect(12, 12, 232, 232);

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.font = '900 168px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 134, 146);

  ctx.fillStyle = '#ffffff';
  ctx.fillText('?', 128, 140);

  return FKR.configureSharpTexture(new THREE.CanvasTexture(canvas), 8);
}

function createBananaMesh() {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshPhongMaterial({ color: 0xfacc15, shininess: 65 });
  const tipMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });

  // 3 splayed cartoon banana peel petals + stem
  const petalGeo = new THREE.ConeGeometry(0.32, 1.05, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, yellowMat);
    petal.position.set(Math.cos(a) * 0.42, 0.22, Math.sin(a) * 0.42);
    petal.rotation.z = Math.cos(a) * 1.15;
    petal.rotation.x = -Math.sin(a) * 1.15;
    g.add(petal);
  }

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.55, 6), tipMat);
  stem.position.y = 0.68;
  g.add(stem);

  return g;
}

function createFoamProjectileMesh() {
  const g = new THREE.Group();
  const main = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 12, 10),
    new THREE.MeshPhongMaterial({ color: 0xe0f7ff, emissive: 0x38bdf8, emissiveIntensity: 0.25, shininess: 95 })
  );
  g.add(main);

  const puffMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const subGeo = new THREE.SphereGeometry(0.34, 8, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const p = new THREE.Mesh(subGeo, puffMat);
    p.position.set(Math.cos(a) * 0.55, 0.2, Math.sin(a) * 0.55);
    g.add(p);
  }
  return g;
}

class BattlePowerupSystem {
  constructor(scene, track, battleMode = false, options = {}) {
    this.scene = scene;
    this.track = track;
    this.battleMode = battleMode;
    this.networkedMode = Boolean(options.networkedMode);
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.itemBoxes = [];
    this.coins = [];
    this.hazards = [];     // Dropped Banana Traps
    this.projectiles = []; // Fired Foam Launcher balls
    this.netEntities = new Map(); // id -> { id, type, mesh, targetPos }
    this.time = 0;

    // Shared geometries/materials for low draw-call overhead on Android
    this.boxTex = createItemBoxTexture();
    this.boxGeo = new THREE.BoxGeometry(1.75, 1.75, 1.75);
    this.boxMat = new THREE.MeshPhongMaterial({
      map: this.boxTex,
      emissive: 0x332200,
      emissiveIntensity: 0.25,
      shininess: 80
    });

    this.coinGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.18, 12);
    this.coinGeo.rotateX(Math.PI / 2);
    this.coinMat = new THREE.MeshPhongMaterial({
      color: 0xffd700,
      emissive: 0x996500,
      emissiveIntensity: 0.3,
      shininess: 110
    });

    this._spawnItemBoxes();
    this._spawnTrackCoins();
  }

  _spawnItemBoxes() {
    const fracs = [...(this.track.config.itemBoxFractions || [0.12, 0.35, 0.60, 0.84])];
    if (this.battleMode) {
      // Extra item boxes in Battle Mode for thrilling arcade action!
      fracs.push(0.20, 0.42, 0.78);
    }

    const halfRoad = this.track.config.roadWidth * 0.5;
    const laneOffsets = this.battleMode
      ? [-halfRoad * 0.55, 0, halfRoad * 0.55]
      : [-halfRoad * 0.44, halfRoad * 0.44];

    for (const frac of fracs) {
      const s = this.track.getSampleAtFraction(frac);
      for (const lat of laneOffsets) {
        const pos = new THREE.Vector3().copy(s.pos).addScaledVector(s.right, lat);
        pos.y += 1.35;

        const mesh = new THREE.Mesh(this.boxGeo, this.boxMat);
        mesh.position.copy(pos);
        this.group.add(mesh);

        this.itemBoxes.push({
          id: this.itemBoxes.length,
          mesh,
          basePos: pos.clone(),
          active: true,
          respawnTimer: 0,
          phase: Math.random() * Math.PI * 2
        });
      }
    }
  }

  _spawnTrackCoins() {
    const arcs = this.track.config.coinArcFractions || [0.20, 0.45, 0.70, 0.88];
    const N = this.track.samples.length;

    arcs.forEach((frac, arcIdx) => {
      const baseIdx = Math.floor(frac * N) % N;
      const laneSide = (arcIdx % 2 === 0 ? -1 : 1) * 3.0;

      for (let k = 0; k < 4; k++) {
        const s = this.track.samples[(baseIdx + k * 2) % N];
        const pos = new THREE.Vector3().copy(s.pos).addScaledVector(s.right, laneSide);
        pos.y += 1.05;

        const mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
        mesh.position.copy(pos);
        this.group.add(mesh);

        this.coins.push({
          mesh,
          basePos: pos.clone(),
          pos: pos.clone(),
          active: true,
          respawnTimer: 0,
          phase: k * 0.6
        });
      }
    });
  }

  _rollPowerupForRank(rank) {
    // Balanced arcade probability weighting while keeping all 6 power-ups reachable
    let weights;
    if (rank === 1) {
      weights = { turbo: 14, shield: 26, paint: 10, foam: 10, banana: 24, magnet: 16 };
    } else if (rank === 4) {
      weights = { turbo: 28, shield: 14, paint: 18, foam: 22, banana: 6, magnet: 12 };
    } else {
      weights = { turbo: 20, shield: 18, paint: 16, foam: 18, banana: 14, magnet: 14 };
    }

    const total = POWERUP_IDS.reduce((sum, id) => sum + weights[id], 0);
    let r = Math.random() * total;
    for (const id of POWERUP_IDS) {
      r -= weights[id];
      if (r <= 0) return id;
    }
    return 'turbo';
  }

  usePowerup(user, allVehicles, callbacks) {
    if (!user.heldPowerup || user.powerupCooldown > 0 || user.finished) return false;

    const id = user.heldPowerup;
    const def = POWERUPS[id];
    if (!def) return false;

    user.heldPowerup = null;
    user.powerupCooldown = def.cooldown;

    if (id === 'turbo') {
      user.triggerBoost(def.duration, () => callbacks.onBoost?.(user));
      callbacks.onNotify?.(user, `${def.icon} ${user.name} memakai Turbo Boost!`);
      return true;
    }

    if (id === 'shield') {
      user.shieldTimer = def.duration;
      callbacks.onShield?.(user);
      callbacks.onNotify?.(user, `${def.icon} ${user.name} mengaktifkan Bubble Shield!`);
      return true;
    }

    if (id === 'magnet') {
      user.magnetTimer = def.duration;
      user.coinsCollected += 2; // Instant magnetic bonus coins
      callbacks.onMagnet?.(user);
      callbacks.onNotify?.(user, `${def.icon} ${user.name} mengaktifkan Magnet Coin!`);
      return true;
    }

    if (id === 'banana') {
      const fwd = user.getForwardVector();
      const dropPos = user.position.clone().addScaledVector(fwd, -3.2);
      const q = this.track.queryPosition(dropPos, user.trackIndex);
      dropPos.y = q.roadY + 0.05;

      const mesh = createBananaMesh();
      mesh.position.copy(dropPos);
      this.group.add(mesh);

      this.hazards.push({
        type: 'banana',
        owner: user,
        mesh,
        pos: dropPos,
        life: 22.0,
        armDelay: 0.85
      });

      callbacks.onDropBanana?.(user);
      if (user.isPlayer) {
        callbacks.onNotify?.(user, `${def.icon} Banana Trap dijatuhkan di belakang!`);
      }
      return true;
    }

    if (id === 'paint') {
      // Splash cartoon paint onto rival racers ahead (or nearest rival if user is 1st)
      const rivals = allVehicles.filter((v) => v !== user && !v.finished);
      const ahead = rivals.filter((v) => v.positionRank < user.positionRank);
      const targets = ahead.length > 0 ? ahead.slice(0, 2) : rivals.slice(0, 1);

      let anyHit = false;
      for (const t of targets) {
        const res = t.applyBattleEffect('paint', def.duration);
        if (res === 'hit') {
          anyHit = true;
          user.battleHits += 1;
          callbacks.onPaintHit?.(t, user);
        } else if (res === 'shielded') {
          callbacks.onShieldBlock?.(t);
        }
      }
      callbacks.onPaintLaunch?.(user);
      if (anyHit) {
        callbacks.onNotify?.(user, `${def.icon} ${user.name} menyemprotkan Paint Splash!`);
      }
      return true;
    }

    if (id === 'foam') {
      const fwd = user.getForwardVector();
      const startPos = user.position.clone().addScaledVector(fwd, 2.8);
      startPos.y += 1.0;

      // Pick nearest rival ahead along the track as homing target
      const target = this._findTargetAhead(user, allVehicles);

      const mesh = createFoamProjectileMesh();
      mesh.position.copy(startPos);
      this.group.add(mesh);

      this.projectiles.push({
        type: 'foam',
        owner: user,
        target,
        mesh,
        pos: startPos,
        dir: fwd.clone(),
        trackIndex: user.trackIndex,
        speed: 96,
        life: 4.2
      });

      callbacks.onFoamLaunch?.(user);
      if (user.isPlayer) {
        callbacks.onNotify?.(user, `⚪ Foam Launcher ditembakkan!`);
      }
      return true;
    }

    return false;
  }

  _findTargetAhead(user, allVehicles) {
    let best = null;
    let bestDist = Infinity;
    for (const v of allVehicles) {
      if (v === user || v.finished) continue;
      // Prefer racers ahead in rank or close in front
      const d = user.position.distanceTo(v.position);
      const rankBonus = v.positionRank < user.positionRank ? 0.55 : 1.35;
      const score = d * rankBonus;
      if (score < bestDist) {
        bestDist = score;
        best = v;
      }
    }
    return best;
  }

  getNearestActiveItemBox(vehicle, maxDist = 28) {
    const fwd = vehicle.getForwardVector();
    let best = null;
    let bestDistSq = maxDist * maxDist;

    for (const box of this.itemBoxes) {
      if (!box.active) continue;
      const dx = box.basePos.x - vehicle.position.x;
      const dz = box.basePos.z - vehicle.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq && dSq > 4) {
        const dot = dx * fwd.x + dz * fwd.z;
        if (dot > 0) {
          bestDistSq = dSq;
          best = box.basePos;
        }
      }
    }
    return best;
  }

  getHazardAhead(vehicle, maxDist = 20) {
    const fwd = vehicle.getForwardVector();
    let best = null;
    let bestDistSq = maxDist * maxDist;

    for (const h of this.hazards) {
      const dx = h.pos.x - vehicle.position.x;
      const dz = h.pos.z - vehicle.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        const dot = dx * fwd.x + dz * fwd.z;
        if (dot > 2) {
          bestDistSq = dSq;
          best = h.pos;
        }
      }
    }
    return best;
  }

  hasIncomingProjectileThreat(vehicle, maxDist = 30) {
    const maxSq = maxDist * maxDist;
    for (const pr of this.projectiles) {
      if (pr.owner === vehicle) continue;
      if (pr.target === vehicle && pr.pos.distanceToSquared(vehicle.position) < maxSq) {
        return true;
      }
    }
    return false;
  }

  _disposeTempMesh(mesh) {
    if (!mesh) return;
    this.group.remove(mesh);
    mesh.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m?.dispose();
      }
    });
  }

  update(dt, vehicles, callbacks) {
    this.time += dt;

    // 1. Update & check Item Boxes
    for (const box of this.itemBoxes) {
      if (!box.active) {
        if (!this.networkedMode) {
          box.respawnTimer -= dt;
          if (box.respawnTimer <= 0) {
            box.active = true;
            box.mesh.visible = true;
          }
        }
        continue;
      }

      box.mesh.rotation.y += dt * 1.9;
      box.mesh.rotation.x = Math.sin(this.time * 2.4 + box.phase) * 0.25;
      box.mesh.position.y = box.basePos.y + Math.sin(this.time * 3.2 + box.phase) * 0.26;

      if (this.networkedMode) continue;

      for (const v of vehicles) {
        if (v.finished) continue;
        const dx = v.position.x - box.basePos.x;
        const dz = v.position.z - box.basePos.z;
        if (dx * dx + dz * dz < 7.5) {
          box.active = false;
          box.mesh.visible = false;
          box.respawnTimer = this.battleMode ? 3.5 : 5.5;

          if (!v.heldPowerup) {
            const rolled = this._rollPowerupForRank(v.positionRank);
            v.heldPowerup = rolled;
            callbacks.onItemPickup?.(v, POWERUPS[rolled], box.basePos);
          } else {
            callbacks.onItemPickup?.(v, null, box.basePos);
          }
          break;
        }
      }
    }

    // 2. Update & check Track Coins (with Magnet Coin attraction!)
    for (const coin of this.coins) {
      if (!coin.active) {
        coin.respawnTimer -= dt;
        if (coin.respawnTimer <= 0) {
          coin.active = true;
          coin.pos.copy(coin.basePos);
          coin.mesh.position.copy(coin.pos);
          coin.mesh.visible = true;
        }
        continue;
      }

      coin.mesh.rotation.y += dt * 3.4;

      // Check Magnet Coin pull
      let pulledBy = null;
      for (const v of vehicles) {
        if (v.finished || v.magnetTimer <= 0) continue;
        const dSq = coin.pos.distanceToSquared(v.position);
        if (dSq < 360) { // 19m magnet radius
          pulledBy = v;
          break;
        }
      }

      if (pulledBy) {
        const targetPos = pulledBy.position.clone().add(new THREE.Vector3(0, 1.0, 0));
        coin.pos.lerp(targetPos, Math.min(1, dt * 12));
        coin.mesh.position.copy(coin.pos);
      } else {
        coin.mesh.position.y = coin.basePos.y + Math.sin(this.time * 4.0 + coin.phase) * 0.2;
      }

      // Check pickup
      for (const v of vehicles) {
        if (v.finished) continue;
        const dx = v.position.x - coin.pos.x;
        const dz = v.position.z - coin.pos.z;
        if (dx * dx + dz * dz < 6.4) {
          coin.active = false;
          coin.mesh.visible = false;
          coin.respawnTimer = 16.0;
          v.coinsCollected += 1;
          callbacks.onCoinPickup?.(v, coin.pos);
          break;
        }
      }
    }

    // 3. Update Banana Trap Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.armDelay > 0) h.armDelay -= dt;
      h.mesh.rotation.y += dt * 1.4;

      let remove = h.life <= 0;
      if (!remove) {
        for (const v of vehicles) {
          if (v.finished) continue;
          if (v === h.owner && h.armDelay > 0) continue;
          const dx = v.position.x - h.pos.x;
          const dz = v.position.z - h.pos.z;
          if (dx * dx + dz * dz < 5.3) {
            const res = v.applyBattleEffect('banana', POWERUPS.banana.duration);
            if (res === 'hit') {
              if (h.owner && h.owner !== v) h.owner.battleHits += 1;
              callbacks.onBananaHit?.(v, h.owner);
            } else if (res === 'shielded') {
              callbacks.onShieldBlock?.(v);
            }
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this._disposeTempMesh(h.mesh);
        this.hazards.splice(i, 1);
      }
    }

    // 4. Update Foam Launcher Projectiles (spline-guided homing!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;

      let remove = pr.life <= 0;
      if (!remove) {
        // Steer gently along track spline & home toward target when close
        const q = this.track.queryPosition(pr.pos, pr.trackIndex);
        pr.trackIndex = q.index;

        let desiredDir = q.tangent.clone();
        if (pr.target && !pr.target.finished) {
          const dist = pr.pos.distanceTo(pr.target.position);
          if (dist < 42) {
            desiredDir.subVectors(pr.target.position, pr.pos).setY(0).normalize();
          } else {
            // Pull subtly toward road center so projectile follows curves cleanly
            const toCenter = new THREE.Vector3().subVectors(q.center, pr.pos).setY(0);
            desiredDir.addScaledVector(toCenter, 0.08).normalize();
          }
        }

        pr.dir.lerp(desiredDir, Math.min(1, dt * 8.5)).normalize();
        pr.pos.addScaledVector(pr.dir, pr.speed * dt);
        pr.pos.y = q.roadY + 1.05 + Math.sin(this.time * 16) * 0.14;

        pr.mesh.position.copy(pr.pos);
        pr.mesh.rotation.x += dt * 10;
        pr.mesh.rotation.y += dt * 6;

        // Hit detection against any rival vehicle
        for (const v of vehicles) {
          if (v === pr.owner || v.finished) continue;
          const dx = v.position.x - pr.pos.x;
          const dz = v.position.z - pr.pos.z;
          if (dx * dx + dz * dz < 7.2) {
            const res = v.applyBattleEffect('foam', POWERUPS.foam.duration);
            if (res === 'hit') {
              pr.owner.battleHits += 1;
              callbacks.onFoamHit?.(v, pr.owner);
            } else if (res === 'shielded') {
              callbacks.onShieldBlock?.(v);
            }
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this._disposeTempMesh(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 5. Animate Server-Authoritative Networked Entities (Multiplayer)
    if (this.networkedMode && this.netEntities.size > 0) {
      for (const ent of this.netEntities.values()) {
        if (ent.type === 'banana') {
          ent.mesh.rotation.y += dt * 1.6;
        } else if (ent.type === 'foam') {
          if (ent.targetPos) {
            ent.mesh.position.lerp(ent.targetPos, Math.min(1, dt * 16));
          }
          ent.mesh.rotation.x += dt * 10;
          ent.mesh.rotation.y += dt * 6;
        }
      }
    }
  }

  setItemBoxActive(boxId, active) {
    const box = this.itemBoxes[boxId];
    if (!box) return;
    box.active = Boolean(active);
    box.mesh.visible = box.active;
  }

  syncItemBoxes(list) {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      this.setItemBoxActive(item.id, item.active);
    }
  }

  spawnNetEntity(ent) {
    if (!ent || this.netEntities.has(ent.id)) return;
    const mesh = ent.type === 'banana' ? createBananaMesh() : createFoamProjectileMesh();
    mesh.position.set(ent.x || 0, ent.y || 1, ent.z || 0);
    this.group.add(mesh);
    this.netEntities.set(ent.id, {
      id: ent.id,
      type: ent.type,
      mesh,
      targetPos: new THREE.Vector3(ent.x || 0, ent.y || 1, ent.z || 0)
    });
  }

  updateNetProjectiles(projList) {
    if (!Array.isArray(projList)) return;
    for (const p of projList) {
      let ent = this.netEntities.get(p.id);
      if (!ent) {
        this.spawnNetEntity({ id: p.id, type: 'foam', x: p.x, y: p.y, z: p.z });
        ent = this.netEntities.get(p.id);
      }
      if (ent && ent.targetPos) {
        ent.targetPos.set(p.x, p.y, p.z);
      }
    }
  }

  removeNetEntity(id) {
    const ent = this.netEntities.get(id);
    if (!ent) return;
    this._disposeTempMesh(ent.mesh);
    this.netEntities.delete(id);
  }

  dispose() {
    this.scene.remove(this.group);
    this.boxTex?.dispose();
    this.boxGeo?.dispose();
    this.boxMat?.dispose();
    this.coinGeo?.dispose();
    this.coinMat?.dispose();
    this.group.traverse((obj) => {
      if (obj.isMesh && obj.geometry !== this.boxGeo && obj.geometry !== this.coinGeo) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m?.dispose();
      }
    });
  }
}

  FKR.BattlePowerupSystem = BattlePowerupSystem;
})();
