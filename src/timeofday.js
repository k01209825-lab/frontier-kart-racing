// Frontier Kart Racing - Dynamic Time of Day System (Morning, Noon, Sunset, Night)
// 3D Sky Dome, Sun/Moon Positioning, Twinkling Starfield, Biome Atmospheric Blending & Multiplayer Sync
(() => {
  'use strict';

  const FKR = (window.FKR = window.FKR || {});
  const THREE = window.THREE;

  const TIME_OF_DAY_IDS = ['morning', 'noon', 'sunset', 'night'];

  const TIME_OF_DAY_PRESETS = {
    morning: {
      id: 'morning',
      name: 'Pagi Hari',
      shortLabel: '🌅 Pagi',
      icon: '🌅',
      description: 'Langit biru-jingga lembut, matahari rendah, cahaya hangat, dan kabut pagi tipis.',
      previewGradient: 'linear-gradient(180deg, #3b8fd4 0%, #f59bb8 55%, #ffbe76 100%)',
      swatches: ['#3b8fd4', '#f59bb8', '#ffbe76'],
      skyTop: 0x3b8fd4,
      skyMid: 0xf4a2b8,
      skyHorizon: 0xffc684,
      cloudColor: 0xffe8df,
      fogColor: 0xf7d5c6,
      fogNear: 255,
      fogFar: 860,
      sunColor: 0xffe0b2,
      sunIntensity: 1.12,
      sunElevationDeg: 21,
      sunAzimuthDeg: 58,
      hemiSky: 0x8cc9f5,
      hemiGround: 0xd69f78,
      hemiIntensity: 0.56,
      rimColor: 0xffd1b8,
      rimIntensity: 0.34,
      exposure: 1.0,
      isNight: false,
      starOpacity: 0.0,
      ambientLightBoost: 0.0
    },
    noon: {
      id: 'noon',
      name: 'Siang Hari',
      shortLabel: '☀️ Siang',
      icon: '☀️',
      description: 'Langit biru cerah, awan putih bersih, matahari tinggi, dan pencahayaan terang natural.',
      previewGradient: 'linear-gradient(180deg, #0b84e3 0%, #4ec5f1 56%, #d8f4ff 100%)',
      swatches: ['#0b84e3', '#4ec5f1', '#fff5cc'],
      skyTop: 0x0b84e3,
      skyMid: 0x4ec5f1,
      skyHorizon: 0xd6f2ff,
      cloudColor: 0xffffff,
      fogColor: 0xcbeeff,
      fogNear: 340,
      fogFar: 1020,
      sunColor: 0xfff8dc,
      sunIntensity: 1.24,
      sunElevationDeg: 62,
      sunAzimuthDeg: 38,
      hemiSky: 0x9be2ff,
      hemiGround: 0xd6c39c,
      hemiIntensity: 0.60,
      rimColor: 0xd8f3ff,
      rimIntensity: 0.34,
      exposure: 1.0,
      isNight: false,
      starOpacity: 0.0,
      ambientLightBoost: 0.0
    },
    sunset: {
      id: 'sunset',
      name: 'Sore Hari',
      shortLabel: '🌇 Sore',
      icon: '🌇',
      description: 'Golden hour memukau dengan langit jingga-ungu, matahari di cakrawala, dan bayangan panjang.',
      previewGradient: 'linear-gradient(180deg, #3c1e66 0%, #c84b7a 48%, #ff7b3b 82%, #ffd166 100%)',
      swatches: ['#3c1e66', '#c84b7a', '#ff7b3b'],
      skyTop: 0x3b1d60,
      skyMid: 0xc84b7a,
      skyHorizon: 0xff8343,
      cloudColor: 0xffb38a,
      fogColor: 0xe68b6c,
      fogNear: 245,
      fogFar: 850,
      sunColor: 0xffb066,
      sunIntensity: 1.18,
      sunElevationDeg: 11.5,
      sunAzimuthDeg: -52,
      hemiSky: 0xc9739c,
      hemiGround: 0xb86d42,
      hemiIntensity: 0.54,
      rimColor: 0xffc67d,
      rimIntensity: 0.44,
      exposure: 1.02,
      isNight: false,
      starOpacity: 0.18,
      ambientLightBoost: 0.0
    },
    night: {
      id: 'night',
      name: 'Malam Hari',
      shortLabel: '🌙 Malam',
      icon: '🌙',
      description: 'Langit malam berbintang, cahaya bulan biru, lampu jalan menyala, dan sorot lampu mobil terang.',
      previewGradient: 'linear-gradient(180deg, #060b1f 0%, #102048 56%, #23457d 100%)',
      swatches: ['#060b1f', '#1c3b73', '#93c5fd'],
      skyTop: 0x060b1f,
      skyMid: 0x102048,
      skyHorizon: 0x224178,
      cloudColor: 0x31456b,
      fogColor: 0x132447,
      fogNear: 210,
      fogFar: 760,
      sunColor: 0x99ccff,       // Cool radiant moonlight key!
      sunIntensity: 0.78,
      sunElevationDeg: 38,
      sunAzimuthDeg: -36,
      hemiSky: 0x4f7fc9,
      hemiGround: 0x2a3b5c,
      hemiIntensity: 0.62,      // Keeps track, obstacles & colorful karts vividly readable!
      rimColor: 0x7dd3fc,
      rimIntensity: 0.46,
      exposure: 1.06,
      isNight: true,
      starOpacity: 1.0,
      ambientLightBoost: 0.14
    }
  };

  function lerpHex(hexA, hexB, t) {
    if (!THREE) return hexA;
    const cA = new THREE.Color(hexA);
    const cB = new THREE.Color(hexB);
    cA.lerp(cB, Math.max(0, Math.min(1, t)));
    return cA.getHex();
  }

  /**
   * Computes a biome-tailored Time-of-Day atmospheric profile so each of the 5 regions
   * retains its unmistakable identity across Morning, Noon, Sunset, and Night!
   */
  function resolveTimeOfDayProfile(timeId, trackConfig) {
    const base = TIME_OF_DAY_PRESETS[timeId] || TIME_OF_DAY_PRESETS.noon;
    const theme = trackConfig?.theme || 'beach';
    const out = { ...base, theme };

    // Compute 3D sun/moon directional offset vector from elevation + azimuth
    const elev = (out.sunElevationDeg * Math.PI) / 180;
    const azim = (out.sunAzimuthDeg * Math.PI) / 180;
    const dist = 148;
    const cosE = Math.cos(elev);
    out.lightDir = [
      Math.sin(azim) * cosE * dist,
      Math.sin(elev) * dist,
      Math.cos(azim) * cosE * dist
    ];

    // Biome-specific atmospheric refinements!
    if (theme === 'beach') {
      if (base.id === 'noon') {
        out.skyTop = 0x0693e3;
        out.skyMid = 0x38bdf8;
        out.skyHorizon = 0xbef2ff;
        out.fogColor = 0xb4ecff;
      } else if (base.id === 'sunset') {
        out.skyHorizon = 0xff7b36;
        out.fogColor = 0xf29f74;
      } else if (base.id === 'night') {
        out.skyHorizon = 0x1d4b7a;
        out.fogColor = 0x102a4d;
        out.hemiSky = 0x4ca3d9;
      }
    } else if (theme === 'jungle') {
      if (base.id === 'morning') {
        out.fogColor = 0xcfe8d5;
        out.fogNear = 200;
        out.fogFar = 760;
        out.hemiGround = 0x4b7d4e;
      } else if (base.id === 'noon') {
        out.skyTop = 0x138cb5;
        out.skyMid = 0x62c9b8;
        out.skyHorizon = 0xc5f0d6;
        out.fogColor = 0xa8e0c2;
        out.fogNear = 270;
        out.fogFar = 880;
        out.hemiGround = 0x3e7544;
      } else if (base.id === 'sunset') {
        out.skyMid = 0xb85e6a;
        out.fogColor = 0xc7906e;
        out.hemiGround = 0x4a5e3c;
      } else if (base.id === 'night') {
        out.skyTop = 0x05141c;
        out.skyMid = 0x0d2b36;
        out.skyHorizon = 0x18484f;
        out.fogColor = 0x0c242b;
        out.hemiSky = 0x3b8ea5;
        out.hemiGround = 0x1e4031;
      }
    } else if (theme === 'desert') {
      if (base.id === 'morning') {
        out.skyHorizon = 0xffd28a;
        out.fogColor = 0xf5cfa0;
        out.hemiGround = 0xd98e54;
      } else if (base.id === 'noon') {
        out.skyTop = 0x1d7ed6;
        out.skyMid = 0x6cb8eb;
        out.skyHorizon = 0xfce1b6;
        out.fogColor = 0xf2cfa0;
        out.sunIntensity = 1.30;
        out.hemiGround = 0xd99b52;
      } else if (base.id === 'sunset') {
        out.skyTop = 0x4a1d54;
        out.skyMid = 0xd9534f;
        out.skyHorizon = 0xff9436;
        out.fogColor = 0xe88b5a;
        out.hemiGround = 0xc46936;
      } else if (base.id === 'night') {
        out.skyTop = 0x05091a;
        out.skyMid = 0x131e42;
        out.skyHorizon = 0x2a355c;
        out.fogColor = 0x141c38;
        out.hemiGround = 0x4a3930;
      }
    } else if (theme === 'snow') {
      if (base.id === 'morning') {
        out.skyTop = 0x3d82d1;
        out.skyMid = 0xe8b8cf;
        out.skyHorizon = 0xffe4d6;
        out.fogColor = 0xe6e4f2;
        out.exposure = 0.94;
      } else if (base.id === 'noon') {
        out.skyTop = 0x1d68d6;
        out.skyMid = 0x7bc6f7;
        out.skyHorizon = 0xe8f6ff;
        out.fogColor = 0xdceeff;
        out.hemiGround = 0x9ec5e8;
        out.exposure = 0.93;
      } else if (base.id === 'sunset') {
        out.skyTop = 0x312363;
        out.skyMid = 0xbe6497;
        out.skyHorizon = 0xffa07a;
        out.fogColor = 0xdbb0c2;
        out.exposure = 0.96;
      } else if (base.id === 'night') {
        out.skyTop = 0x061029;
        out.skyMid = 0x122b59;
        out.skyHorizon = 0x2b5591;
        out.fogColor = 0x152c54;
        out.hemiSky = 0x6da6eb;
        out.hemiGround = 0x4d6c94;
        out.sunIntensity = 0.85;
        out.exposure = 1.02;
      }
    } else if (theme === 'volcano') {
      if (base.id === 'morning') {
        out.skyTop = 0x3d2842;
        out.skyMid = 0xb84a39;
        out.skyHorizon = 0xff8c42;
        out.cloudColor = 0x7a5c5c;
        out.fogColor = 0x8f4733;
        out.hemiGround = 0x8a3822;
      } else if (base.id === 'noon') {
        out.skyTop = 0x4a2636;
        out.skyMid = 0xb8442a;
        out.skyHorizon = 0xff7b29;
        out.cloudColor = 0x6b545a;
        out.fogColor = 0x8c3c27;
        out.hemiGround = 0x8c341c;
        out.sunColor = 0xffcf99;
      } else if (base.id === 'sunset') {
        out.skyTop = 0x261029;
        out.skyMid = 0x992626;
        out.skyHorizon = 0xff5e1a;
        out.cloudColor = 0x5c383d;
        out.fogColor = 0x732920;
        out.hemiGround = 0x942e16;
      } else if (base.id === 'night') {
        out.skyTop = 0x090512;
        out.skyMid = 0x260c1a;
        out.skyHorizon = 0x6b1d14;     // Glowing molten caldera reflection on night horizon!
        out.cloudColor = 0x3d2026;
        out.fogColor = 0x2b1114;
        out.sunColor = 0xff9e5e;       // Warm lunar + magma rim light
        out.sunIntensity = 0.84;
        out.hemiSky = 0x6b476e;
        out.hemiGround = 0xa8381b;     // Lava glow from below!
        out.rimColor = 0xff6b2b;
        out.rimIntensity = 0.58;
        out.exposure = 1.08;
      }
    } else if (theme === 'skyfall') {
      if (base.id === 'night') {
        out.skyHorizon = 0x1f4b78;
        out.fogColor = 0x112b4a;
      }
    }

    return out;
  }

  /**
   * Builds the rich 3D multi-stop Sky Dome texture tailored to Time of Day & Biome
   */
  function createDynamicSkyDome(profile) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const hexStr = (h) => '#' + (h >>> 0).toString(16).padStart(6, '0');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, hexStr(profile.skyTop));
    grad.addColorStop(0.32, hexStr(profile.skyMid));
    grad.addColorStop(0.51, hexStr(profile.skyHorizon));
    grad.addColorStop(0.68, hexStr(profile.skyMid));
    grad.addColorStop(1.0, hexStr(profile.skyTop));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle painterly cirrus streaks for daytime/dawn/sunset, or faint nebula band at night
    if (profile.isNight) {
      ctx.fillStyle = 'rgba(130, 180, 255, 0.07)';
      for (let i = 0; i < 14; i++) {
        const x = (i * 89) % 512;
        const y = 45 + ((i * 37) % 130);
        ctx.beginPath();
        ctx.ellipse(x, y, 75, 16, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = profile.id === 'sunset'
        ? 'rgba(255, 200, 150, 0.20)'
        : (profile.id === 'morning' ? 'rgba(255, 225, 210, 0.20)' : 'rgba(255, 255, 255, 0.18)');
      for (let i = 0; i < 22; i++) {
        const x = (i * 73) % 512;
        const y = 72 + ((i * 29) % 135);
        const w = 62 + (i % 4) * 30;
        const h = 6 + (i % 3) * 4;
        ctx.beginPath();
        ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = FKR.configureSharpTexture(new THREE.CanvasTexture(canvas), 2);
    const geo = new THREE.SphereGeometry(680, 28, 18);
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
    return new THREE.Mesh(geo, mat);
  }

  /**
   * Builds a textured glowing Moon (for Night) or Sun (for Morning/Noon/Sunset) with atmospheric halo
   */
  function createCelestialBody(profile) {
    const group = new THREE.Group();
    const dir = new THREE.Vector3(...profile.lightDir).normalize();
    const pos = dir.clone().multiplyScalar(380);
    group.position.copy(pos);

    if (profile.isNight) {
      // Cratered glowing full moon!
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#edf5ff';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = 'rgba(148, 175, 215, 0.42)';
      const craters = [[34, 42, 16], [78, 35, 11], [66, 76, 19], [95, 70, 9], [38, 88, 12]];
      for (const [x, y, r] of craters) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const moonTex = FKR.configureSharpTexture(new THREE.CanvasTexture(c), 2);
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(20, 18, 14),
        new THREE.MeshBasicMaterial({ map: moonTex, color: 0xf0f7ff, fog: false })
      );
      group.add(moon);

      // Soft blue-white lunar glow halo
      const haloCanvas = document.createElement('canvas');
      haloCanvas.width = 128;
      haloCanvas.height = 128;
      const hCtx = haloCanvas.getContext('2d');
      const g = hCtx.createRadialGradient(64, 64, 8, 64, 64, 64);
      g.addColorStop(0, 'rgba(210, 235, 255, 0.85)');
      g.addColorStop(0.4, 'rgba(110, 175, 255, 0.35)');
      g.addColorStop(1, 'rgba(70, 120, 220, 0.0)');
      hCtx.fillStyle = g;
      hCtx.fillRect(0, 0, 128, 128);
      const haloTex = new THREE.CanvasTexture(haloCanvas);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      }));
      halo.scale.set(150, 150, 1);
      group.add(halo);
    } else {
      const sunRadius = profile.id === 'sunset' ? 28 : (profile.id === 'morning' ? 24 : 21);
      const sunCoreCol = profile.id === 'sunset' ? 0xffb347 : (profile.id === 'morning' ? 0xffe4a8 : 0xfffce0);
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(sunRadius, 16, 14),
        new THREE.MeshBasicMaterial({ color: sunCoreCol, fog: false })
      );
      group.add(sun);

      const haloCanvas = document.createElement('canvas');
      haloCanvas.width = 128;
      haloCanvas.height = 128;
      const hCtx = haloCanvas.getContext('2d');
      const g = hCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
      if (profile.id === 'sunset') {
        g.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
        g.addColorStop(0.38, 'rgba(255, 120, 55, 0.52)');
        g.addColorStop(1, 'rgba(255, 80, 40, 0.0)');
      } else if (profile.id === 'morning') {
        g.addColorStop(0, 'rgba(255, 240, 195, 0.92)');
        g.addColorStop(0.4, 'rgba(255, 175, 130, 0.45)');
        g.addColorStop(1, 'rgba(255, 160, 140, 0.0)');
      } else {
        g.addColorStop(0, 'rgba(255, 253, 225, 0.95)');
        g.addColorStop(0.35, 'rgba(255, 232, 160, 0.42)');
        g.addColorStop(1, 'rgba(255, 220, 120, 0.0)');
      }
      hCtx.fillStyle = g;
      hCtx.fillRect(0, 0, 128, 128);
      const haloTex = new THREE.CanvasTexture(haloCanvas);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        opacity: profile.id === 'sunset' ? 0.92 : 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      }));
      const haloScale = profile.id === 'sunset' ? 235 : 175;
      halo.scale.set(haloScale, haloScale, 1);
      group.add(halo);
    }

    return group;
  }

  /**
   * Builds a single-draw-call 3D Starfield Hemisphere (Night + faint twilight Sunset stars!)
   */
  function createStarfield(profile, qualityPreset) {
    if (!profile.starOpacity || profile.starOpacity <= 0.02) return null;

    const qName = qualityPreset?.name || 'high';
    const starCount = qName === 'low' ? 180 : (qName === 'medium' ? 340 : 540);
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    const starPalette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xcce4ff),
      new THREE.Color(0xfff1c9),
      new THREE.Color(0x9ecaff)
    ];

    // Deterministic seeded distribution on upper sky dome (R = 590)
    let seed = 31337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.08 + rand() * 0.92); // Strictly above horizon
      const r = 580 + rand() * 25;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = starPalette[Math.floor(rand() * starPalette.length)];
      const brightness = 0.65 + rand() * 0.35;
      colors[i * 3] = c.r * brightness;
      colors[i * 3 + 1] = c.g * brightness;
      colors[i * 3 + 2] = c.b * brightness;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const sc = document.createElement('canvas');
    sc.width = 32;
    sc.height = 32;
    const sCtx = sc.getContext('2d');
    const g = sCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(sc);

    const mat = new THREE.PointsMaterial({
      size: profile.isNight ? 4.8 : 3.2,
      map: tex,
      vertexColors: true,
      transparent: true,
      opacity: profile.starOpacity,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending
    });

    const pts = new THREE.Points(geo, mat);
    pts.name = 'NightStarfield';
    return pts;
  }

  /**
   * Authoritative Host -> Client Time of Day Sync Controller (BroadcastChannel + Lobby Hook)
   * Enforces mid-race lock so players cannot alter Time of Day once a race starts.
   */
  class TimeOfDaySync {
    constructor(onRemoteSync) {
      this.onRemoteSync = onRemoteSync;
      this.isHost = true;
      this.locked = false;
      this.currentTimeOfDay = 'noon';
      this.channel = null;
      this.sessionId = 'fkr-' + Math.random().toString(36).slice(2, 9);

      if (typeof BroadcastChannel !== 'undefined') {
        try {
          this.channel = new BroadcastChannel('frontier_kart_racing_tod_sync_v1');
          this.channel.onmessage = (ev) => {
            const msg = ev?.data;
            if (!msg || msg.senderId === this.sessionId) return;
            if (msg.type === 'TOD_SYNC' && TIME_OF_DAY_PRESETS[msg.timeOfDay]) {
              this.applyFromHost(msg.timeOfDay, Boolean(msg.locked));
            }
          };
        } catch {
          this.channel = null;
        }
      }
    }

    setRole(isHost) {
      this.isHost = Boolean(isHost);
    }

    setLocked(locked) {
      this.locked = Boolean(locked);
      if (this.isHost) this.broadcast();
    }

    canChangeLocally() {
      return this.isHost && !this.locked;
    }

    selectAsHost(timeId) {
      if (!this.canChangeLocally()) return false;
      if (!TIME_OF_DAY_PRESETS[timeId]) return false;
      this.currentTimeOfDay = timeId;
      this.broadcast();
      return true;
    }

    applyFromHost(timeId, locked = false) {
      if (!TIME_OF_DAY_PRESETS[timeId]) return false;
      this.currentTimeOfDay = timeId;
      this.locked = Boolean(locked);
      if (typeof this.onRemoteSync === 'function') {
        this.onRemoteSync(this.currentTimeOfDay, this.locked);
      }
      return true;
    }

    getPayload() {
      return {
        type: 'TOD_SYNC',
        senderId: this.sessionId,
        timeOfDay: this.currentTimeOfDay,
        locked: this.locked
      };
    }

    broadcast() {
      if (!this.channel) return;
      try {
        this.channel.postMessage(this.getPayload());
      } catch {
        // Ignore broadcast failures on restricted origins
      }
    }
  }

  FKR.TIME_OF_DAY_IDS = TIME_OF_DAY_IDS;
  FKR.TIME_OF_DAY_PRESETS = TIME_OF_DAY_PRESETS;
  FKR.resolveTimeOfDayProfile = resolveTimeOfDayProfile;
  FKR.createDynamicSkyDome = createDynamicSkyDome;
  FKR.createCelestialBody = createCelestialBody;
  FKR.createStarfield = createStarfield;
  FKR.TimeOfDaySync = TimeOfDaySync;
})();
