// Frontier Kart Racing - Fair Competitive AI + 5 Distinct Rival Archetypes (Blaze, Drift, Trick, Titan, Phantom)
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});
  const THREE = window.THREE;
  if (!THREE) return;

  const AI_PERSONALITIES = [
    {
      label: 'Rival Cepat',
      baseSpeedFactor: 1.02,
      preferredLane: -2.4,
      lookAheadBase: 10,
      driftAggression: 0.78,
      laneWaveAmp: 1.5,
      laneWaveSpeed: 0.34
    },
    {
      label: 'Pembalap Taktis',
      baseSpeedFactor: 0.99,
      preferredLane: 2.2,
      lookAheadBase: 11,
      driftAggression: 0.65,
      laneWaveAmp: 1.3,
      laneWaveSpeed: 0.28
    },
    {
      label: 'Drifter Agresif',
      baseSpeedFactor: 0.96,
      preferredLane: 0.2,
      lookAheadBase: 9,
      driftAggression: 0.90,
      laneWaveAmp: 1.8,
      laneWaveSpeed: 0.40
    }
  ];

  const BOSS_PERSONALITY = {
    label: 'Region Boss',
    baseSpeedFactor: 1.025,
    preferredLane: 0.0,
    lookAheadBase: 10,
    driftAggression: 0.90,
    laneWaveAmp: 1.1,
    laneWaveSpeed: 0.30
  };

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  class AIRacerController {
    constructor(vehicle, slotIndex, difficultyPreset, options = {}) {
      this.vehicle = vehicle;
      this.isBoss = Boolean(options.isBoss || vehicle.isBoss);
      this.rival = options.rival || null;
      this.rivalProfile = this.rival?.aiProfile || null;

      this.personality = this.rivalProfile
        ? {
          label: this.rival.name,
          baseSpeedFactor: this.rivalProfile.baseSpeedFactor ?? 1.02,
          preferredLane: this.rivalProfile.preferredLane ?? 0.0,
          lookAheadBase: 10,
          driftAggression: this.rivalProfile.driftAggression ?? 0.85,
          laneWaveAmp: 0.9 + (this.rivalProfile.unpredictability ?? 0.2) * 1.8,
          laneWaveSpeed: 0.28 + (this.rivalProfile.unpredictability ?? 0.2) * 0.32
        }
        : (this.isBoss ? BOSS_PERSONALITY : AI_PERSONALITIES[slotIndex % AI_PERSONALITIES.length]);

      this.difficulty = difficultyPreset;
      this.laneOffset = this.personality.preferredLane;
      this.avoidOffset = 0;
      this.itemSteerOffset = 0;
      this.dynamicPhantomLane = 0;
      this.phantomSwitchTimer = 2.6;
      this.time = slotIndex * 2.3;
      this.itemDecisionTimer = 1.0 + slotIndex * 0.4;
      this.stuckTimer = 0;
      this.recoveryTimer = 0;
      this.targetPos = new THREE.Vector3();
    }

    reset(difficultyPreset) {
      this.difficulty = difficultyPreset;
      this.laneOffset = this.personality.preferredLane;
      this.avoidOffset = 0;
      this.itemSteerOffset = 0;
      this.dynamicPhantomLane = 0;
      this.itemDecisionTimer = 1.0;
      this.stuckTimer = 0;
      this.recoveryTimer = 0;
    }

    computeInput(dt, track, allVehicles, playerVehicle, totalLaps, powerupSystem = null) {
      this.time += dt;
      const N = track.samples.length;
      const currIdx = Math.max(0, this.vehicle.trackIndex);
      const currSample = track.samples[currIdx];
      const rp = this.rivalProfile;
      const archetype = this.rival?.archetype || null;

      // 0. Anti-stuck recovery (fair physics steering back to road centerline)
      if (!this.vehicle.finished && this.vehicle.spinTimer <= 0 && Math.abs(this.vehicle.speed) < 4.5) {
        this.stuckTimer += dt;
        if (this.stuckTimer > 1.15) {
          this.recoveryTimer = 0.75;
          this.stuckTimer = 0;
        }
      } else {
        this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);
      }

      if (this.recoveryTimer > 0) {
        this.recoveryTimer -= dt;
        const recoverSample = track.samples[(currIdx + 5) % N];
        const toX = recoverSample.pos.x - this.vehicle.position.x;
        const toZ = recoverSample.pos.z - this.vehicle.position.z;
        const desiredYaw = Math.atan2(-toX, -toZ);
        const angleDiff = wrapAngle(desiredYaw - this.vehicle.yaw);
        return {
          throttle: 1.0,
          brake: 0.0,
          steer: THREE.MathUtils.clamp(-angleDiff * 2.8, -1, 1),
          drift: false,
          usePowerup: false,
          speedMultiplier: 1.0
        };
      }

      const sensorRange = rp?.sensorRange ?? 45;
      const sensorRangeSq = sensorRange * sensorRange;
      const isCompetitive = (this.difficulty.speedScale || 0.9) >= 0.95 || this.isBoss || Boolean(rp);

      // Phantom archetype: shifts strategic racing line unpredictably every few seconds
      if (archetype === 'phantom') {
        this.phantomSwitchTimer -= dt;
        if (this.phantomSwitchTimer <= 0) {
          this.phantomSwitchTimer = 2.4 + Math.random() * 2.2;
          const choices = [-3.6, 0.0, 3.6];
          this.dynamicPhantomLane = choices[Math.floor(Math.random() * choices.length)];
        }
      }

      // 1. Local visual perception of nearby karts ONLY (no global omniscience!)
      let targetAvoid = 0;
      let chaserCloseBehind = false;
      let targetAheadInSight = false;
      const myFwd = this.vehicle.getForwardVector();

      for (const other of allVehicles) {
        if (other === this.vehicle || other.finished) continue;
        const dx = other.position.x - this.vehicle.position.x;
        const dz = other.position.z - this.vehicle.position.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > sensorRangeSq || distSq < 0.1) continue;

        const dist = Math.sqrt(distSq);
        const fwdDot = (dx * myFwd.x + dz * myFwd.z) / dist;

        if (fwdDot > 0.45) {
          if (dist < sensorRange) targetAheadInSight = true;
          if (dist < 13) {
            // Overtake around kart ahead (Blaze picks decisive wide overtake!)
            const lateralDiff = this.vehicle.signedLateral - other.signedLateral;
            const passWidth = archetype === 'aggressive' ? 4.3 : 3.8;
            targetAvoid = lateralDiff >= 0 ? passWidth : -passWidth;
          }
        } else if (fwdDot < -0.55 && dist < 24) {
          chaserCloseBehind = true;
          // Titan archetype: holds defensive mirror line smoothly (never ramming unfairly)
          if (archetype === 'tank' && dist < 15 && targetAvoid === 0) {
            const blockTarget = THREE.MathUtils.clamp(other.signedLateral - this.vehicle.signedLateral, -2.2, 2.2);
            targetAvoid = blockTarget * 0.65;
          }
        }
      }

      // 2. Hazard dodging + Archetype-specific Boost Pad / Item Box prioritization
      let tacticalOffset = 0;
      if (!this.vehicle.finished) {
        const hazardPos = powerupSystem ? powerupSystem.getHazardAhead(this.vehicle, 22) : null;
        if (hazardPos) {
          const relX = hazardPos.x - currSample.pos.x;
          const relZ = hazardPos.z - currSample.pos.z;
          const hazLat = relX * currSample.right.x + relZ * currSample.right.z;
          targetAvoid = (this.vehicle.signedLateral >= hazLat) ? 4.5 : -4.5;
        } else {
          const wantItemsFirst = (rp?.itemHuntWeight ?? 0.7) > (rp?.boostHuntWeight ?? 0.7) && !this.vehicle.heldPowerup;
          const boxPos = (powerupSystem && !this.vehicle.heldPowerup)
            ? powerupSystem.getNearestActiveItemBox(this.vehicle, archetype === 'trickster' ? 38 : 30)
            : null;
          const boostPos = (isCompetitive || (rp?.boostHuntWeight ?? 0) > 0.6)
            ? track.getNearestBoostPadAhead(this.vehicle, archetype === 'aggressive' ? 40 : 34)
            : null;

          const chosenTarget = wantItemsFirst ? (boxPos || boostPos) : (boostPos || boxPos);
          if (chosenTarget) {
            const relX = chosenTarget.x - currSample.pos.x;
            const relZ = chosenTarget.z - currSample.pos.z;
            const tgtLat = relX * currSample.right.x + relZ * currSample.right.z;
            tacticalOffset = tgtLat - this.personality.preferredLane;
          }
        }
      }

      this.avoidOffset = THREE.MathUtils.lerp(this.avoidOffset, targetAvoid, Math.min(1, dt * 4.5));
      this.itemSteerOffset = THREE.MathUtils.lerp(this.itemSteerOffset, tacticalOffset, Math.min(1, dt * 3.5));

      const organicWave = Math.sin(this.time * this.personality.laneWaveSpeed) * this.personality.laneWaveAmp;
      const maxSafeLane = (track.config.roadWidth * 0.5) - 2.3;
      const baseLane = archetype === 'phantom'
        ? THREE.MathUtils.lerp(this.personality.preferredLane, this.dynamicPhantomLane, 0.75)
        : this.personality.preferredLane;

      const desiredLane = THREE.MathUtils.clamp(
        baseLane + organicWave + this.avoidOffset + this.itemSteerOffset * 0.82,
        -maxSafeLane,
        maxSafeLane
      );

      // 3. Look ahead along 3D spline & cut apex cleanly (adapts automatically to high-sample 3D tracks & jumps!)
      const speedRatio = Math.max(0.25, Math.min(1.25, this.vehicle.speed / 56));
      const metersPerSample = (track.totalLength || 900) / Math.max(1, N);
      const targetLookMeters = (this.personality.lookAheadBase * 3.1) * (0.72 + speedRatio * 0.48);
      const lookSamples = Math.max(4, Math.round(targetLookMeters / Math.max(1.5, metersPerSample)));
      const targetSample = track.samples[(currIdx + lookSamples) % N];
      const farSample = track.samples[(currIdx + lookSamples + Math.max(5, Math.round(lookSamples * 0.65))) % N];

      const upcomingCurve = targetSample.curvature + farSample.curvature * 0.78;
      const apexStrength = rp?.apexStrength ?? (isCompetitive ? 20 : 16);
      const apexBias = THREE.MathUtils.clamp(upcomingCurve * apexStrength, -3.6, 3.6);
      let finalLane = THREE.MathUtils.clamp(desiredLane + apexBias, -maxSafeLane, maxSafeLane);

      // Center racing line cleanly on Sky Bridges & Jump Ramps so AI always nails big jumps!
      const prog = currSample.fraction;
      const onBridge = Boolean(track.config.bridgeRange && prog >= track.config.bridgeRange[0] - 0.02 && prog <= track.config.bridgeRange[1] + 0.02);
      const inJumpApproach = Boolean((track.config.jumpZones || []).some((jz) => prog >= jz.rampStart - 0.03 && prog <= jz.landFrac + 0.02));
      if (inJumpApproach || this.vehicle.isAirborne) {
        finalLane *= 0.22;
      } else if (onBridge) {
        finalLane *= 0.55;
      }

      this.targetPos.copy(targetSample.pos).addScaledVector(targetSample.right, finalLane);

      // 4. Steering angle toward look-ahead target
      const toX = this.targetPos.x - this.vehicle.position.x;
      const toZ = this.targetPos.z - this.vehicle.position.z;
      const desiredYaw = Math.atan2(-toX, -toZ);
      const angleDiff = wrapAngle(desiredYaw - this.vehicle.yaw);

      const steerGain = (this.isBoss ? 2.35 : 2.18) * this.difficulty.reaction;
      const steer = THREE.MathUtils.clamp(-angleDiff * steerGain, -1, 1);

      // 5. Cornering speed control, controlled apex drifting & Jump full-throttle launch
      const absAngle = Math.abs(angleDiff);
      const sharpness = Math.abs(upcomingCurve);
      const isSlippery = (track.config.surfaceGrip ?? 1.0) < 0.85;
      const cornerSlow = rp?.cornerSlowdown ?? (this.difficulty.cornerSlowdown + 0.12);

      let throttle = 1.0;
      let brake = 0.0;
      let drift = false;

      if (!inJumpApproach && !this.vehicle.isAirborne) {
        // Drift archetype initiates smooth mini-turbo drifts earlier on bends!
        const driftAngleThreshold = archetype === 'drifter' ? 0.15 : 0.21;
        const driftCurveThreshold = archetype === 'drifter' ? 0.09 : 0.12;

        if (sharpness > driftCurveThreshold || absAngle > 0.34) {
          if (this.vehicle.speed > 24 && absAngle > driftAngleThreshold && this.personality.driftAggression > 0.5) {
            drift = true;
          }
          if (absAngle > 0.65 && this.vehicle.speed > 35) {
            throttle = isSlippery ? 0.54 : (archetype === 'aggressive' ? 0.72 : 0.64);
            brake = isSlippery ? 0.26 : (archetype === 'aggressive' ? 0.14 : 0.20);
          } else {
            throttle = Math.min(1.0, cornerSlow * (isSlippery ? 0.94 : 1.0));
          }
        }
      }

      // 6. Fair Tactical Power-Up Usage (based ONLY on local sight & incoming projectile alerts!)
      let usePowerup = false;
      if (this.vehicle.heldPowerup && !this.vehicle.finished) {
        const item = this.vehicle.heldPowerup;

        // Reactive Bubble Shield defense against visible incoming Foam ball
        if (item === 'shield' && this.vehicle.shieldTimer <= 0 && powerupSystem?.hasIncomingProjectileThreat(this.vehicle, 30)) {
          usePowerup = true;
        } else {
          this.itemDecisionTimer -= dt;
          if (this.itemDecisionTimer <= 0) {
            const useChance = rp?.itemUseChance ?? this.difficulty.itemUseChance ?? 0.85;

            if (item === 'turbo' && sharpness < (archetype === 'aggressive' ? 0.16 : 0.12)) {
              usePowerup = true;
            } else if (item === 'shield' && this.vehicle.shieldTimer <= 0 && (archetype !== 'trickster' || chaserCloseBehind)) {
              usePowerup = true;
            } else if (item === 'magnet') {
              usePowerup = true;
            } else if (item === 'paint' && (targetAheadInSight || archetype === 'trickster')) {
              usePowerup = true;
            } else if (item === 'foam' && targetAheadInSight) {
              usePowerup = true;
            } else if (item === 'banana') {
              const br = track.config.bridgeRange;
              const onBridge = Boolean(br && this.vehicle.trackProgress >= br[0] && this.vehicle.trackProgress <= br[1]);
              if (chaserCloseBehind || onBridge || (archetype === 'trickster' && sharpness > 0.13)) {
                usePowerup = true;
              }
            }

            if (usePowerup && Math.random() > useChance) {
              usePowerup = false;
            }
            this.itemDecisionTimer = usePowerup ? 1.9 : (archetype === 'trickster' ? 0.55 : 0.75);
          }
        }
      } else {
        this.itemDecisionTimer = archetype === 'trickster' ? 0.65 : (0.9 + Math.random() * 0.9);
      }

      // 7. Strictly Fair Speed Scaling (NO impossible speed hacks, NO global player cheating!)
      // Standard AI keeps mild gentle rubber-banding; Boss/Rival uses tiny ±3.5% fairness bound only
      let rubberBand = 0;
      if (playerVehicle && !playerVehicle.finished && !this.vehicle.finished) {
        const maxRb = rp ? 0.032 : (this.difficulty.rubberBandMax || 0.075);
        const playerScore = playerVehicle.getRaceScore(totalLaps);
        const myScore = this.vehicle.getRaceScore(totalLaps);
        const gap = playerScore - myScore;
        rubberBand = THREE.MathUtils.clamp(gap * 0.14, -maxRb * 0.75, maxRb);
      }

      const postFinishScale = this.vehicle.finished ? 0.65 : 1.0;
      const rawScale = (this.difficulty.speedScale * this.personality.baseSpeedFactor + rubberBand) * postFinishScale;
      // Strict hard ceiling: AI NEVER exceeds 1.035x fair kart physics speed!
      const speedMultiplier = THREE.MathUtils.clamp(rawScale, 0.55, 1.035);

      return {
        throttle,
        brake,
        steer,
        drift,
        usePowerup,
        speedMultiplier
      };
    }
  }

  FKR.AIRacerController = AIRacerController;
})();
