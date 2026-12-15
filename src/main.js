// Frontier Kart Racing - Main Game Engine: Multi-Biome 3D Tracks, 8 Karts, Battle Power-Ups, AI Battle & Coins
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});
  const THREE = window.THREE;
  const {
    KARTS,
    PAINT_SWATCHES,
    KART_SKINS,
    QUALITY_PRESETS,
    AI_DIFFICULTY_PRESETS,
    RACE_REWARDS,
    KART_UPGRADE_COSTS,
    loadSettings,
    saveSettings,
    loadProgress,
    saveProgress,
    resetAllProgress,
    getKartById,
    getTrackById,
    getKartUpgrades,
    addXpToProgress,
    ensureProgressionState,
    recordProgressionMetrics,
    claimDailyMission,
    claimAchievement,
    checkKartUnlockRequirement,
    getRivalById,
    getRivalForCup,
    recordRivalBossResult,
    CHAMPIONSHIP_CUPS,
    getCupById,
    isCupUnlocked,
    createChampionshipRun,
    recordChampionshipRaceResult,
    finalizeChampionship,
    RaceTrack,
    KartVehicle,
    buildKartMesh,
    animateShowcaseKart,
    AIRacerController,
    BattlePowerupSystem,
    ControlsManager,
    SoundEngine,
    UIManager
  } = FKR;

const STATE = {
  MENU: 'MENU',
  CAREER: 'CAREER',
  MISSIONS: 'MISSIONS',
  GARAGE: 'GARAGE',
  TRACKS: 'TRACKS',
  SETTINGS: 'SETTINGS',
  ABOUT: 'ABOUT',
  MP_HUB: 'MP_HUB',
  MP_LOBBY: 'MP_LOBBY',
  COUNTDOWN: 'COUNTDOWN',
  RACING: 'RACING',
  PAUSED: 'PAUSED',
  FINISHED: 'FINISHED'
};

class ParticlePool {
  constructor(scene, maxCount = 260) {
    this.scene = scene;
    this.maxCount = maxCount;
    this.activeLimit = maxCount;
    this.pool = [];
    this.cursor = 0;
    this.enabled = true;

    const geo = new THREE.SphereGeometry(0.28, 6, 5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    this.instanced = new THREE.InstancedMesh(geo, mat, maxCount);
    this.instanced.frustumCulled = false;
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    for (let i = 0; i < maxCount; i++) {
      this._dummy.position.set(0, -9999, 0);
      this._dummy.scale.setScalar(0.0001);
      this._dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this._dummy.matrix);
      this.instanced.setColorAt(i, this._color.setHex(0xffffff));
      this.pool.push({
        pos: new THREE.Vector3(0, -9999, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        baseScale: 1.0,
        gravity: -1.8
      });
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    scene.add(this.instanced);
  }

  setCapacity(cap) {
    this.activeLimit = Math.max(0, Math.min(this.maxCount, cap));
    this.enabled = this.activeLimit > 0;
    this.instanced.visible = this.enabled;
    if (!this.enabled) this.clear();
  }

  emit(pos, vel, colorHex, maxLife = 0.45, scale = 1.0, gravity = -1.6) {
    if (!this.enabled || this.activeLimit <= 0) return;
    const idx = this.cursor % this.activeLimit;
    this.cursor = (idx + 1) % this.activeLimit;
    const p = this.pool[idx];

    p.pos.copy(pos);
    p.vel.copy(vel);
    p.life = maxLife;
    p.maxLife = maxLife;
    p.baseScale = scale;
    p.gravity = gravity;

    this._color.setHex(colorHex);
    this.instanced.setColorAt(idx, this._color);
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  burst(pos, colorHex, count = 8, scale = 0.95) {
    if (!this.enabled || this.activeLimit <= 0) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.45;
      const spd = 4.2 + Math.random() * 4.5;
      const vel = new THREE.Vector3(Math.cos(a) * spd, 2.8 + Math.random() * 3.6, Math.sin(a) * spd);
      this.emit(pos, vel, colorHex, 0.38 + Math.random() * 0.16, scale * (0.75 + Math.random() * 0.5), -9.0);
    }
  }

  clear() {
    let dirty = false;
    for (let i = 0; i < this.maxCount; i++) {
      const p = this.pool[i];
      if (p.life > 0) {
        p.life = 0;
        this._dummy.position.set(0, -9999, 0);
        this._dummy.scale.setScalar(0.0001);
        this._dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this._dummy.matrix);
        dirty = true;
      }
    }
    if (dirty) this.instanced.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    if (!this.enabled) return;
    let dirty = false;
    const d = this._dummy;
    for (let i = 0; i < this.maxCount; i++) {
      const p = this.pool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      dirty = true;
      if (p.life <= 0) {
        d.position.set(0, -9999, 0);
        d.scale.setScalar(0.0001);
        d.updateMatrix();
        this.instanced.setMatrixAt(i, d.matrix);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.y += p.gravity * dt;
      const ratio = Math.max(0.01, p.life / p.maxLife);
      const s = p.baseScale * (0.35 + ratio * 0.85);
      d.position.copy(p.pos);
      d.scale.setScalar(s);
      d.updateMatrix();
      this.instanced.setMatrixAt(i, d.matrix);
    }
    if (dirty) this.instanced.instanceMatrix.needsUpdate = true;
  }
}

class BiomeWeatherFX {
  constructor(scene) {
    this.scene = scene;
    this.points = null;
    this.velocities = null;
    this.theme = 'beach';
    this.count = 0;
    this.boxSize = 72;
  }

  configure(theme, count, isNight = false) {
    this.dispose();
    this.theme = theme || 'beach';
    this.count = Math.max(0, Math.floor(count || 0));
    if (this.count <= 0) return;

    const isJungleFireflies = this.theme === 'jungle' && isNight;
    const specs = isJungleFireflies
      ? { color: 0xd9ff4d, size: 0.56, opacity: 0.92, vyMin: -0.65, vyMax: 0.95, vx: 0.85, additive: true }
      : ({
        snow: { color: isNight ? 0xdbeafe : 0xffffff, size: isNight ? 0.56 : 0.52, opacity: 0.92, vyMin: -6.5, vyMax: -3.2, vx: 2.2, additive: false },
        volcano: { color: 0xff7b00, size: isNight ? 0.56 : 0.44, opacity: isNight ? 0.96 : 0.88, vyMin: 2.6, vyMax: 6.2, vx: 1.4, additive: true },
        desert: { color: isNight ? 0x94a3b8 : 0xf4c983, size: 0.36, opacity: isNight ? 0.35 : 0.52, vyMin: -0.6, vyMax: 0.7, vx: 7.5, additive: false },
        jungle: { color: 0xd9f99d, size: 0.30, opacity: 0.58, vyMin: -0.9, vyMax: 0.5, vx: 1.2, additive: false },
        skyfall: { color: 0xe0f2fe, size: 0.34, opacity: 0.62, vyMin: -1.4, vyMax: 0.6, vx: 2.8, additive: false },
        beach: { color: isNight ? 0x93c5fd : 0xfff8dc, size: 0.28, opacity: 0.48, vyMin: -0.6, vyMax: 0.6, vx: 1.8, additive: false }
      }[this.theme] || { color: 0xffffff, size: 0.3, opacity: 0.5, vyMin: -1, vyMax: 1, vx: 1.5, additive: false });

    const positions = new Float32Array(this.count * 3);
    this.velocities = new Float32Array(this.count * 3);

    for (let i = 0; i < this.count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * this.boxSize;
      positions[i * 3 + 1] = Math.random() * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.boxSize;
      this.velocities[i * 3] = specs.vx * (0.6 + Math.random() * 0.8);
      this.velocities[i * 3 + 1] = specs.vyMin + Math.random() * (specs.vyMax - specs.vyMin);
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 32;
    spriteCanvas.height = 32;
    const sCtx = spriteCanvas.getContext('2d');
    const g = sCtx.createRadialGradient(16, 16, 2, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(spriteCanvas);

    const mat = new THREE.PointsMaterial({
      color: specs.color,
      map: tex,
      size: specs.size,
      transparent: true,
      opacity: specs.opacity,
      depthWrite: false,
      blending: specs.additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  update(dt, anchorPos, stormBoost = 1.0) {
    if (!this.points || !anchorPos) return;
    const pos = this.points.geometry.attributes.position.array;
    const half = this.boxSize * 0.5;
    const ax = anchorPos.x;
    const ay = anchorPos.y;
    const az = anchorPos.z;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      pos[i3] += this.velocities[i3] * dt * stormBoost;
      pos[i3 + 1] += this.velocities[i3 + 1] * dt * stormBoost;
      pos[i3 + 2] += this.velocities[i3 + 2] * dt * stormBoost;

      if (pos[i3] - ax > half) pos[i3] -= this.boxSize;
      else if (pos[i3] - ax < -half) pos[i3] += this.boxSize;
      if (pos[i3 + 2] - az > half) pos[i3 + 2] -= this.boxSize;
      else if (pos[i3 + 2] - az < -half) pos[i3 + 2] += this.boxSize;
      if (pos[i3 + 1] < ay - 6) pos[i3 + 1] = ay + 24;
      else if (pos[i3 + 1] > ay + 26) pos[i3 + 1] = ay - 4;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    if (!this.points) return;
    this.scene.remove(this.points);
    this.points.geometry?.dispose();
    this.points.material?.map?.dispose();
    this.points.material?.dispose();
    this.points = null;
    this.velocities = null;
    this.count = 0;
  }
}

class FrontierKartGame {
  constructor() {
    this.settings = loadSettings();
    this.progress = loadProgress();
    if (ensureProgressionState) ensureProgressionState(this.progress);

    // Ensure selected kart & track are unlocked
    if (!this.progress.unlockedKarts.includes(this.settings.selectedKartId)) {
      this.settings.selectedKartId = this.progress.unlockedKarts[0] || 'coral-dasher';
    }
    if (!this.progress.unlockedTracks.includes(this.settings.selectedTrackId)) {
      this.settings.selectedTrackId = this.progress.unlockedTracks[0] || 'sunset-lagoon';
    }

    this.previewKartId = this.settings.selectedKartId;
    this.garageAutoRotate = true;
    this.garageManualYaw = 0;
    this.isBattleMode = false;
    this.isTimeTrial = false;
    this.isMultiplayer = false;
    this.remoteManager = null;
    this.mpSyncAccum = 0;
    this.mpConfig = null;
    this._txBusy = false;
    this.selectedCupIndex = this.progress.championship?.unlockedCupIndex ?? 0;
    this.activeCupRace = null;
    this.activeBossRival = null;
    this.pendingRivalIntroAction = null;
    this.pendingCupVictory = null;
    this.lastCompletedCupId = null;
    this.activeRaceLaps = this.settings.laps;

    this.state = STATE.MENU;
    this.prevStateBeforePause = STATE.RACING;

    this.sound = new SoundEngine();
    this.sound.setConfig(this.settings.soundEnabled, this.settings.volume, this.settings.musicEnabled !== false);

    this.controls = new ControlsManager(
      () => this.togglePause(),
      () => this.triggerPlayerPowerup()
    );

    this.ui = new UIManager({
      onClickSound: () => this.sound.playClick(),
      onCancelSound: () => this.sound.playCancel(),
      onConfirmResetProgress: () => this.resetProgress(),
      onOpenCareer: () => this.openCareer(),
      onSelectCareerRegion: (idx) => this.selectCareerRegion(idx),
      onStartSelectedCup: () => this.startSelectedCup(),
      onOpenBossIntro: () => this.openBossIntro(),
      onConfirmRivalIntro: () => this.confirmRivalIntro(),
      onCancelRivalIntro: () => this.cancelRivalIntro(),
      onResumeChampionship: () => this.resumeChampionship(),
      onAbandonChampionship: () => this.abandonChampionship(),
      onNextCareerEvent: () => this.nextChampionshipStep(),
      onStartNextUnlockedCup: () => this.startNextUnlockedCup(),
      onRetryCurrentCup: () => this.retryCurrentCup(),
      onStartRace: (battleMode) => this.startRace(battleMode, null),
      onOpenMultiplayer: () => this.openMultiplayerHub(),
      onStartTimeTrial: () => this.startTimeTrial(),
      onRestartRace: () => this.restartCurrentRace(),
      onOpenMissions: () => this.openMissions(),
      onClaimDaily: (id) => this.claimDaily(id),
      onClaimAchievement: (id) => this.claimAch(id),
      onOpenGarage: () => this.openGarage(),
      onOpenTracks: () => this.openTrackSelection(),
      onOpenSettings: () => this.openSettings(),
      onOpenAbout: () => this.openAbout(),
      onReturnMenu: () => this.returnToMenu(),
      onPauseToggle: () => this.togglePause(),
      onUsePowerup: () => this.triggerPlayerPowerup(),
      onPreviewKart: (id) => this.previewKart(id),
      onSelectKart: (id) => this.selectKart(id),
      onBuyKart: (id) => this.buyKart(id),
      onUpgradeKart: (id, key) => this.upgradeKart(id, key),
      onSelectPaint: (idx) => this.selectPaint(idx),
      onSelectSkin: (id) => this.selectSkin(id),
      onBuySkin: (id) => this.buySkin(id),
      onRotateGarage: (delta) => this.rotateGaragePreview(delta),
      onSelectTrack: (id) => this.selectTrack(id),
      onSelectTimeOfDay: (id) => this.selectTimeOfDay(id),
      onBuyTrack: (id) => this.buyTrack(id),
      onUpdateSetting: (key, val) => this.updateSetting(key, val)
    });

    this.timeSync = typeof FKR.TimeOfDaySync === 'function'
      ? new FKR.TimeOfDaySync((syncedTimeId) => {
        if (this.state === STATE.RACING || this.state === STATE.COUNTDOWN) return;
        this.settings.selectedTimeOfDay = syncedTimeId;
        saveSettings(this.settings);
        this._loadTrackScene(this.settings.selectedTrackId);
        this._rebuildShowcaseKart(this.previewKartId || this.settings.selectedKartId);
        this._refreshAllUI();
      })
      : null;
    if (this.timeSync) {
      this.timeSync.currentTimeOfDay = this.settings.selectedTimeOfDay || 'noon';
    }

    this.controls.bindTouchControls(this.ui.getTouchButtonElements());

    this.canvas = document.getElementById('game-canvas');
    this.fxMotionBlurEl = document.getElementById('fx-motion-blur');
    this.fxHeatShimmerEl = document.getElementById('fx-heat-shimmer');
    this._initRenderer();
    this._initSceneAndLights();
    this._bindGarageCanvasDrag();

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader?.();
    this.envRenderTarget = null;
    this.particles = new ParticlePool(this.scene, 260);
    this.weatherFX = new BiomeWeatherFX(this.scene);
    this.track = null;
    this.powerupSystem = null;
    this.vehicles = [];
    this.playerVehicle = null;
    this.aiControllers = [];
    this.playerAutopilot = null;
    this.showcaseGroup = new THREE.Group();
    this.scene.add(this.showcaseGroup);

    this.camPos = new THREE.Vector3(0, 8, 18);
    this.camLook = new THREE.Vector3(0, 1.5, 0);
    this.menuOrbitAngle = 0;
    this.sunOffset = new THREE.Vector3(90, 130, 75);

    // Lightweight rolling FPS meter
    this.currentFps = 60;
    this._fpsFrames = 0;
    this._fpsAccum = 0;

    this.countdownTimer = 0;
    this.lastCountdownNumber = -1;
    this.goBannerTimer = 0;
    this.raceTime = 0;
    this.finishCount = 0;
    this.bumpSoundCooldown = 0;
    this.particleEmitTimer = 0;

    this._applyQualitySettings();
    this._loadTrackScene(this.settings.selectedTrackId);
    this._rebuildShowcaseKart(this.settings.selectedKartId);
    this._refreshAllUI();
    this.mp = typeof FKR.MultiplayerController === 'function' ? new FKR.MultiplayerController(this) : null;
    this.ui.showScreen('menu');
    this.sound.startMenuMusic();

    const unlockOnce = () => {
      this.sound.unlock();
      if (this.state !== STATE.RACING && this.state !== STATE.COUNTDOWN) {
        this.sound.startMenuMusic();
      }
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce);
    window.addEventListener('keydown', unlockOnce);

    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('orientationchange', () => setTimeout(() => this._onResize(), 180));

    this.lastFrameTime = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);

    window.__FRONTIER_KART__ = this;
  }

  _initRenderer() {
    if (THREE.ColorManagement) {
      THREE.ColorManagement.legacyMode = false;
    }
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    if ('outputColorSpace' in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if ('outputEncoding' in this.renderer && THREE.sRGBEncoding) {
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }
    // LinearToneMapping preserves pure, vibrant arcade cartoon hues (red/blue/yellow/green) without ACES highlight desaturation!
    this.renderer.toneMapping = THREE.LinearToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.maxAnisotropy = this.renderer.capabilities?.getMaxAnisotropy
      ? this.renderer.capabilities.getMaxAnisotropy()
      : 8;
    this._syncRendererResolution();
  }

  _syncRendererResolution() {
    const q = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.high;
    const baseDpr = Math.max(1, window.devicePixelRatio || 1);
    const scaleMode = this.settings.renderScale || 'auto';
    const scale = scaleMode === 'auto' ? (q.defaultScale || 1.0) : Math.max(0.65, Math.min(1.5, Number(scaleMode) || 1.0));
    const maxCap = scaleMode === '1.25' ? Math.max(q.maxDpr, 2.25) : q.maxDpr;
    const effectiveDpr = Math.max(0.75, Math.min(baseDpr * scale, maxCap));

    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setPixelRatio(effectiveDpr);
    this.renderer.setSize(w, h, false);
    this.effectivePixelRatio = effectiveDpr;
  }

  _initSceneAndLights() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 1450);

    // Balanced sky/ground ambient + strong crisp sunlight for sharp 3D low-poly contrast
    this.hemiLight = new THREE.HemisphereLight(0x87e0ff, 0xf4cf8b, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5d6, 1.5);
    this.sunLight.position.set(90, 130, 75);
    this.sunLight.shadow.camera.left = -74;
    this.sunLight.shadow.camera.right = 74;
    this.sunLight.shadow.camera.top = 74;
    this.sunLight.shadow.camera.bottom = -74;
    this.sunLight.shadow.camera.near = 18;
    this.sunLight.shadow.camera.far = 380;
    this.sunLight.shadow.bias = -0.0003;
    this.sunLight.shadow.normalBias = 0.045;
    this.sunLight.shadow.radius = 2.6;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool sky rim-fill light (no shadows) so glossy cartoon paint & chrome rims gleam cleanly
    this.rimLight = new THREE.DirectionalLight(0xc7ecff, 0.34);
    this.rimLight.position.set(-85, 65, -90);
    this.scene.add(this.rimLight);

    // Subtle balanced fill ambient (0 during day, gentle lunar fill at night so vehicles stay vibrant & clear!)
    this.ambientFill = new THREE.AmbientLight(0x5278b8, 0.0);
    this.scene.add(this.ambientFill);
  }

  _updateBiomeEnvMap(trackCfg, quality, timeProfile = null) {
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (!quality.pbrEnvMap || !this.pmremGenerator) {
      this.scene.environment = null;
      return;
    }

    const tp = timeProfile;
    const isNight = Boolean(tp?.isNight);
    const skyTopHex = tp ? tp.skyTop : trackCfg.skyTopColor;
    const skyHorHex = tp ? tp.skyHorizon : trackCfg.skyBottomColor;
    const gndHex = tp ? tp.hemiGround : trackCfg.hemiGroundColor;

    // Build high-contrast arcade studio reflection map tailored to Time of Day + Biome!
    // Keeps clearcoat car paint & chrome gleaming cleanly with ZERO milky-gray washout across all 4 times!
    const envScene = new THREE.Scene();
    const skyCol = new THREE.Color(skyTopHex).multiplyScalar(isNight ? 0.36 : 0.28);
    const horizonCol = new THREE.Color(skyHorHex).multiplyScalar(isNight ? 0.42 : 0.36);
    const groundCol = new THREE.Color(gndHex).multiplyScalar(isNight ? 0.24 : 0.16);

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(24, 16, 12),
      new THREE.MeshBasicMaterial({ color: skyCol, side: THREE.BackSide })
    );
    envScene.add(skyDome);

    const horizonBand = new THREE.Mesh(
      new THREE.CylinderGeometry(22, 22, 9, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: horizonCol, side: THREE.BackSide })
    );
    envScene.add(horizonBand);

    const groundBounce = new THREE.Mesh(
      new THREE.CircleGeometry(22, 16),
      new THREE.MeshBasicMaterial({ color: groundCol })
    );
    groundBounce.rotation.x = -Math.PI / 2;
    groundBounce.position.y = -8;
    envScene.add(groundBounce);

    // Focused bright specular solar/lunar highlight + warm streetlamp accent at night!
    const sunSpotCol = isNight
      ? new THREE.Color(0.95, 1.25, 1.75)
      : (tp?.id === 'sunset' ? new THREE.Color(1.9, 1.35, 0.85) : new THREE.Color(1.8, 1.72, 1.55));
    const sunSpot = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 12, 10),
      new THREE.MeshBasicMaterial({ color: sunSpotCol })
    );
    const sunDir = new THREE.Vector3(...(tp?.lightDir || trackCfg.sunPosition || [100, 140, 80])).normalize();
    sunSpot.position.copy(sunDir).multiplyScalar(18);
    envScene.add(sunSpot);

    const rimSpot = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 10, 8),
      new THREE.MeshBasicMaterial({ color: isNight ? new THREE.Color(1.2, 0.95, 0.55) : new THREE.Color(0.75, 0.92, 1.15) })
    );
    rimSpot.position.set(-sunDir.x * 16, 11, -sunDir.z * 16);
    envScene.add(rimSpot);

    this.envRenderTarget = this.pmremGenerator.fromScene(envScene, 0.04);
    this.scene.environment = this.envRenderTarget.texture;

    envScene.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose();
        o.material?.dispose();
      }
    });
  }

  _bindGarageCanvasDrag() {
    let dragging = false;
    let lastX = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== STATE.GARAGE) return;
      dragging = true;
      lastX = e.clientX;
      this.garageAutoRotate = false;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging || this.state !== STATE.GARAGE) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      this.garageManualYaw += dx * 0.012;
    });
    window.addEventListener('pointerup', () => { dragging = false; });
  }

  _applyQualitySettings() {
    const q = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.high;
    this._syncRendererResolution();
    this.renderer.shadowMap.enabled = q.shadows;
    this.renderer.shadowMap.type = q.shadowType === 'pcf' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.sunLight.castShadow = q.shadows;

    const frustum = q.shadowFrustum || 78;
    this.sunLight.shadow.camera.left = -frustum;
    this.sunLight.shadow.camera.right = frustum;
    this.sunLight.shadow.camera.top = frustum;
    this.sunLight.shadow.camera.bottom = -frustum;
    this.sunLight.shadow.camera.updateProjectionMatrix();

    if (this.sunLight.shadow.mapSize.width !== q.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    if (this.particles) {
      this.particles.setCapacity(q.particleCap ?? (q.particles ? 160 : 0));
    }
    if (this.track && this.weatherFX) {
      this.weatherFX.configure(this.track.theme, q.weatherCount ?? 0, Boolean(this.track.timeProfile?.isNight));
    }
  }

  _updateShadowFocus(focusPos) {
    if (!focusPos || !this.sunLight.castShadow) return;
    this.sunLight.target.position.copy(focusPos);
    this.sunLight.position.copy(focusPos).add(this.sunOffset);
    this.sunLight.target.updateMatrixWorld();
  }

  _loadTrackScene(trackId, timeOfDayOverride = null) {
    if (this.powerupSystem) {
      this.powerupSystem.dispose();
      this.powerupSystem = null;
    }
    if (this.track) {
      this.scene.remove(this.track.group);
      this.track.dispose();
      this.track = null;
    }

    const trackCfg = getTrackById(trackId);
    const quality = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.high;
    const tod = timeOfDayOverride || this.settings.selectedTimeOfDay || 'noon';
    this.track = new RaceTrack(trackCfg, quality, this.maxAnisotropy, tod);
    this.scene.add(this.track.group);

    const tp = this.track.timeProfile;
    if (tp) {
      this.scene.fog = new THREE.Fog(tp.fogColor, tp.fogNear, tp.fogFar);
      this.hemiLight.color.setHex(tp.hemiSky);
      this.hemiLight.groundColor.setHex(tp.hemiGround);
      this.hemiLight.intensity = tp.hemiIntensity;
      this.sunLight.color.setHex(tp.sunColor);
      this.sunLight.intensity = tp.sunIntensity;
      this.rimLight.color.setHex(tp.rimColor);
      this.rimLight.intensity = tp.rimIntensity;
      if (this.ambientFill) {
        this.ambientFill.color.setHex(tp.theme === 'volcano' ? 0x9c4d3b : tp.hemiSky);
        this.ambientFill.intensity = tp.ambientLightBoost || 0.0;
      }
      this.renderer.toneMappingExposure = tp.exposure;
      this.sunOffset.set(...tp.lightDir).normalize().multiplyScalar(148);
    } else {
      this.scene.fog = new THREE.Fog(trackCfg.fogColor, trackCfg.fogNear, trackCfg.fogFar);
      this.hemiLight.color.setHex(trackCfg.hemiSkyColor);
      this.hemiLight.groundColor.setHex(trackCfg.hemiGroundColor);
      this.hemiLight.intensity = trackCfg.theme === 'volcano' ? 0.48 : (trackCfg.theme === 'snow' ? 0.62 : 0.56);
      this.sunLight.color.setHex(trackCfg.sunColor);
      this.sunLight.intensity = trackCfg.sunIntensity * 0.88;
      this.rimLight.color.setHex(trackCfg.theme === 'volcano' ? 0xff9f43 : (trackCfg.theme === 'desert' ? 0xffe5b4 : 0xd8f3ff));
      this.rimLight.intensity = trackCfg.theme === 'volcano' ? 0.48 : 0.34;
      this.renderer.toneMappingExposure = trackCfg.theme === 'volcano' ? 1.05 : (trackCfg.theme === 'snow' ? 0.94 : 1.0);
      this.sunOffset.set(...trackCfg.sunPosition).normalize().multiplyScalar(145);
    }

    this._updateBiomeEnvMap(trackCfg, quality, tp);
    this.weatherFX.configure(trackCfg.theme, quality.weatherCount ?? 0, Boolean(tp?.isNight));

    const slot = this.track.getStartGridSlot(0);
    this.showcaseGroup.position.set(slot.position.x + 3.4, slot.position.y, slot.position.z);
    this.showcaseGroup.rotation.y = slot.yaw;
    this._updateShadowFocus(this.showcaseGroup.position);

    this.ui.prepareMinimap(this.track);
  }

  _disposeObject3D(root) {
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m?.map?.dispose();
          m?.dispose();
        }
      }
    });
  }

  _rebuildShowcaseKart(kartId = null) {
    while (this.showcaseGroup.children.length > 0) {
      const child = this.showcaseGroup.children[0];
      this.showcaseGroup.remove(child);
      this._disposeObject3D(child);
    }

    const idToBuild = kartId || this.settings.selectedKartId;
    const kartCfg = getKartById(idToBuild);
    const paint = PAINT_SWATCHES[this.settings.selectedPaintIndex]?.hex ?? null;
    const q = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.medium;

    const built = buildKartMesh(kartCfg, paint, q.shadows, this.settings.selectedSkinId || 'classic');
    const isNight = Boolean(this.track?.timeProfile?.isNight);
    if (built.headlightBeams) built.headlightBeams.visible = isNight;
    if (built.headlightMat) built.headlightMat.emissiveIntensity = isNight ? 2.4 : 1.15;
    this.showcaseBuilt = built;
    this.showcaseKartRoot = built.root;
    this.showcaseKartRoot.rotation.y = this.garageManualYaw;
    this.showcaseGroup.add(built.root);

    // Polished two-tier racing showcase turntable pedestal with glowing rim
    const padBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.65, 2.98, 0.18, 28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 })
    );
    padBase.position.y = -0.04;
    padBase.receiveShadow = q.shadows;
    const padRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.70, 0.065, 8, 36),
      new THREE.MeshStandardMaterial({
        color: kartCfg.accentColor,
        emissive: kartCfg.accentColor,
        emissiveIntensity: 0.65,
        roughness: 0.25
      })
    );
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.05;
    this.showcaseGroup.add(padBase, padRing);
  }

  _clearRaceVehicles() {
    if (this.powerupSystem) {
      this.powerupSystem.dispose();
      this.powerupSystem = null;
    }
    if (this.remoteManager) {
      this.remoteManager.dispose();
      this.remoteManager = null;
    }
    for (const v of this.vehicles) {
      this.scene.remove(v.mesh);
      this._disposeObject3D(v.mesh);
    }
    this.vehicles = [];
    this.playerVehicle = null;
    this.aiControllers = [];
    this.playerAutopilot = null;
    this.particles.clear();
  }

  _refreshAllUI() {
    const kart = getKartById(this.settings.selectedKartId);
    const track = getTrackById(this.settings.selectedTrackId);
    this.ui.updateMenuSummary(kart, track, this.progress, this.settings.selectedTimeOfDay);
    this.ui.renderGarage(this.settings, this.progress, this.previewKartId);
    this.ui.renderTrackSelection(this.settings, this.progress);
    this.ui.renderSettings(this.settings);
    this.ui.updateTouchControlsVisibility(this.settings.touchControls, this.controls.isTouchDevice());
  }

  // --- Navigation, Garage, Track & Coin Unlock Handlers ---

  returnToMenu() {
    if (this.isMultiplayer && this.mp?.net?.isConnected()) {
      this.mp.net.disconnect(true);
    }
    this.isMultiplayer = false;
    this.mpConfig = null;
    this.ui.updatePingBadge(0, false);
    this.ui.setReconnectBanner('', false);
    this.sound.stopEngine();
    this.controls.resetAll();
    this._clearRaceVehicles();
    this.timeSync?.setLocked(false);
    this.isTimeTrial = false;
    this.activeBossRival = null;
    this.activeCupRace = null;
    this.pendingCupVictory = null;
    this.previewKartId = this.settings.selectedKartId;
    this._rebuildShowcaseKart(this.settings.selectedKartId);
    this.showcaseGroup.visible = true;
    this.track?.setStartLights(0);
    this.state = STATE.MENU;
    this._refreshAllUI();
    this.ui.showScreen('menu');
    this.sound.startMenuMusic();
  }

  openMultiplayerHub() {
    this.sound.stopEngine();
    this.controls.resetAll();
    this._clearRaceVehicles();
    this.isMultiplayer = false;
    this.ui.updatePingBadge(0, false);
    this.ui.setReconnectBanner('', false);
    this.timeSync?.setLocked(false);
    this.showcaseGroup.visible = true;
    this.state = STATE.MP_HUB;
    this.ui.showScreen('mpHub');
    this.mp?.openHub();
  }

  openMultiplayerLobby() {
    this.sound.stopEngine();
    this.controls.resetAll();
    this._clearRaceVehicles();
    this.isMultiplayer = false;
    this.ui.updatePingBadge(0, false);
    this.ui.setReconnectBanner('', false);
    this.timeSync?.setLocked(false);
    this.showcaseGroup.visible = true;
    this.state = STATE.MP_LOBBY;
    this.ui.showScreen('mpLobby');
  }

  previewMultiplayerTrackAndTime(trackId, timeOfDay) {
    if (!trackId) return;
    if (!this.track || this.track.config.id !== trackId || this.track.timeOfDay !== timeOfDay) {
      this._loadTrackScene(trackId, timeOfDay);
      this._rebuildShowcaseKart(this.settings.selectedKartId);
    }
  }

  resetProgress() {
    return this._withTxLock(() => {
      this.progress = resetAllProgress ? resetAllProgress() : loadProgress();
      if (ensureProgressionState) ensureProgressionState(this.progress);

      this.settings.selectedKartId = 'coral-dasher';
      this.settings.selectedSkinId = 'classic';
      this.settings.selectedPaintIndex = 0;
      this.settings.selectedTrackId = 'sunset-lagoon';
      saveSettings(this.settings);

      this.selectedCupIndex = 0;
      this.lastCompletedCupId = null;
      this.activeCupRace = null;
      this.activeBossRival = null;
      this.pendingCupVictory = null;
      this.pendingRivalLaunch = null;
      this.isTimeTrial = false;

      this._loadTrackScene(this.settings.selectedTrackId);
      this.returnToMenu();
      this.sound.playCancel();
      return true;
    });
  }

  openGarage() {
    this.previewKartId = this.settings.selectedKartId;
    this.garageAutoRotate = true;
    this.showcaseGroup.visible = true;
    this._rebuildShowcaseKart(this.previewKartId);
    this.state = STATE.GARAGE;
    this.ui.renderGarage(this.settings, this.progress, this.previewKartId);
    this.ui.showScreen('garage');
  }

  rotateGaragePreview(delta) {
    this.garageAutoRotate = false;
    this.garageManualYaw += delta;
  }

  previewKart(kartId) {
    this.previewKartId = kartId;
    this._rebuildShowcaseKart(kartId);
    this.ui.renderGarage(this.settings, this.progress, this.previewKartId);
  }

  selectKart(kartId) {
    if (!this.progress.unlockedKarts.includes(kartId)) return;
    this.settings.selectedKartId = kartId;
    this.previewKartId = kartId;
    saveSettings(this.settings);
    this._rebuildShowcaseKart(kartId);
    this._refreshAllUI();
  }

  _withTxLock(fn) {
    if (this._txBusy) return false;
    this._txBusy = true;
    try {
      return fn();
    } finally {
      this._txBusy = false;
    }
  }

  buyKart(kartId) {
    return this._withTxLock(() => {
      const kart = getKartById(kartId);
      if (!kart || this.progress.unlockedKarts.includes(kartId)) return true;
      const req = checkKartUnlockRequirement ? checkKartUnlockRequirement(kart, this.progress) : { eligible: true };
      if (!req.eligible) return false;
      if (this.progress.coins < kart.price) return false;

      this.progress.coins -= kart.price;
      this.progress.unlockedKarts.push(kartId);
      saveProgress(this.progress);

      this.settings.selectedKartId = kartId;
      this.previewKartId = kartId;
      saveSettings(this.settings);

      this.sound.playPurchase();
      this._rebuildShowcaseKart(kartId);
      this._refreshAllUI();
      return true;
    });
  }

  selectSkin(skinId) {
    if (!(this.progress.unlockedSkins || ['classic']).includes(skinId)) return;
    this.settings.selectedSkinId = skinId;
    saveSettings(this.settings);
    this._rebuildShowcaseKart(this.previewKartId);
    this._refreshAllUI();
  }

  buySkin(skinId) {
    return this._withTxLock(() => {
      const skin = (KART_SKINS || []).find((s) => s.id === skinId);
      if (!skin) return false;
      if (!Array.isArray(this.progress.unlockedSkins)) this.progress.unlockedSkins = ['classic'];
      if (this.progress.unlockedSkins.includes(skinId)) {
        this.selectSkin(skinId);
        return true;
      }
      if (this.progress.coins < skin.price) return false;

      this.progress.coins -= skin.price;
      this.progress.unlockedSkins.push(skinId);
      saveProgress(this.progress);

      this.settings.selectedSkinId = skinId;
      saveSettings(this.settings);

      this.sound.playPurchase();
      this._rebuildShowcaseKart(this.previewKartId);
      this._refreshAllUI();
      return true;
    });
  }

  openMissions() {
    this.sound.stopEngine();
    this._clearRaceVehicles();
    this.showcaseGroup.visible = true;
    this.state = STATE.MISSIONS;
    this.ui.renderMissions(this.progress);
    this.ui.showScreen('missions');
  }

  claimDaily(missionId) {
    return this._withTxLock(() => {
      const res = claimDailyMission ? claimDailyMission(this.progress, missionId) : null;
      if (!res) return false;
      saveProgress(this.progress);
      if (res.leveledUp) this.sound.playLevelUp();
      else this.sound.playReward();
      this._refreshAllUI();
      this.ui.renderMissions(this.progress);
      return true;
    });
  }

  claimAch(achId) {
    return this._withTxLock(() => {
      const res = claimAchievement ? claimAchievement(this.progress, achId) : null;
      if (!res) return false;
      saveProgress(this.progress);
      if (res.leveledUp) this.sound.playLevelUp();
      else this.sound.playReward();
      this._refreshAllUI();
      this.ui.renderMissions(this.progress);
      return true;
    });
  }

  selectPaint(index) {
    this.settings.selectedPaintIndex = index;
    saveSettings(this.settings);
    this._rebuildShowcaseKart(this.previewKartId);
    this._refreshAllUI();
  }

  openTrackSelection() {
    this.showcaseGroup.visible = true;
    this.state = STATE.TRACKS;
    this.ui.renderTrackSelection(this.settings, this.progress);
    this.ui.showScreen('tracks');
  }

  selectTrack(trackId) {
    if (!this.progress.unlockedTracks.includes(trackId)) return;
    if (this.settings.selectedTrackId !== trackId) {
      this.settings.selectedTrackId = trackId;
      saveSettings(this.settings);
      this._loadTrackScene(trackId);
      this._rebuildShowcaseKart(this.settings.selectedKartId);
    }
    this._refreshAllUI();
  }

  selectTimeOfDay(timeId) {
    if (!FKR.TIME_OF_DAY_PRESETS || !FKR.TIME_OF_DAY_PRESETS[timeId]) return false;
    // Strictly prevent changing Time of Day once a race has started (also enforced by Host Sync lock!)
    if (this.state === STATE.RACING || this.state === STATE.COUNTDOWN) return false;
    if (this.timeSync && !this.timeSync.canChangeLocally()) return false;

    this.settings.selectedTimeOfDay = timeId;
    saveSettings(this.settings);
    this.timeSync?.selectAsHost(timeId);

    this._loadTrackScene(this.settings.selectedTrackId);
    this._rebuildShowcaseKart(this.previewKartId || this.settings.selectedKartId);
    this._refreshAllUI();
    return true;
  }

  buyTrack(trackId) {
    return this._withTxLock(() => {
      const track = getTrackById(trackId);
      if (!track || this.progress.unlockedTracks.includes(trackId)) return true;
      if (this.progress.coins < track.price) return false;

      this.progress.coins -= track.price;
      this.progress.unlockedTracks.push(trackId);
      saveProgress(this.progress);

      this.settings.selectedTrackId = trackId;
      saveSettings(this.settings);

      this.sound.playPurchase();
      this._loadTrackScene(trackId);
      this._rebuildShowcaseKart(this.settings.selectedKartId);
      this._refreshAllUI();
      return true;
    });
  }

  openSettings() {
    this.state = STATE.SETTINGS;
    this.ui.renderSettings(this.settings);
    this.ui.showScreen('settings');
  }

  openAbout() {
    this.state = STATE.ABOUT;
    this.ui.showScreen('about');
  }

  updateSetting(key, value) {
    this.settings[key] = value;
    saveSettings(this.settings);

    if (key === 'soundEnabled' || key === 'volume' || key === 'musicEnabled') {
      this.sound.setConfig(this.settings.soundEnabled, this.settings.volume, this.settings.musicEnabled !== false);
    }
    if (key === 'quality') {
      this._applyQualitySettings();
      this._loadTrackScene(this.settings.selectedTrackId);
      this._rebuildShowcaseKart(this.previewKartId);
    }
    if (key === 'renderScale') {
      this._syncRendererResolution();
    }
    if (key === 'touchControls') {
      this.ui.updateTouchControlsVisibility(this.settings.touchControls, this.controls.isTouchDevice());
    }
    this._refreshAllUI();
  }

  openCareer() {
    this.sound.stopEngine();
    this._clearRaceVehicles();
    this.showcaseGroup.visible = true;
    const activeRun = this.progress.championship?.activeRun;
    if (activeRun) {
      const runCup = getCupById(activeRun.cupId);
      if (runCup) this.selectedCupIndex = runCup.index;
    } else {
      this.selectedCupIndex = Math.min(
        this.selectedCupIndex,
        this.progress.championship?.unlockedCupIndex ?? 0
      );
    }
    const cup = CHAMPIONSHIP_CUPS[this.selectedCupIndex] || CHAMPIONSHIP_CUPS[0];
    if (cup && (!this.track || this.track.config.id !== cup.trackId)) {
      this._loadTrackScene(cup.trackId);
      this._rebuildShowcaseKart(this.settings.selectedKartId);
    }
    this.state = STATE.CAREER;
    this.ui.renderCareerMap(this.progress, this.selectedCupIndex);
    this.ui.showScreen('career');
    this.sound.startMenuMusic();
  }

  selectCareerRegion(idx) {
    this.selectedCupIndex = idx;
    const cup = CHAMPIONSHIP_CUPS[idx];
    if (cup && (!this.track || this.track.config.id !== cup.trackId)) {
      this._loadTrackScene(cup.trackId);
      this._rebuildShowcaseKart(this.settings.selectedKartId);
    }
    this.ui.renderCareerMap(this.progress, this.selectedCupIndex);
  }

  startSelectedCup() {
    const cup = CHAMPIONSHIP_CUPS[this.selectedCupIndex];
    if (!cup || !isCupUnlocked(cup.index, this.progress)) return;

    const existing = this.progress.championship?.activeRun;
    if (existing && existing.cupId === cup.id && existing.currentRaceIndex < cup.races.length) {
      this.resumeChampionship();
      return;
    }

    const playerKartCfg = getKartById(this.settings.selectedKartId);
    const newRun = createChampionshipRun(cup.id, playerKartCfg, KARTS);
    if (!newRun) return;

    if (!this.progress.championship) {
      this.progress.championship = { unlockedCupIndex: 0, completedCups: {}, activeRun: null };
    }
    this.progress.championship.activeRun = newRun;
    this.pendingCupVictory = null;
    saveProgress(this.progress);
    this._launchChampionshipRace(newRun);
  }

  resumeChampionship() {
    const activeRun = this.progress.championship?.activeRun;
    if (!activeRun) return;
    const cup = getCupById(activeRun.cupId);
    if (!cup || activeRun.currentRaceIndex >= cup.races.length) {
      this.progress.championship.activeRun = null;
      saveProgress(this.progress);
      this.openCareer();
      return;
    }
    this.selectedCupIndex = cup.index;
    this.pendingCupVictory = null;
    this._launchChampionshipRace(activeRun);
  }

  abandonChampionship() {
    if (this.progress.championship) {
      this.progress.championship.activeRun = null;
      saveProgress(this.progress);
    }
    this.activeCupRace = null;
    this.pendingCupVictory = null;
    this._refreshAllUI();
    this.ui.renderCareerMap(this.progress, this.selectedCupIndex);
  }

  openBossIntro(rivalIdOverride = null) {
    const cup = CHAMPIONSHIP_CUPS[this.selectedCupIndex];
    if (!rivalIdOverride && (!cup || !isCupUnlocked(cup.index, this.progress))) return;
    const rival = rivalIdOverride ? getRivalById(rivalIdOverride) : getRivalForCup(cup.id);
    if (!rival) return;

    this.pendingRivalIntroAction = () => this.startBossRace(rival);
    this.ui.showRivalIntro(rival, `⚔️ BOSS RACE (1v1 DUEL • ${rival.laps} LAP)`, this.progress, true);
  }

  confirmRivalIntro() {
    this.ui.hideRivalIntro();
    const action = this.pendingRivalIntroAction;
    this.pendingRivalIntroAction = null;
    if (action) action();
  }

  cancelRivalIntro() {
    this.pendingRivalIntroAction = null;
    this.ui.hideRivalIntro();
  }

  _launchChampionshipRace(activeRun, skipBossIntro = false) {
    const cup = getCupById(activeRun.cupId);
    if (!cup) return;
    const raceDef = cup.races[activeRun.currentRaceIndex];
    if (!raceDef) return;

    const doLaunch = () => {
      this.startRace(raceDef.mode === 'battle' || raceDef.mode === 'boss', {
        cup,
        raceDef,
        raceIndex: activeRun.currentRaceIndex,
        roster: activeRun.standings
      });
    };

    if (raceDef.mode === 'boss' && !skipBossIntro) {
      const rival = getRivalForCup(cup.id);
      if (rival) {
        this.pendingRivalIntroAction = doLaunch;
        this.ui.showRivalIntro(
          rival,
          `👑 ${cup.cupName.toUpperCase()} FINALE • ${raceDef.name.toUpperCase()}`,
          this.progress,
          false
        );
        return;
      }
    }
    doLaunch();
  }

  startBossRace(rival) {
    if (!rival) return;
    this.activeCupRace = null;
    this.activeBossRival = rival;
    this.isTimeTrial = false;
    this.pendingCupVictory = null;
    this.isBattleMode = true;
    this.activeRaceLaps = rival.laps || 3;

    this.sound.unlock();
    this.controls.resetAll();
    this._clearRaceVehicles();
    this.showcaseGroup.visible = false;

    if (!this.track || this.track.config.id !== rival.trackId) {
      this._loadTrackScene(rival.trackId);
    }

    // Full Battle Power-Ups & Item Boxes active for intense 1v1 Boss Showdown!
    this.powerupSystem = new BattlePowerupSystem(this.scene, this.track, true);

    const quality = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.high;
    const bossDiffPreset = {
      speedScale: rival.aiProfile.speedScale,
      rubberBandMax: 0.032,
      cornerSlowdown: rival.aiProfile.cornerSlowdown,
      reaction: 1.18,
      itemUseChance: rival.aiProfile.itemUseChance
    };

    // Spawn Boss Rival in Front-Left Slot 0
    const bossKartCfg = getKartById(rival.kartId);
    const bossSlot = this.track.getStartGridSlot(0);
    const bossKart = new KartVehicle(bossKartCfg, {
      isPlayer: false,
      isBoss: true,
      name: `${rival.icon} ${rival.name}`,
      paintHex: rival.paintHex,
      upgrades: rival.bossUpgrades,
      castShadow: quality.shadows,
      minimapColor: rival.color
    });
    bossKart.racerId = rival.id;
    bossKart.placeAt(bossSlot.position, bossSlot.yaw, bossSlot.trackIndex);
    this.scene.add(bossKart.mesh);
    this.vehicles.push(bossKart);
    this.aiControllers.push(new AIRacerController(bossKart, 0, bossDiffPreset, { isBoss: true, rival }));

    // Spawn Player in Front-Right Slot 1 (fair side-by-side duel start!)
    const playerKartCfg = getKartById(this.settings.selectedKartId);
    const playerPaint = PAINT_SWATCHES[this.settings.selectedPaintIndex]?.hex ?? null;
    const playerUpgrades = getKartUpgrades(this.progress, playerKartCfg.id);
    const playerSlot = this.track.getStartGridSlot(1);

    this.playerVehicle = new KartVehicle(playerKartCfg, {
      isPlayer: true,
      name: playerKartCfg.driver,
      paintHex: playerPaint,
      skinId: this.settings.selectedSkinId || 'classic',
      upgrades: playerUpgrades,
      castShadow: quality.shadows,
      minimapColor: '#ff3b30'
    });
    this.playerVehicle.racerId = 'player';
    this.playerVehicle.placeAt(playerSlot.position, playerSlot.yaw, playerSlot.trackIndex);
    this.scene.add(this.playerVehicle.mesh);
    this.vehicles.push(this.playerVehicle);

    const isNightBoss = Boolean(this.track?.timeProfile?.isNight);
    for (const v of this.vehicles) v.setNightLights?.(isNightBoss);
    this.timeSync?.setLocked(true);

    const fwd = this.playerVehicle.getForwardVector();
    this.camPos.copy(this.playerVehicle.position).addScaledVector(fwd, -9.5).add(new THREE.Vector3(0, 4.6, 0));
    this.camLook.copy(this.playerVehicle.position).addScaledVector(fwd, 7.0).add(new THREE.Vector3(0, 1.4, 0));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();

    this.raceTime = 0;
    this.finishCount = 0;
    this.countdownTimer = 3.0;
    this.lastCountdownNumber = 4;
    this.goBannerTimer = 0;
    this.track.setStartLights(0);

    this.state = STATE.COUNTDOWN;
    document.activeElement?.blur?.();
    this.sound.stopMenuMusic();
    this.ui.showScreen('hud');
    this.ui.setRaceModeBadge(`${rival.icon} BOSS RACE: ${rival.name.toUpperCase()}`);
    this.ui.updateTouchControlsVisibility(this.settings.touchControls, this.controls.isTouchDevice());
    this.ui.showCountdown('');
    this.sound.startEngine();
    this._updateStandings();
    this.ui.updateHUD(this.playerVehicle, this.vehicles, this.activeRaceLaps, 0);
  }

  nextChampionshipStep() {
    if (this.pendingCupVictory) {
      const victory = this.pendingCupVictory;
      this.lastCompletedCupId = victory.cup.id;
      this.pendingCupVictory = null;
      this.sound.playFinish(victory.finalRank);
      this.ui.showChampionshipVictory(victory, this.progress);
      this._refreshAllUI();
      return;
    }

    const activeRun = this.progress.championship?.activeRun;
    if (activeRun) {
      this._launchChampionshipRace(activeRun);
    } else {
      this.openCareer();
    }
  }

  startNextUnlockedCup() {
    const prevCup = this.lastCompletedCupId ? getCupById(this.lastCompletedCupId) : null;
    const nextIdx = prevCup ? prevCup.index + 1 : (this.progress.championship?.unlockedCupIndex ?? 0);
    if (nextIdx < CHAMPIONSHIP_CUPS.length && isCupUnlocked(nextIdx, this.progress)) {
      this.selectedCupIndex = nextIdx;
      this.startSelectedCup();
    } else {
      this.openCareer();
    }
  }

  retryCurrentCup() {
    const prevCup = this.lastCompletedCupId ? getCupById(this.lastCompletedCupId) : CHAMPIONSHIP_CUPS[this.selectedCupIndex];
    if (prevCup) {
      this.selectedCupIndex = prevCup.index;
      if (this.progress.championship) {
        this.progress.championship.activeRun = null;
      }
      this.startSelectedCup();
    } else {
      this.openCareer();
    }
  }

  restartCurrentRace() {
    if (this.isMultiplayer && this.mp) {
      this.mp.returnToLobbyFromRace();
      return;
    }
    if (this.isTimeTrial) {
      this.startTimeTrial();
    } else if (this.activeBossRival) {
      this.startBossRace(this.activeBossRival);
    } else if (this.activeCupRace && this.progress.championship?.activeRun) {
      this._launchChampionshipRace(this.progress.championship.activeRun, true);
    } else {
      this.startRace(this.isBattleMode, null);
    }
  }

  upgradeKart(kartId, statKey) {
    return this._withTxLock(() => {
      if (!this.progress.unlockedKarts.includes(kartId)) return false;
      const current = getKartUpgrades(this.progress, kartId);
      const lvl = current[statKey] || 0;
      if (lvl >= KART_UPGRADE_COSTS.length) return false;
      const cost = KART_UPGRADE_COSTS[lvl];
      if (this.progress.coins < cost) return false;

      this.progress.coins -= cost;
      if (!this.progress.kartUpgrades) this.progress.kartUpgrades = {};
      this.progress.kartUpgrades[kartId] = { ...current, [statKey]: lvl + 1 };
      saveProgress(this.progress);

      this.sound.playPurchase();
      this._refreshAllUI();
      return true;
    });
  }

  startTimeTrial() {
    this.activeCupRace = null;
    this.activeBossRival = null;
    this.pendingCupVictory = null;
    this.isBattleMode = false;
    this.isTimeTrial = true;
    this.activeRaceLaps = Math.min(3, this.settings.laps || 2);

    this.sound.unlock();
    this.controls.resetAll();
    this._clearRaceVehicles();
    this.showcaseGroup.visible = false;

    if (!this.track || this.track.config.id !== this.settings.selectedTrackId) {
      this._loadTrackScene(this.settings.selectedTrackId);
    }

    // Track Coins & Item Boxes (Turbo/Magnet fun) available solo!
    this.powerupSystem = new BattlePowerupSystem(this.scene, this.track, false);

    const quality = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.high;
    const playerKartCfg = getKartById(this.settings.selectedKartId);
    const playerPaint = PAINT_SWATCHES[this.settings.selectedPaintIndex]?.hex ?? null;
    const playerUpgrades = getKartUpgrades(this.progress, playerKartCfg.id);
    const slot = this.track.getStartGridSlot(0);

    this.playerVehicle = new KartVehicle(playerKartCfg, {
      isPlayer: true,
      name: playerKartCfg.driver,
      paintHex: playerPaint,
      skinId: this.settings.selectedSkinId || 'classic',
      upgrades: playerUpgrades,
      castShadow: quality.shadows,
      minimapColor: '#ff3b30'
    });
    this.playerVehicle.racerId = 'player';
    this.playerVehicle.placeAt(slot.position, slot.yaw, slot.trackIndex);
    this.scene.add(this.playerVehicle.mesh);
    this.vehicles.push(this.playerVehicle);
    this.playerVehicle.setNightLights?.(Boolean(this.track?.timeProfile?.isNight));
    this.timeSync?.setLocked(true);

    const fwd = this.playerVehicle.getForwardVector();
    this.camPos.copy(this.playerVehicle.position).addScaledVector(fwd, -9.5).add(new THREE.Vector3(0, 4.6, 0));
    this.camLook.copy(this.playerVehicle.position).addScaledVector(fwd, 7.0).add(new THREE.Vector3(0, 1.4, 0));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();

    this.raceTime = 0;
    this.finishCount = 0;
    this.countdownTimer = 3.0;
    this.lastCountdownNumber = 4;
    this.goBannerTimer = 0;
    this.track.setStartLights(0);

    this.state = STATE.COUNTDOWN;
    document.activeElement?.blur?.();
    this.sound.stopMenuMusic();
    this.ui.showScreen('hud');
    this.ui.setRaceModeBadge('⏱️ TIME TRIAL');
    this.ui.updateTouchControlsVisibility(this.settings.touchControls, this.controls.isTouchDevice());
    this.ui.showCountdown('');
    this.sound.startEngine();
    this._updateStandings();
    this.ui.updateHUD(this.playerVehicle, this.vehicles, this.activeRaceLaps, 0);
  }

  // --- Race & Championship Lifecycle ---

  startRace(battleMode = false, cupRaceContext = null) {
    this.isMultiplayer = false;
    this.mpConfig = null;
    this.ui.updatePingBadge(0, false);
    this.ui.setReconnectBanner('', false);
    this.activeCupRace = cupRaceContext || null;
    this.activeBossRival = null;
    this.isTimeTrial = false;
    this.pendingCupVictory = null;
    this.isBattleMode = cupRaceContext
      ? (cupRaceContext.raceDef.mode === 'battle' || cupRaceContext.raceDef.mode === 'boss')
      : Boolean(battleMode);
    this.activeRaceLaps = cupRaceContext ? cupRaceContext.raceDef.laps : this.settings.laps;

    this.sound.unlock();
    this.controls.resetAll();
    this._clearRaceVehicles();
    this.showcaseGroup.visible = false;

    const targetTrackId = cupRaceContext ? cupRaceContext.raceDef.trackId : this.settings.selectedTrackId;
    if (!this.track || this.track.config.id !== targetTrackId || this.track.timeOfDay !== (this.settings.selectedTimeOfDay || 'noon')) {
      this._loadTrackScene(targetTrackId);
    }

    // Spawn Battle Power-Up System (Item Boxes + Track Coins)
    this.powerupSystem = new BattlePowerupSystem(this.scene, this.track, this.isBattleMode);

    const quality = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.high;
    const diffPreset = cupRaceContext
      ? {
        speedScale: cupRaceContext.raceDef.aiScale,
        rubberBandMax: 0.08,
        cornerSlowdown: 0.90,
        reaction: 1.15,
        itemUseChance: 0.92
      }
      : (AI_DIFFICULTY_PRESETS[this.settings.difficulty] || AI_DIFFICULTY_PRESETS.hard);

    const playerKartCfg = getKartById(this.settings.selectedKartId);
    const playerPaint = PAINT_SWATCHES[this.settings.selectedPaintIndex]?.hex ?? null;
    const playerUpgrades = getKartUpgrades(this.progress, playerKartCfg.id);

    // Build 3 AI opponents (use persistent Championship roster in Career Cups!)
    const aiLineup = [];
    if (cupRaceContext?.roster) {
      const aiRoster = cupRaceContext.roster.filter((r) => !r.isPlayer);
      aiRoster.forEach((r) => {
        const cfg = getKartById(r.kartId);
        const rivalObj = r.rivalId ? getRivalById(r.rivalId) : (r.isBoss ? getRivalForCup(cupRaceContext.cup.id) : null);
        aiLineup.push({
          racerId: r.id,
          cfg,
          name: r.name,
          isBoss: Boolean(r.isBoss),
          rival: rivalObj,
          paintHex: r.paintHex ?? rivalObj?.paintHex ?? null,
          color: r.color || rivalObj?.color || '#00e5ff',
          upgrades: r.isBoss
            ? (rivalObj?.bossUpgrades || { engine: 1, turbo: 1, tires: 1, armor: 1 })
            : { engine: Math.min(2, Math.floor(cupRaceContext.cup.index / 2)), turbo: 0, tires: 0, armor: 0 }
        });
      });
    } else {
      const pool = KARTS.filter((k) => k.id !== playerKartCfg.id).sort(() => Math.random() - 0.5).slice(0, 3);
      const aiMinimapColors = ['#00e5ff', '#ffbe0b', '#c77dff'];
      pool.forEach((cfg, idx) => {
        aiLineup.push({
          racerId: `ai-${idx + 1}`,
          cfg,
          name: cfg.driver,
          isBoss: false,
          rival: null,
          paintHex: null,
          color: aiMinimapColors[idx],
          upgrades: null
        });
      });
    }

    aiLineup.forEach((entry, i) => {
      const slot = this.track.getStartGridSlot(i);
      const aiKart = new KartVehicle(entry.cfg, {
        isPlayer: false,
        isBoss: entry.isBoss,
        name: entry.name,
        paintHex: entry.paintHex,
        upgrades: entry.upgrades,
        castShadow: quality.shadows,
        minimapColor: entry.color
      });
      aiKart.racerId = entry.racerId;
      aiKart.placeAt(slot.position, slot.yaw, slot.trackIndex);
      this.scene.add(aiKart.mesh);
      this.vehicles.push(aiKart);
      this.aiControllers.push(new AIRacerController(aiKart, i, diffPreset, { isBoss: entry.isBoss, rival: entry.rival }));
    });

    const playerSlot = this.track.getStartGridSlot(3);
    this.playerVehicle = new KartVehicle(playerKartCfg, {
      isPlayer: true,
      name: playerKartCfg.driver,
      paintHex: playerPaint,
      skinId: this.settings.selectedSkinId || 'classic',
      upgrades: playerUpgrades,
      castShadow: quality.shadows,
      minimapColor: '#ff3b30'
    });
    this.playerVehicle.racerId = 'player';
    this.playerVehicle.placeAt(playerSlot.position, playerSlot.yaw, playerSlot.trackIndex);
    this.scene.add(this.playerVehicle.mesh);
    this.vehicles.push(this.playerVehicle);

    const isNightBoss = Boolean(this.track?.timeProfile?.isNight);
    for (const v of this.vehicles) v.setNightLights?.(isNightBoss);
    this.timeSync?.setLocked(true);

    // Snap camera behind player kart
    const fwd = this.playerVehicle.getForwardVector();
    this.camPos.copy(this.playerVehicle.position).addScaledVector(fwd, -9.5).add(new THREE.Vector3(0, 4.6, 0));
    this.camLook.copy(this.playerVehicle.position).addScaledVector(fwd, 7.0).add(new THREE.Vector3(0, 1.4, 0));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();

    this.raceTime = 0;
    this.finishCount = 0;
    this.countdownTimer = 3.0;
    this.lastCountdownNumber = 4;
    this.goBannerTimer = 0;
    this.track.setStartLights(0);

    const badgeLabel = cupRaceContext
      ? `🏆 ${cupRaceContext.cup.cupName.toUpperCase()} • R${cupRaceContext.raceIndex + 1}/${cupRaceContext.cup.races.length}`
      : (this.isBattleMode ? '⚡ BATTLE' : '');

    this.state = STATE.COUNTDOWN;
    document.activeElement?.blur?.();
    this.sound.stopMenuMusic();
    this.ui.showScreen('hud');
    this.ui.setRaceModeBadge(badgeLabel);
    this.ui.updateTouchControlsVisibility(this.settings.touchControls, this.controls.isTouchDevice());
    this.ui.showCountdown('');
    this.sound.startEngine();
    this._updateStandings();
    this.ui.updateHUD(this.playerVehicle, this.vehicles, this.activeRaceLaps, 0);
  }

  triggerPlayerPowerup() {
    if (this.state !== STATE.RACING || !this.playerVehicle || !this.powerupSystem) return;
    if (this.isMultiplayer && this.mp?.net) {
      if (!this.playerVehicle.heldPowerup) return;
      this.mp.net.requestUseItem();
      if (recordProgressionMetrics) {
        recordProgressionMetrics(this.progress, { powerups: 1 });
        saveProgress(this.progress);
      }
      return;
    }
    const used = this.powerupSystem.usePowerup(this.playerVehicle, this.vehicles, this._getPowerupCallbacks());
    if (used && recordProgressionMetrics) {
      recordProgressionMetrics(this.progress, { powerups: 1 });
      saveProgress(this.progress);
    }
  }

  // --- Online & Local Multiplayer (Up to 6 Players) ---

  startMultiplayerRace(raceMsg, reconnectSnap = null) {
    if (!raceMsg || !raceMsg.config || !Array.isArray(raceMsg.racers)) return;
    const cfg = raceMsg.config;
    const myId = this.mp?.net?.playerId;

    this.isMultiplayer = true;
    this.mpConfig = cfg;
    this.activeCupRace = null;
    this.activeBossRival = null;
    this.isTimeTrial = false;
    this.pendingCupVictory = null;
    this.isBattleMode = Boolean(cfg.battleMode);
    this.activeRaceLaps = cfg.laps || 3;
    this.mpSyncAccum = 0;

    this.sound.unlock();
    this.controls.resetAll();
    this._clearRaceVehicles();
    this.showcaseGroup.visible = false;

    // Load Host-synchronized Track + Time of Day & lock mid-race!
    this._loadTrackScene(cfg.trackId, cfg.timeOfDay || 'noon');
    this.timeSync?.setLocked(true);

    // Networked Battle Power-Up System (Server is authoritative for Item Boxes, Bananas & Foam!)
    this.powerupSystem = new BattlePowerupSystem(this.scene, this.track, this.isBattleMode, { networkedMode: true });
    if (Array.isArray(raceMsg.itemBoxes)) {
      this.powerupSystem.syncItemBoxes(raceMsg.itemBoxes);
    }
    if (reconnectSnap) {
      (reconnectSnap.hazards || []).forEach((h) => this.powerupSystem.spawnNetEntity(h));
      (reconnectSnap.projectiles || []).forEach((p) => this.powerupSystem.spawnNetEntity(p));
    }

    const quality = QUALITY_PRESETS[this.settings.quality] || QUALITY_PRESETS.high;
    const isNight = Boolean(this.track?.timeProfile?.isNight);
    this.remoteManager = new FKR.RemoteKartManager(this.scene, this.settings.quality);

    const totalPlayers = raceMsg.racers.length;
    for (const r of raceMsg.racers) {
      if (r.id === myId) {
        const kartCfg = getKartById(r.kartId);
        const paintSwatch = PAINT_SWATCHES[r.paintIndex];
        const upgrades = cfg.balancedStats ? null : getKartUpgrades(this.progress, kartCfg.id);
        this.playerVehicle = new KartVehicle(kartCfg, {
          isPlayer: true,
          name: r.name,
          paintHex: paintSwatch ? paintSwatch.hex : null,
          skinId: r.skinId || 'classic',
          upgrades,
          castShadow: quality.shadows,
          minimapColor: '#ff3b30'
        });
        this.playerVehicle.racerId = r.id;

        const slot = this.track.getStartGridSlot(r.slotIndex, totalPlayers);
        const initPos = reconnectSnap?.snapshot?.r?.find((x) => x.id === myId);
        if (initPos) {
          this.playerVehicle.placeAt(new THREE.Vector3(initPos.x, initPos.y, initPos.z), initPos.yaw, slot.trackIndex);
          this.playerVehicle.lap = initPos.lap || 1;
          this.playerVehicle.positionRank = initPos.rk || (r.slotIndex + 1);
        } else {
          this.playerVehicle.placeAt(slot.position, slot.yaw, slot.trackIndex);
          this.playerVehicle.positionRank = r.slotIndex + 1;
        }
        this.playerVehicle.setNightLights?.(isNight);
        this.scene.add(this.playerVehicle.mesh);
        this.vehicles.push(this.playerVehicle);
      } else {
        const remoteV = this.remoteManager.spawnRemoteRacer(r, this.track, isNight);
        this.vehicles.push(remoteV);
      }
    }

    if (reconnectSnap?.snapshot) {
      this.remoteManager.pushSnapshot(reconnectSnap.snapshot, myId);
    }

    // Snap camera behind player kart
    if (this.playerVehicle) {
      const fwd = this.playerVehicle.getForwardVector();
      this.camPos.copy(this.playerVehicle.position).addScaledVector(fwd, -9.5).add(new THREE.Vector3(0, 4.6, 0));
      this.camLook.copy(this.playerVehicle.position).addScaledVector(fwd, 7.0).add(new THREE.Vector3(0, 1.4, 0));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
    }

    const isAlreadyRacing = reconnectSnap && reconnectSnap.phase === 'RACING';
    this.raceTime = reconnectSnap ? (reconnectSnap.raceTime || 0) : 0;
    this.finishCount = 0;
    this.countdownTimer = isAlreadyRacing ? 0 : (raceMsg.countdownSec || 3.2);
    this.lastCountdownNumber = 4;
    this.goBannerTimer = 0;
    this.track.setStartLights(isAlreadyRacing ? 4 : 0);

    const modeTag = this.mp?.connectionMode === 'local' ? '📶 LOCAL LAN' : '🌍 ONLINE';
    const badgeLabel = `${modeTag} • ${totalPlayers}P${this.isBattleMode ? ' ⚡' : ''}`;

    this.state = isAlreadyRacing ? STATE.RACING : STATE.COUNTDOWN;
    document.activeElement?.blur?.();
    this.sound.stopMenuMusic();
    this.ui.showScreen('hud');
    this.ui.setRaceModeBadge(badgeLabel);
    this.ui.updatePingBadge(this.mp?.net?.rttMs || 12, true);
    this.ui.setReconnectBanner('', false);
    this.ui.updateTouchControlsVisibility(this.settings.touchControls, this.controls.isTouchDevice());
    this.ui.showCountdown('');
    this.sound.startEngine();
    if (this.playerVehicle) {
      this.ui.updateHUD(this.playerVehicle, this.vehicles, this.activeRaceLaps, this.raceTime);
    }
  }

  onMultiplayerSnapshot(snap) {
    if (!this.isMultiplayer || !snap) return;
    const myId = this.mp?.net?.playerId;

    // Sync server authoritative countdown & racing phase transition
    if (snap.ph === 'COUNTDOWN' && this.state === STATE.COUNTDOWN) {
      this.countdownTimer = snap.cd;
      const num = Math.ceil(snap.cd);
      if (num !== this.lastCountdownNumber && num >= 1 && num <= 3) {
        this.lastCountdownNumber = num;
        this.ui.showCountdown(String(num));
        this.track?.setStartLights(4 - num);
        this.sound.playCountdown(false);
      }
    } else if (snap.ph === 'RACING' && this.state === STATE.COUNTDOWN) {
      this.state = STATE.RACING;
      this.goBannerTimer = 0.95;
      this.track?.setStartLights(4);
      this.ui.showCountdown('GO!');
      this.sound.playCountdown(true);
    }

    if (typeof snap.t === 'number') {
      this.raceTime = snap.t;
    }

    // Update remote karts interpolation buffer
    this.remoteManager?.pushSnapshot(snap, myId);

    // Update authoritative Foam projectiles
    if (this.powerupSystem && Array.isArray(snap.pr)) {
      this.powerupSystem.updateNetProjectiles(snap.pr);
    }

    // Sync local player's authoritative rank, lap & finish state from server
    if (this.playerVehicle && Array.isArray(snap.r)) {
      const me = snap.r.find((x) => x.id === myId);
      if (me) {
        this.playerVehicle.positionRank = me.rk || this.playerVehicle.positionRank;
        this.playerVehicle.lap = me.lap || this.playerVehicle.lap;
        if (me.fin && !this.playerVehicle.finished) {
          this.playerVehicle.finished = true;
          this.playerVehicle.finishTime = this.raceTime;
          this.ui.showLapBanner('🏁 FINISH! Menunggu pembalap lain...');
        }
      }
    }
  }

  onMultiplayerCorrection(msg) {
    if (!this.isMultiplayer || !this.playerVehicle || !msg) return;
    this.playerVehicle.position.set(msg.x, msg.y, msg.z);
    if (Number.isFinite(msg.yaw)) this.playerVehicle.yaw = msg.yaw;
    if (Number.isFinite(msg.speed)) this.playerVehicle.speed = msg.speed;
  }

  onMultiplayerItemBox(msg) {
    if (!this.isMultiplayer || !this.powerupSystem) return;
    this.powerupSystem.setItemBoxActive(msg.boxId, msg.active);
  }

  onMultiplayerItemGranted(msg) {
    if (!this.isMultiplayer || !this.playerVehicle) return;
    this.playerVehicle.heldPowerup = msg.powerupId;
    this.sound.playItemPickup();
    const def = FKR.POWERUPS?.[msg.powerupId];
    if (def) this.ui.showBattleToast(`${def.icon} Dapat ${def.name}!`);
  }

  onMultiplayerItemEffect(msg) {
    if (!this.isMultiplayer || !this.playerVehicle) return;
    const myId = this.mp?.net?.playerId;
    const isMe = msg.userId === myId;
    if (msg.kind === 'turbo' && isMe) {
      this.playerVehicle.heldPowerup = null;
      this.playerVehicle.boostTimer = Math.max(this.playerVehicle.boostTimer, msg.duration || 2.1);
      this.sound.playBoost();
      this.ui.showBattleToast('🚀 TURBO BOOST!');
    } else if (msg.kind === 'shield' && isMe) {
      this.playerVehicle.heldPowerup = null;
      this.playerVehicle.shieldTimer = msg.duration || 5.5;
      this.sound.playShield();
      this.ui.showBattleToast('🫧 BUBBLE SHIELD AKTIF!');
    } else if (msg.kind === 'magnet' && isMe) {
      this.playerVehicle.heldPowerup = null;
      this.playerVehicle.magnetTimer = msg.duration || 6.0;
      this.sound.playMagnet();
      this.ui.showBattleToast('🧲 MAGNET COIN AKTIF!');
    } else if (msg.kind === 'paint') {
      if (isMe) {
        this.playerVehicle.heldPowerup = null;
        this.sound.playPaintSplash();
        this.ui.showBattleToast('🎨 PAINT SPLASH dikirim ke lawan!');
      } else if (Array.isArray(msg.hitIds) && msg.hitIds.includes(myId)) {
        this.playerVehicle.paintSplashTimer = msg.duration || 2.8;
        this.sound.playPaintSplash();
        this.ui.showBattleToast('🎨 Terkena Paint Splash!');
      }
    }
  }

  onMultiplayerItemHit(msg) {
    if (!this.isMultiplayer || !this.playerVehicle) return;
    const myId = this.mp?.net?.playerId;
    if (msg.targetId !== myId) return;
    if (msg.shielded) {
      this.playerVehicle.shieldTimer = 0;
      this.sound.playShieldPop();
      this.ui.showBattleToast('🫧 Bubble Shield menahan serangan!');
    } else if (msg.kind === 'banana') {
      this.playerVehicle.applyBattleEffect('banana', FKR.POWERUPS.banana.duration);
      this.sound.playBananaSlip();
      this.ui.showBattleToast('🍌 Terpeleset Banana Trap!');
    } else if (msg.kind === 'foam') {
      this.playerVehicle.applyBattleEffect('foam', FKR.POWERUPS.foam.duration);
      this.sound.playFoamHit();
      this.ui.showBattleToast('⚪ Terkena Foam Launcher!');
    }
  }

  onMultiplayerEntitySpawn(msg) {
    if (!this.isMultiplayer || !this.powerupSystem || !msg.entity) return;
    this.powerupSystem.spawnNetEntity(msg.entity);
    const myId = this.mp?.net?.playerId;
    if (msg.entity.ownerId === myId && this.playerVehicle) {
      this.playerVehicle.heldPowerup = null;
      if (msg.entity.type === 'banana') {
        this.sound.playBananaDrop();
        this.ui.showBattleToast('🍌 Banana Trap dijatuhkan!');
      } else {
        this.sound.playFoamShoot();
        this.ui.showBattleToast('⚪ Foam Launcher ditembakkan!');
      }
    }
  }

  onMultiplayerEntityRemove(msg) {
    if (!this.isMultiplayer || !this.powerupSystem) return;
    this.powerupSystem.removeNetEntity(msg.id);
  }

  onMultiplayerKartBump(msg) {
    if (!this.isMultiplayer || !this.playerVehicle) return;
    const myId = this.mp?.net?.playerId;
    if (msg.aId === myId || msg.bId === myId) {
      const sign = msg.aId === myId ? -1 : 1;
      const push = Math.min(1.2, msg.push || 0.4);
      this.playerVehicle.position.x += msg.nx * push * sign;
      this.playerVehicle.position.z += msg.nz * push * sign;
      if (this.bumpSoundCooldown <= 0) {
        this.sound.playBump();
        this.bumpSoundCooldown = 0.25;
      }
    }
  }

  onMultiplayerLapComplete(msg) {
    if (!this.isMultiplayer || !this.playerVehicle) return;
    const myId = this.mp?.net?.playerId;
    if (msg.racerId !== myId) return;
    const isFinal = msg.lap >= msg.totalLaps;
    this.sound.playLap(isFinal);
    this.ui.showLapBanner(isFinal ? 'FINAL LAP!' : `LAP ${msg.lap} / ${msg.totalLaps}`);
  }

  onMultiplayerRaceResults(msg) {
    if (!this.isMultiplayer || !msg || !Array.isArray(msg.standings)) return;
    const myId = this.mp?.net?.playerId;
    const myEntry = msg.standings.find((s) => s.id === myId) || msg.standings[0];

    this.state = STATE.FINISHED;
    this.controls.resetAll();
    this.sound.stopEngine();

    const rank = myEntry ? myEntry.rank : 1;
    const rewardCoins = myEntry ? myEntry.rewardCoins : 50;
    const rewardXp = myEntry ? myEntry.rewardXp : 30;
    const trackCoins = this.playerVehicle ? (this.playerVehicle.coinsCollected || 0) * 5 : 0;
    const totalCoinsEarned = rewardCoins + trackCoins;

    this.progress.coins = (this.progress.coins || 0) + totalCoinsEarned;
    const xpRes = addXpToProgress ? addXpToProgress(this.progress, rewardXp) : { leveledUp: false, newLevel: 1 };
    if (recordProgressionMetrics) {
      recordProgressionMetrics(this.progress, {
        races: 1,
        wins: rank === 1 ? 1 : 0,
        trackCoins: this.playerVehicle?.coinsCollected || 0
      });
    }
    saveProgress(this.progress);

    this.sound.playFinish(rank);
    if (xpRes?.leveledUp) {
      setTimeout(() => this.sound.playLevelUp(), 850);
    }

    if (this.playerVehicle) {
      this.playerVehicle.positionRank = rank;
      this.playerVehicle.finishTime = myEntry?.finishTime ?? this.raceTime;
      this.playerVehicle.bestLapTime = myEntry?.bestLapTime ?? null;
    }

    const trackName = getTrackById(this.mpConfig?.trackId || this.settings.selectedTrackId).name;
    const modeLabel = this.mp?.connectionMode === 'local' ? 'Local LAN' : 'Online';
    const subtitle = `${trackName} — Multiplayer ${modeLabel} (${msg.standings.length} Pemain)`;

    this.ui.showResults(
      this.playerVehicle || { positionRank: rank, finishTime: this.raceTime, bestLapTime: null },
      msg.standings.map((s) => ({
        name: s.name + (s.isBot ? ' (AI)' : ''),
        kartName: getKartById(s.kartId).name,
        isPlayer: s.id === myId,
        finished: s.finished,
        finishTime: s.finishTime,
        lap: this.activeRaceLaps,
        totalLaps: this.activeRaceLaps
      })),
      subtitle,
      {
        positionCoins: rewardCoins,
        trackCoins,
        battleBonus: 0,
        raceXp: rewardXp,
        totalEarned: totalCoinsEarned,
        leveledUp: Boolean(xpRes?.leveledUp),
        newLevel: xpRes?.newLevel || this.progress.level,
        isTimeTrial: false
      },
      this.progress.coins,
      null,
      null
    );

    const raceAgainBtn = document.getElementById('btn-race-again');
    if (raceAgainBtn) {
      raceAgainBtn.textContent = '🏁 KEMBALI KE LOBBY';
    }
  }

  _getPowerupCallbacks() {
    return {
      onBoost: (v) => {
        if (v.isPlayer) this.sound.playBoost();
      },
      onShield: (v) => {
        if (v.isPlayer) this.sound.playShield();
      },
      onMagnet: (v) => {
        if (v.isPlayer) this.sound.playMagnet();
      },
      onDropBanana: (v) => {
        if (v.isPlayer) this.sound.playClick();
      },
      onFoamLaunch: (v) => {
        if (v.isPlayer) this.sound.playFoamLaunch();
      },
      onFoamHit: (target, attacker) => {
        this.particles.burst(target.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xe0f7ff, 8);
        if (target.isPlayer || attacker?.isPlayer) this.sound.playFoamHit();
        if (target.isPlayer) this.ui.showBattleToast(`⚪ Kamu terkena Foam Launcher dari ${attacker?.name || 'AI'}!`);
        else if (attacker?.isPlayer) this.ui.showBattleToast(`🎯 Foam Launcher mengenai ${target.name}!`);
      },
      onBananaHit: (target, owner) => {
        this.particles.burst(target.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xfacc15, 8);
        if (target.isPlayer || owner?.isPlayer) this.sound.playBananaSlip();
        if (target.isPlayer) this.ui.showBattleToast('🍌 Terpeleset Banana Trap!');
        else if (owner?.isPlayer) this.ui.showBattleToast(`🍌 ${target.name} terpeleset perangkap pisangmu!`);
      },
      onPaintLaunch: (v) => {
        if (v.isPlayer) this.sound.playPaintSplash();
      },
      onPaintHit: (target, attacker) => {
        if (target.isPlayer) {
          this.sound.playPaintSplash();
          this.ui.showBattleToast(`🎨 ${attacker?.name || 'AI'} menyemprotkan Paint Splash!`);
        } else if (attacker?.isPlayer) {
          this.ui.showBattleToast(`🎨 Paint Splash mengenai ${target.name}!`);
        }
      },
      onShieldBlock: (target) => {
        this.particles.burst(target.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x60a5fa, 8);
        if (target.isPlayer) {
          this.sound.playShieldPop();
          this.ui.showBattleToast('🫧 Bubble Shield menahan serangan!');
        }
      },
      onItemPickup: (v, def, pos) => {
        this.particles.burst(pos, def ? def.accentHex : 0xffbe0b, 7);
        if (v.isPlayer) {
          this.sound.playItemPickup();
          if (def) this.ui.showBattleToast(`${def.icon} Dapat ${def.name}! Tekan [E]`);
        }
      },
      onCoinPickup: (v, pos) => {
        if (v.isPlayer) {
          this.sound.playCoin();
          this.particles.burst(pos, 0xffd700, 4);
        }
      },
      onNotify: (user, msg) => {
        if (user.isPlayer) this.ui.showBattleToast(msg);
      }
    };
  }

  togglePause() {
    if (this.state === STATE.RACING || this.state === STATE.COUNTDOWN) {
      this.prevStateBeforePause = this.state;
      this.state = STATE.PAUSED;
      this.controls.resetAll();
      this.sound.stopEngine();
      this.ui.setPauseVisible(true);
    } else if (this.state === STATE.PAUSED) {
      document.activeElement?.blur?.();
      this.state = this.prevStateBeforePause;
      this.ui.setPauseVisible(false);
      this.sound.startEngine();
      this.lastFrameTime = performance.now();
    }
  }

  // --- Simulation Helpers ---

  _resolveKartCollisions() {
    const minDist = 2.48;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < this.vehicles.length; i++) {
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const a = this.vehicles[i];
        const b = this.vehicles[j];
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDistSq && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          const nx = dx / dist;
          const nz = dz / dist;

          // Higher durability (Heavy karts / Armor upgrades) gets pushed less during collisions!
          const durA = a.effectivePhysics?.durabilityFactor ?? 0.75;
          const durB = b.effectivePhysics?.durabilityFactor ?? 0.75;
          const totalDur = durA + durB;
          const pushA = overlap * (durB / totalDur);
          const pushB = overlap * (durA / totalDur);

          a.position.x -= nx * pushA;
          a.position.z -= nz * pushA;
          b.position.x += nx * pushB;
          b.position.z += nz * pushB;

          const avgSpeed = (a.speed + b.speed) * 0.5;
          a.speed = THREE.MathUtils.lerp(a.speed, avgSpeed, 0.22 * (1.15 - durA * 0.35));
          b.speed = THREE.MathUtils.lerp(b.speed, avgSpeed, 0.22 * (1.15 - durB * 0.35));

          if ((a.isPlayer || b.isPlayer) && this.bumpSoundCooldown <= 0) {
            this.sound.playBump();
            this.bumpSoundCooldown = 0.28;
            const mid = a.position.clone().lerp(b.position, 0.5).add(new THREE.Vector3(0, 0.85, 0));
            this.particles.burst(mid, 0xffd166, 9, 0.72);
          }
        }
      }
    }
  }

  _updateStandings() {
    const totalLaps = this.activeRaceLaps || this.settings.laps;
    const sorted = [...this.vehicles].sort((a, b) => b.getRaceScore(totalLaps) - a.getRaceScore(totalLaps));
    sorted.forEach((v, idx) => { v.positionRank = idx + 1; });
    return sorted;
  }

  _emitVehicleParticles(dt) {
    if (!this.particles.enabled) return;
    this.particleEmitTimer -= dt;
    if (this.particleEmitTimer > 0) return;
    this.particleEmitTimer = 0.036;

    const theme = this.track?.theme || 'beach';
    const themeDustColor = {
      beach: 0xe8c47a,
      jungle: 0x5c4b3b,
      desert: 0xd98a4e,
      snow: 0xf0f9ff,
      volcano: 0x5c555c,
      skyfall: 0x86efac
    }[theme] || 0xe8c47a;

    for (const v of this.vehicles) {
      if (v.isAirborne || Math.abs(v.speed) < 8) continue;
      const fwd = v.getForwardVector();
      const right = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw));
      const zone = v.surfaceZoneType;

      // 1. Surface-specific tire spray (Water splashes, Mud, Sand, Snow Powder, Volcanic Hot Sparks!)
      if (zone === 'wet') {
        for (const side of [-0.95, 0.95]) {
          const pos = v.position.clone().addScaledVector(fwd, -1.2).addScaledVector(right, side).add(new THREE.Vector3(0, 0.25, 0));
          const vel = right.clone().multiplyScalar(side * (2.2 + Math.random() * 1.8)).add(new THREE.Vector3(0, 3.2 + Math.random() * 2.0, 0));
          this.particles.emit(pos, vel, Math.random() > 0.35 ? 0x7dd3fc : 0xffffff, 0.34, 0.65, -10.5);
        }
      } else if (zone === 'mud') {
        const side = Math.random() > 0.5 ? 0.9 : -0.9;
        const pos = v.position.clone().addScaledVector(fwd, -1.3).addScaledVector(right, side).add(new THREE.Vector3(0, 0.22, 0));
        const vel = new THREE.Vector3((Math.random() - 0.5) * 2.4, 2.4 + Math.random() * 1.6, (Math.random() - 0.5) * 2.4);
        this.particles.emit(pos, vel, 0x5c3d28, 0.38, 0.78, -8.5);
      } else if (zone === 'sand' || v.offRoad) {
        const pos = v.position.clone().addScaledVector(fwd, -1.5).addScaledVector(right, (Math.random() - 0.5) * 1.5).add(new THREE.Vector3(0, 0.28, 0));
        const vel = new THREE.Vector3((Math.random() - 0.5) * 2.8, 1.8 + Math.random() * 1.6, (Math.random() - 0.5) * 2.8);
        this.particles.emit(pos, vel, zone === 'sand' ? 0xe9b468 : themeDustColor, 0.44, 0.95, -2.5);
      } else if (zone === 'ice' || (theme === 'snow' && Math.abs(v.speed) > 26 && Math.random() < 0.45)) {
        const side = Math.random() > 0.5 ? 0.9 : -0.9;
        const pos = v.position.clone().addScaledVector(fwd, -1.3).addScaledVector(right, side).add(new THREE.Vector3(0, 0.22, 0));
        const vel = new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.4 + Math.random() * 1.2, (Math.random() - 0.5) * 2.2);
        this.particles.emit(pos, vel, 0xe0f2fe, 0.36, 0.72, -3.5);
      } else if (zone === 'hot') {
        const pos = v.position.clone().addScaledVector(fwd, -1.4).addScaledVector(right, (Math.random() - 0.5) * 1.6).add(new THREE.Vector3(0, 0.22, 0));
        const vel = new THREE.Vector3((Math.random() - 0.5) * 2.6, 2.6 + Math.random() * 2.0, (Math.random() - 0.5) * 2.6);
        this.particles.emit(pos, vel, Math.random() > 0.4 ? 0xff7b00 : 0xffe047, 0.32, 0.52, -4.5);
      }

      // 2. Drift Tire Smoke & Charging Mini-Turbo Sparks
      if (v.isDrifting) {
        for (const side of [-0.95, 0.95]) {
          const pos = v.position.clone()
            .addScaledVector(fwd, -1.3)
            .addScaledVector(right, side)
            .add(new THREE.Vector3(0, 0.22, 0));
          const vel = new THREE.Vector3((Math.random() - 0.5) * 2.0, 1.3 + Math.random() * 1.2, (Math.random() - 0.5) * 2.0);
          const col = v.driftCharge >= 1.15 ? 0x00f5ff : (v.driftCharge >= 0.62 ? 0xffbe0b : 0xf1f5f9);
          const sz = v.driftCharge >= 0.62 ? 0.68 : 0.92;
          this.particles.emit(pos, vel, col, 0.38, sz, -1.2);
        }
      }

      // 3. Enhanced Dual-Tone Turbo Boost Afterburner Trail!
      if (v.boostTimer > 0) {
        for (const side of [-0.42, 0.42]) {
          const pos = v.position.clone()
            .addScaledVector(fwd, -1.95)
            .addScaledVector(right, side)
            .add(new THREE.Vector3(0, 0.78, 0));
          const vel = fwd.clone().multiplyScalar(-7.5).add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.4 + Math.random() * 0.8, (Math.random() - 0.5) * 1.4));
          const col = Math.random() > 0.42 ? 0x00f5ff : 0xffe047;
          this.particles.emit(pos, vel, col, 0.28, 0.78, 0.4);
        }
      }
    }
  }

  _updateCamera(dt) {
    if (
      this.state === STATE.MENU ||
      this.state === STATE.CAREER ||
      this.state === STATE.MISSIONS ||
      this.state === STATE.TRACKS ||
      this.state === STATE.SETTINGS ||
      this.state === STATE.ABOUT
    ) {
      this.menuOrbitAngle += dt * 0.26;
      const center = this.showcaseGroup.position;
      const radius = 12.5;
      const desiredPos = new THREE.Vector3(
        center.x + Math.cos(this.menuOrbitAngle) * radius,
        center.y + 4.4,
        center.z + Math.sin(this.menuOrbitAngle) * radius
      );
      const desiredLook = new THREE.Vector3(center.x, center.y + 1.1, center.z);
      const smooth = 1 - Math.exp(-3.5 * dt);
      this.camPos.lerp(desiredPos, smooth);
      this.camLook.lerp(desiredLook, smooth);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.state === STATE.GARAGE) {
      if (this.garageAutoRotate) {
        this.garageManualYaw += dt * 0.55;
      }
      if (this.showcaseKartRoot) {
        this.showcaseKartRoot.rotation.y = this.garageManualYaw;
      }
      const center = this.showcaseGroup.position;
      const desiredPos = new THREE.Vector3(center.x - 4.15, center.y + 2.28, center.z + 5.15);
      const desiredLook = new THREE.Vector3(center.x + 1.15, center.y + 0.96, center.z);
      const smooth = 1 - Math.exp(-5.0 * dt);
      this.camPos.lerp(desiredPos, smooth);
      this.camLook.lerp(desiredLook, smooth);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (!this.playerVehicle) return;

    if (this.state === STATE.FINISHED) {
      this.menuOrbitAngle += dt * 0.55;
      const p = this.playerVehicle.position;
      const desiredPos = new THREE.Vector3(
        p.x + Math.cos(this.menuOrbitAngle) * 8.6,
        p.y + 3.4,
        p.z + Math.sin(this.menuOrbitAngle) * 8.6
      );
      const smooth = 1 - Math.exp(-4.5 * dt);
      this.camPos.lerp(desiredPos, smooth);
      this.camLook.lerp(new THREE.Vector3(p.x, p.y + 1.2, p.z), smooth);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    // Smooth third-person 3D elevation-aware follow camera (handles steep climbs, drops, banked turns & Final Jump!)
    const pv = this.playerVehicle;
    const fwd = pv.getForwardVector();
    const right = new THREE.Vector3(Math.cos(pv.yaw), 0, -Math.sin(pv.yaw));
    const boosting = pv.boostTimer > 0;
    const pitch = pv.roadPitchVisual || 0;
    const airborne = Boolean(pv.isAirborne);

    const backDist = (boosting ? 8.85 : 7.65) + (airborne ? 1.65 : 0);
    // Lift camera slightly higher on steep descents (THE DROP) & jumps so road ahead is panoramic & never clips!
    const slopeCamLift = pitch < 0 ? (-pitch * 4.5) : (-pitch * 1.4);
    const height = Math.max(2.9, (boosting ? 3.95 : 3.65) + slopeCamLift + (airborne ? 0.85 : 0));
    const lateralLead = pv.steerVisual * 1.1;

    const desiredPos = new THREE.Vector3()
      .copy(pv.position)
      .addScaledVector(fwd, -backDist)
      .addScaledVector(right, -lateralLead * 0.45)
      .add(new THREE.Vector3(0, height, 0));

    // Anti-clipping floor/road safety clamp so camera NEVER dips below sloped road, bridge deck, or valley floor!
    if (this.track) {
      const camQ = this.track.queryPosition(desiredPos, pv.trackIndex);
      if (Math.abs(camQ.signedLateral) < this.track.config.roadWidth * 0.72) {
        desiredPos.y = Math.max(desiredPos.y, camQ.roadY + 2.35);
      }
      desiredPos.y = Math.max(desiredPos.y, 1.8);
    }

    const lookYOffset = 1.55 + Math.sin(pitch) * 7.8;
    const desiredLook = new THREE.Vector3()
      .copy(pv.position)
      .addScaledVector(fwd, 7.8)
      .addScaledVector(right, lateralLead)
      .add(new THREE.Vector3(0, lookYOffset, 0));

    const posAlpha = 1 - Math.exp(-7.5 * dt);
    const lookAlpha = 1 - Math.exp(-10.5 * dt);
    this.camPos.lerp(desiredPos, posAlpha);
    this.camLook.lerp(desiredLook, lookAlpha);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    const targetFov = airborne ? 74 : (boosting ? 72 : (62 + Math.min(5, (Math.abs(pv.speed) / 60) * 5)));
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  _awardRaceCoinsAndSave(player, sortedStandings) {
    const posCoins = this.isTimeTrial ? 75 : (RACE_REWARDS.positions[player.positionRank] || 40);
    const trackCoins = player.coinsCollected * RACE_REWARDS.coinPickupValue;
    const battleBonus = this.isBattleMode ? RACE_REWARDS.battleModeBonus + player.battleHits * 5 : 0;
    const raceXp = this.isTimeTrial ? 55 : ({ 1: 60, 2: 45, 3: 30, 4: 20 }[player.positionRank] || 20);

    const totalEarned = posCoins + trackCoins + battleBonus;
    this.progress.coins += totalEarned;
    const xpRes = addXpToProgress(this.progress, raceXp);
    if (xpRes?.leveledUp) this.progress.coins += 50;
    this.progress.totalRaces += 1;
    if (!this.isTimeTrial && player.positionRank === 1) this.progress.totalWins += 1;

    if (recordProgressionMetrics) {
      recordProgressionMetrics(this.progress, {
        wins: (!this.isTimeTrial && player.positionRank === 1) ? 1 : 0,
        coins: player.coinsCollected,
        timeTrials: this.isTimeTrial ? 1 : 0,
        rivals: (this.activeBossRival && player.positionRank === 1) ? 1 : 0
      });
    }

    const trackId = this.activeBossRival
      ? this.activeBossRival.trackId
      : (this.activeCupRace ? this.activeCupRace.raceDef.trackId : this.settings.selectedTrackId);
    const prevBest = this.progress.bestTimes[trackId];
    if (player.finishTime && (!prevBest || player.finishTime < prevBest)) {
      this.progress.bestTimes[trackId] = player.finishTime;
    }

    let cupRaceOutcome = null;
    let bossOutcome = null;

    if (this.activeBossRival) {
      bossOutcome = recordRivalBossResult(
        this.activeBossRival.id,
        player.positionRank === 1,
        player.finishTime,
        this.progress
      );
    } else if (this.activeCupRace && this.progress.championship?.activeRun) {
      const activeRun = this.progress.championship.activeRun;
      const raceResults = sortedStandings.map((v, idx) => ({
        racerId: v.racerId,
        rank: idx + 1,
        time: v.finishTime
      }));
      const trackName = getTrackById(trackId).name;
      cupRaceOutcome = recordChampionshipRaceResult(activeRun, raceResults, trackName);

      if (cupRaceOutcome?.isCupComplete) {
        this.pendingCupVictory = finalizeChampionship(activeRun, this.progress);
      }
    }

    saveProgress(this.progress);
    this.ui.updateCoinsDisplay(this.progress.coins);

    return {
      reward: {
        positionCoins: posCoins,
        trackCoins,
        battleBonus,
        raceXp,
        totalEarned,
        leveledUp: Boolean(xpRes?.leveledUp),
        newLevel: xpRes?.newLevel || this.progress.level,
        isTimeTrial: Boolean(this.isTimeTrial)
      },
      cupRaceOutcome,
      bossOutcome
    };
  }

  _updateRace(dt) {
    if (this.bumpSoundCooldown > 0) this.bumpSoundCooldown -= dt;

    if (this.state === STATE.COUNTDOWN) {
      if (this.isMultiplayer) {
        this.remoteManager?.update(dt);
        this.sound.updateEngine(0.15, false, false);
        return;
      }
      this.countdownTimer -= dt;
      const num = Math.ceil(this.countdownTimer);
      if (num !== this.lastCountdownNumber && num >= 1 && num <= 3) {
        this.lastCountdownNumber = num;
        this.ui.showCountdown(String(num));
        this.track.setStartLights(4 - num);
        this.sound.playCountdown(false);
      }

      if (this.countdownTimer <= 0) {
        this.state = STATE.RACING;
        this.goBannerTimer = 0.95;
        this.track.setStartLights(4);
        this.ui.showCountdown('GO!');
        this.sound.playCountdown(true);
      }

      this.sound.updateEngine(0.15, false, false);
      return;
    }

    if (this.goBannerTimer > 0) {
      this.goBannerTimer -= dt;
      if (this.goBannerTimer <= 0) this.ui.showCountdown('');
    }

    if (this.state === STATE.RACING && !this.isMultiplayer) {
      this.raceTime += dt;
    }

    const totalLaps = this.activeRaceLaps || this.settings.laps;
    const powerupCbs = this._getPowerupCallbacks();

    // Multiplayer Mode: Client-side 60 FPS prediction + 20 Hz server state sync + interpolated remote karts!
    if (this.isMultiplayer) {
      const playerInput = (this.state === STATE.FINISHED || this.playerVehicle?.finished)
        ? { up: false, down: false, left: false, right: false, drift: false }
        : this.controls.getInput();

      if (this.playerVehicle) {
        // Server is authoritative for laps & finish; pass totalLaps=99 locally so client never finishes early!
        this.playerVehicle.update(dt, playerInput, this.track, {
          canDrive: true,
          raceTime: this.raceTime,
          totalLaps: 99,
          onBoost: () => this.sound.playBoost(),
          onJumpLaunch: (vehicle, jumpZone) => {
            this.particles.burst(vehicle.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0x00f5d4, 14);
            this.sound.playBoost();
            this.ui.showLapBanner(`🚀 ${jumpZone?.name || 'SKYFALL JUMP'}!`);
          },
          onJumpLand: (vehicle) => {
            this.particles.burst(vehicle.position.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xffe047, 10);
            this.sound.playBump();
          }
        });
      }

      this.remoteManager?.update(dt);

      if (this.powerupSystem) {
        this.powerupSystem.update(dt, this.playerVehicle ? [this.playerVehicle] : [], powerupCbs);
      }

      if (this.track && this.state === STATE.RACING && this.playerVehicle) {
        this.track.checkDynamicInteractions(this.playerVehicle, dt, {
          onBonusCoin: (v, pos) => {
            this.sound.playCoin();
            this.particles.burst(pos, 0xffe047, 5);
          },
          onBoost: () => this.sound.playBoost(),
          onShieldBlock: (v) => {
            this.particles.burst(v.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x60a5fa, 8);
            this.sound.playShieldPop();
            this.ui.showBattleToast('🫧 Bubble Shield menahan rintangan!');
          },
          onObstacleHit: (v, pos) => {
            this.particles.burst(pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xff9f1c, 7);
            this.sound.playObstacleBump();
          }
        });
      }

      // Send local vehicle kinematic state to server at 20 Hz!
      this.mpSyncAccum += dt;
      if (this.mpSyncAccum >= 0.05 && this.state === STATE.RACING && this.playerVehicle) {
        this.mpSyncAccum = 0;
        this.mp?.net?.sendRaceState(this.playerVehicle, playerInput);
      }

      this._emitVehicleParticles(dt);

      if (this.state === STATE.RACING && this.playerVehicle) {
        const spdRatio = Math.abs(this.playerVehicle.speed) / this.playerVehicle.effectivePhysics.maxSpeed;
        this.sound.updateEngine(spdRatio, this.playerVehicle.isDrifting, this.playerVehicle.boostTimer > 0);
        this.ui.updateHUD(this.playerVehicle, this.vehicles, totalLaps, this.raceTime, this.track?.activeTrackEvent || null);
      }
      return;
    }

    const raceCtxBase = {
      canDrive: true,
      raceTime: this.raceTime,
      totalLaps,
      onLapComplete: (vehicle) => {
        if (vehicle.isPlayer) {
          const isFinal = vehicle.lap === totalLaps;
          this.sound.playLap(isFinal);
          this.ui.showLapBanner(isFinal ? 'FINAL LAP!' : `LAP ${vehicle.lap} / ${totalLaps}`);
        }
      },
      onSecretShortcutFound: (vehicle) => {
        this.sound.playSecretFound();
        this.particles.burst(vehicle.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x00f5d4, 12);
        if (recordProgressionMetrics) {
          recordProgressionMetrics(this.progress, { shortcuts: 1 });
          saveProgress(this.progress);
        }
        const scName = this.track?.config?.shortcut?.name || 'Jalan Rahasia';
        this.ui.showLapBanner(`✨ ${scName.toUpperCase()}! +25 🪙`);
      },
      onJumpLaunch: (vehicle, jumpZone) => {
        this.particles.burst(vehicle.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0x00f5d4, 14);
        if (vehicle.isPlayer) {
          this.sound.playBoost();
          this.ui.showLapBanner(`🚀 ${jumpZone?.name || 'SKYFALL JUMP'}!`);
        }
      },
      onJumpLand: (vehicle) => {
        this.particles.burst(vehicle.position.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xffe047, 10);
        if (vehicle.isPlayer) {
          this.sound.playBump();
        }
      },
      onFinish: (vehicle) => {
        this.finishCount += 1;
        vehicle.finishOrder = this.finishCount;
        if (vehicle.isPlayer && this.state === STATE.RACING) {
          this.state = STATE.FINISHED;
          this.controls.resetAll();
          const standings = this._updateStandings();
          const { reward, cupRaceOutcome, bossOutcome } = this._awardRaceCoinsAndSave(vehicle, standings);
          this.sound.playFinish(vehicle.positionRank);
          if (reward?.leveledUp) {
            setTimeout(() => this.sound.playLevelUp(), 850);
          }
          this.sound.stopEngine();

          this.playerAutopilot = new AIRacerController(this.playerVehicle, 1, AI_DIFFICULTY_PRESETS.easy);

          const activeTrackId = this.activeBossRival
            ? this.activeBossRival.trackId
            : (this.activeCupRace ? this.activeCupRace.raceDef.trackId : this.settings.selectedTrackId);
          const trackName = getTrackById(activeTrackId).name;
          const subtitle = this.activeBossRival
            ? `Boss Race vs ${this.activeBossRival.name} (${trackName})`
            : (this.activeCupRace
              ? `${this.activeCupRace.cup.cupName} — ${this.activeCupRace.raceDef.name} (${trackName})`
              : (this.isTimeTrial
                ? `${trackName} (Time Trial)`
                : (this.isBattleMode ? `${trackName} (Battle Mode)` : trackName)));

          this.ui.showResults(
            this.playerVehicle,
            standings.map((v) => ({
              name: v.name,
              kartName: v.kartName,
              isPlayer: v.isPlayer,
              finished: v.finished,
              finishTime: v.finishTime,
              lap: v.lap,
              totalLaps
            })),
            subtitle,
            reward,
            this.progress.coins,
            cupRaceOutcome,
            bossOutcome
          );
        }
      }
    };

    // Update Player
    const playerInput = this.state === STATE.FINISHED && this.playerAutopilot
      ? this.playerAutopilot.computeInput(dt, this.track, this.vehicles, this.playerVehicle, totalLaps, null)
      : this.controls.getInput();

    this.playerVehicle.update(dt, playerInput, this.track, {
      ...raceCtxBase,
      onBoost: () => this.sound.playBoost()
    });

    // Update 3 AI Opponents + AI Tactical Power-Up Usage
    for (const ai of this.aiControllers) {
      const aiInput = ai.computeInput(dt, this.track, this.vehicles, this.playerVehicle, totalLaps, this.powerupSystem);
      if (aiInput.usePowerup && this.powerupSystem && this.state === STATE.RACING) {
        this.powerupSystem.usePowerup(ai.vehicle, this.vehicles, powerupCbs);
      }
      ai.vehicle.update(dt, aiInput, this.track, {
        ...raceCtxBase,
        onBoost: null
      });
    }

    // Update Battle Power-Ups, Item Boxes, Track Coins, Projectiles & Hazards
    if (this.powerupSystem) {
      this.powerupSystem.update(dt, this.vehicles, powerupCbs);
    }

    // Dynamic Track Collisions (Moving Obstacles, Falling Boulders, Moving Bridge Platform, Bonus Coins & Regional Events)
    if (this.track && this.state === STATE.RACING) {
      const dynCbs = {
        onBonusCoin: (v, pos) => {
          if (v.isPlayer) {
            this.sound.playCoin();
            this.particles.burst(pos, 0xffe047, 5);
          }
        },
        onBoost: (v) => {
          if (v.isPlayer) this.sound.playBoost();
        },
        onShieldBlock: (v) => {
          this.particles.burst(v.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x60a5fa, 8);
          if (v.isPlayer) {
            this.sound.playShieldPop();
            this.ui.showBattleToast('🫧 Bubble Shield menahan rintangan!');
          }
        },
        onObstacleHit: (v, pos) => {
          this.particles.burst(pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xff9f1c, 7);
          if (v.isPlayer) {
            this.sound.playObstacleBump();
            this.ui.showBattleToast('💥 Menabrak rintangan lintasan!');
          }
        }
      };
      for (const v of this.vehicles) {
        this.track.checkDynamicInteractions(v, dt, dynCbs);
      }
    }

    this._resolveKartCollisions();
    this._updateStandings();
    this._emitVehicleParticles(dt);

    if (this.state === STATE.RACING) {
      const spdRatio = Math.abs(this.playerVehicle.speed) / this.playerVehicle.effectivePhysics.maxSpeed;
      this.sound.updateEngine(spdRatio, this.playerVehicle.isDrifting, this.playerVehicle.boostTimer > 0);
      this.ui.updateHUD(this.playerVehicle, this.vehicles, totalLaps, this.raceTime, this.track?.activeTrackEvent || null);
    }
  }

  _onResize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this._syncRendererResolution();
    this.ui.updateTouchControlsVisibility(this.settings.touchControls, this.controls.isTouchDevice());
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const rawDt = Math.max(0.001, (now - this.lastFrameTime) / 1000);
    const dt = Math.min(0.05, rawDt);
    this.lastFrameTime = now;

    // Rolling FPS tracking
    this._fpsFrames += 1;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.5) {
      this.currentFps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }

    if (this.state !== STATE.PAUSED) {
      this.track?.update(dt, this.state === STATE.RACING ? (ev) => {
        this.sound.playTrackEvent();
        this.ui.showBattleToast(ev.label);
      } : null);
      this.particles.update(dt);

      if (this.state === STATE.COUNTDOWN || this.state === STATE.RACING || this.state === STATE.FINISHED) {
        this._updateRace(dt);
        if (this.playerVehicle) this._updateShadowFocus(this.playerVehicle.position);
      } else {
        if (this.showcaseGroup.visible && this.showcaseBuilt && animateShowcaseKart) {
          animateShowcaseKart(this.showcaseBuilt, now * 0.001);
        }
        this._updateShadowFocus(this.showcaseGroup.position);
      }
      this._updateCamera(dt);

      const weatherAnchor = (this.state === STATE.RACING || this.state === STATE.COUNTDOWN) && this.playerVehicle
        ? this.playerVehicle.position
        : this.camera.position;
      const stormBoost = (this.track?.activeTrackEvent && ['blizzard', 'sandstorm', 'heat_eruption'].includes(this.track.activeTrackEvent.id)) ? 2.1 : 1.0;
      this.weatherFX?.update(dt, weatherAnchor, stormBoost);

      // Update optional lightweight high-speed motion blur & Volcano atmospheric heat shimmer overlays!
      if (this.fxMotionBlurEl) {
        const allowBlur = this.settings.motionBlur !== false && this.settings.quality !== 'low' && this.state === STATE.RACING && this.playerVehicle;
        if (allowBlur) {
          const pv = this.playerVehicle;
          const speedRatio = Math.max(0, (Math.abs(pv.speed) - 42) / 26);
          const boostAdd = pv.boostTimer > 0 ? 0.55 : 0;
          const op = Math.min(0.85, speedRatio * 0.45 + boostAdd);
          this.fxMotionBlurEl.style.opacity = op > 0.03 ? op.toFixed(2) : '0';
        } else {
          this.fxMotionBlurEl.style.opacity = '0';
        }
      }
      if (this.fxHeatShimmerEl) {
        const onVolcano = this.track?.theme === 'volcano' && this.state === STATE.RACING && this.settings.quality !== 'low';
        if (onVolcano) {
          const hotBoost = (this.playerVehicle?.surfaceZoneType === 'hot' || this.track.activeTrackEvent?.id === 'heat_eruption') ? 0.72 : 0.32;
          this.fxHeatShimmerEl.style.opacity = hotBoost.toFixed(2);
        } else {
          this.fxHeatShimmerEl.style.opacity = '0';
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}

function bootFrontierKartGame() {
  try {
    if (typeof window.THREE === 'undefined') {
      throw new Error('Library Three.js lokal (vendor/three.min.js) gagal dimuat.');
    }
    window.FKR_GAME = new FrontierKartGame();
  } catch (err) {
    console.error('Frontier Kart Racing failed to initialize:', err);
    const fallback = document.getElementById('webgl-error');
    if (fallback) {
      fallback.classList.remove('hidden');
      const p = fallback.querySelector('p');
      if (p) p.textContent = `Gagal memuat WebGL / Three.js: ${err.message}`;
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootFrontierKartGame);
} else {
  bootFrontierKartGame();
}
})();
