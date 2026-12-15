// Frontier Kart Racing - Multi-Biome 3D Track Builder (Beach, Jungle, Desert, Snow, Volcano)
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});
  const THREE = window.THREE;
  if (!THREE) return;

const UP = new THREE.Vector3(0, 1, 0);

function createRoadTexture(asphaltHex, theme, anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  const baseColor = '#' + asphaltHex.toString(16).padStart(6, '0');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 1024, 1024);

  // Fine crisp surface grain tailored per biome
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const light = theme === 'snow' ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.07)';
    const dark = theme === 'volcano' ? 'rgba(255,110,40,0.09)' : 'rgba(0,0,0,0.11)';
    ctx.fillStyle = Math.random() > 0.5 ? light : dark;
    ctx.fillRect(x, y, theme === 'snow' ? 8 : 4, 4);
  }

  // Subtle biome edge accent
  const edgeRgba = {
    beach: 'rgba(240, 210, 145, 0.34)',
    jungle: 'rgba(85, 165, 75, 0.38)',
    desert: 'rgba(232, 168, 92, 0.40)',
    snow: 'rgba(240, 249, 255, 0.52)',
    volcano: 'rgba(255, 84, 0, 0.36)',
    skyfall: 'rgba(56, 189, 248, 0.38)'
  }[theme] || 'rgba(240, 210, 145, 0.34)';

  const leftGrad = ctx.createLinearGradient(0, 0, 76, 0);
  leftGrad.addColorStop(0, edgeRgba);
  leftGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 76, 1024);

  const rightGrad = ctx.createLinearGradient(1024, 0, 948, 0);
  rightGrad.addColorStop(0, edgeRgba);
  rightGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(948, 0, 76, 1024);

  // Crisp high-contrast side lines with dark outline
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(46, 0, 28, 1024);
  ctx.fillRect(950, 0, 28, 1024);

  ctx.fillStyle = theme === 'snow' ? '#ffffff' : (theme === 'volcano' ? '#ff9f1c' : '#ffe566');
  ctx.fillRect(50, 0, 20, 1024);
  ctx.fillRect(954, 0, 20, 1024);

  // Crisp center racing dashes
  ctx.fillStyle = theme === 'volcano' ? '#ffd166' : '#ffffff';
  for (let y = 40; y < 1024; y += 256) {
    ctx.fillRect(498, y, 28, 140);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return FKR.configureSharpTexture(tex, anisotropy);
}

function createBridgeTexture(theme, anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (theme === 'snow') {
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 6;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y + 20);
      ctx.stroke();
    }
  } else if (theme === 'skyfall') {
    // Sleek steel-deck Sky Bridge with bright cyan/gold racing lanes!
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#00f5d4';
    ctx.fillRect(14, 0, 22, 512);
    ctx.fillRect(476, 0, 22, 512);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe047';
    for (let y = 24; y < 512; y += 128) {
      ctx.fillRect(244, y, 24, 68);
    }
  } else if (theme === 'volcano') {
    ctx.fillStyle = '#2b262d';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#ff6b00';
    ctx.fillRect(0, 0, 32, 512);
    ctx.fillRect(480, 0, 32, 512);
    ctx.strokeStyle = '#141016';
    ctx.lineWidth = 6;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#9c6644';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? '#a8754b' : '#8b5e34';
      ctx.fillRect(0, y, 512, 56);
      ctx.fillStyle = '#3d220f';
      ctx.fillRect(0, y + 56, 512, 8);
    }
    ctx.fillStyle = '#583101';
    ctx.fillRect(24, 0, 22, 512);
    ctx.fillRect(466, 0, 22, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return FKR.configureSharpTexture(tex, anisotropy);
}

function createCurbTexture(hexA, hexB, anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#' + hexA.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#' + hexB.toString(16).padStart(6, '0');
  ctx.fillRect(0, 256, 256, 256);

  // Subtle dark border seam for crisp edge definition
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(242, 0, 14, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.LinearEncoding;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return FKR.configureSharpTexture(tex, anisotropy);
}

function createCheckeredTexture(anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      const dark = ((x / sq) + (y / sq)) % 2 === 0;
      ctx.fillStyle = dark ? '#161a24' : '#ffffff';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return FKR.configureSharpTexture(tex, anisotropy);
}

function createBannerTexture(trackName, theme, anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const palettes = {
    beach: ['#ff5a36', '#ffbe0b', '#00b8d9'],
    jungle: ['#1b4332', '#52b788', '#ffd166'],
    desert: ['#c85a17', '#f4a261', '#e9c46a'],
    snow: ['#0284c7', '#38bdf8', '#bae6fd'],
    volcano: ['#7f1d1d', '#ea580c', '#facc15'],
    skyfall: ['#0284c7', '#00f5d4', '#ff5a36']
  };
  const cols = palettes[theme] || palettes.beach;
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, cols[0]);
  grad.addColorStop(0.5, cols[1]);
  grad.addColorStop(1, cols[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  const sq = 24;
  for (let x = 0; x < 1024; x += sq) {
    const dark = (x / sq) % 2 === 0;
    ctx.fillStyle = dark ? '#161922' : '#ffffff';
    ctx.fillRect(x, 0, sq, 26);
    ctx.fillRect(x, 230, sq, 26);
  }

  ctx.fillStyle = '#141824';
  ctx.font = '900 70px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRONTIER KART RACING', 512, 106);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(trackName.toUpperCase(), 512, 178);

  return FKR.configureSharpTexture(new THREE.CanvasTexture(canvas), anisotropy);
}

function createBoostPadTexture(anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#052236';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3; i++) {
    const y = 72 + i * 148;
    ctx.strokeStyle = i % 2 === 0 ? '#00f5d4' : '#fee440';
    ctx.lineWidth = 42;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(92, y + 84);
    ctx.lineTo(256, y);
    ctx.lineTo(420, y + 84);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return FKR.configureSharpTexture(tex, anisotropy);
}

function createLiquidTexture(hex, theme, anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#' + hex.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 18 + Math.random() * 48;
    const h = 5 + Math.random() * 10;
    if (theme === 'volcano') {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,60,0.52)' : 'rgba(120,15,5,0.45)';
    } else if (theme === 'desert') {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,225,175,0.22)' : 'rgba(165,100,45,0.18)';
    } else {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(140,245,255,0.22)';
    }
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.LinearEncoding;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return FKR.configureSharpTexture(tex, anisotropy);
}

function createGroundTexture(groundHex, theme, anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#' + groundHex.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    if (theme === 'volcano') {
      ctx.fillStyle = Math.random() > 0.85 ? 'rgba(255,95,20,0.18)' : 'rgba(15,12,18,0.24)';
    } else if (theme === 'snow') {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.34)' : 'rgba(147,197,253,0.18)';
    } else if (theme === 'jungle') {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(120,210,95,0.18)' : 'rgba(30,75,35,0.18)';
    } else {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(180,128,60,0.14)';
    }
    ctx.fillRect(x, y, 5, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.LinearEncoding;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  return FKR.configureSharpTexture(tex, anisotropy);
}

function createSkyDome(topHex, bottomHex, theme = 'beach') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const topCol = '#' + topHex.toString(16).padStart(6, '0');
  const botCol = '#' + bottomHex.toString(16).padStart(6, '0');
  const horizonGlow = {
    beach: '#ffe5b4',
    jungle: '#d8f3dc',
    desert: '#ffd89b',
    snow: '#f0f9ff',
    volcano: '#ff7b29',
    skyfall: '#bae6fd'
  }[theme] || botCol;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, topCol);
  grad.addColorStop(0.36, botCol);
  grad.addColorStop(0.52, horizonGlow);
  grad.addColorStop(0.68, botCol);
  grad.addColorStop(1.0, botCol);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft painterly high-altitude cirrus cloud streaks in upper dome
  ctx.fillStyle = theme === 'volcano' ? 'rgba(255, 160, 80, 0.14)' : 'rgba(255, 255, 255, 0.18)';
  for (let i = 0; i < 24; i++) {
    const x = (i * 73) % 512;
    const y = 70 + ((i * 29) % 140);
    const w = 65 + (i % 4) * 32;
    const h = 6 + (i % 3) * 4;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = FKR.configureSharpTexture(new THREE.CanvasTexture(canvas), 2);
  const geo = new THREE.SphereGeometry(680, 28, 18);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
  return new THREE.Mesh(geo, mat);
}

function createSurfaceBumpTexture(kind, anisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'water') {
    for (let i = 0; i < 140; i++) {
      const x = (i * 47) % 256;
      const y = (i * 83) % 256;
      const r = 10 + (i % 5) * 6;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(245,245,245,0.45)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r * 0.55, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'road') {
    for (let i = 0; i < 2600; i++) {
      const x = (i * 97 + (i % 7) * 13) % 256;
      const y = (i * 53 + (i % 11) * 19) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.28)' : 'rgba(40,40,40,0.28)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else {
    // Terrain subtle dunes / organic grain
    for (let i = 0; i < 1600; i++) {
      const x = (i * 61) % 256;
      const y = (i * 113) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(215,215,215,0.24)' : 'rgba(55,55,55,0.24)';
      ctx.fillRect(x, y, 4, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.LinearEncoding;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (kind === 'water') tex.repeat.set(22, 22);
  else if (kind === 'terrain') tex.repeat.set(28, 28);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createSunHaloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 252, 220, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 225, 140, 0.45)');
  grad.addColorStop(1, 'rgba(255, 200, 100, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class RaceTrack {
  constructor(trackConfig, qualityPreset, maxAnisotropy = 8, timeOfDay = 'noon') {
    this.config = trackConfig;
    this.theme = trackConfig.theme || 'beach';
    this.quality = qualityPreset;
    this.timeOfDay = timeOfDay || 'noon';
    this.timeProfile = typeof FKR.resolveTimeOfDayProfile === 'function'
      ? FKR.resolveTimeOfDayProfile(this.timeOfDay, trackConfig)
      : null;
    this.anisotropy = Math.max(1, Math.min(qualityPreset.anisotropy || 8, maxAnisotropy || 8));
    this.group = new THREE.Group();
    this.waterMesh = null;
    this.waterTex = null;
    this.boostPadTex = null;
    this.starfield = null;
    this.clouds = [];
    this.smokePuffs = [];
    this.boostPads = [];
    this.samples = [];
    this.shortcutSamples = [];
    this.altRouteSamples = [];
    this.bonusCoins = [];
    this.movingObstacles = [];
    this.fallingBoulders = [];
    this.waveHazards = [];
    this.geyserHazards = [];
    this.staticObstacles = [];
    this.movingPlatform = null;
    this.waterfallTex = null;
    this.heatVentMeshes = [];
    this.environment = null;
    this.dynamicTime = 0;
    this.activeTrackEvent = null;
    this._eventClock = 9; // First event triggers ~9-11s into race
    this.totalLength = 0;

    this._buildSplineSamples();
    this._buildDynamicRouteSamples();
    this._buildSkyAndClouds();
    this._buildTerrainAndLiquid();
    this._buildRoadAndCurbs();
    this._buildBridgeIfPresent();
    this._buildTunnelsAndSurfaceZones();
    this._buildDynamicRoutesMeshes();
    this._buildStartFinishLine();
    this._buildBoostPads();
    this._buildRegionalLandmarks();
    this._buildMovingObstaclesAndPlatform();
    this._buildBiomeHazards();
    this._buildBarriersAndSigns();
    if (typeof FKR.TrackEnvironment === 'function') {
      this.environment = new FKR.TrackEnvironment(this);
    } else {
      this._buildBiomeScenery();
    }
  }

  _buildDynamicRouteSamples() {
    const N = this.samples.length;

    // 1. Hidden Secret Shortcut cutting across an inside bend
    const sc = this.config.shortcut;
    if (sc) {
      const iStart = Math.floor(sc.startFrac * N) % N;
      const iEnd = Math.floor(sc.endFrac * N) % N;
      const iMid = Math.floor(((sc.startFrac + sc.endFrac) * 0.5) * N) % N;
      const sStart = this.samples[iStart];
      const sMid = this.samples[iMid];
      const sEnd = this.samples[iEnd];

      const p0 = sStart.pos.clone().addScaledVector(sStart.right, sc.side * (this.config.roadWidth * 0.35));
      const p1 = sMid.pos.clone().addScaledVector(sMid.right, sc.side * sc.bulge);
      p1.y = Math.max(0.45, sMid.pos.y + 0.15);
      const p2 = sEnd.pos.clone().addScaledVector(sEnd.right, sc.side * (this.config.roadWidth * 0.35));

      const curve = new THREE.CatmullRomCurve3([p0, p1, p2], false, 'centripetal', 0.5);
      const pts = curve.getSpacedPoints(26);
      for (let i = 0; i < pts.length; i++) {
        const pos = pts[i];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const prev = pts[Math.max(0, i - 1)];
        const tan = new THREE.Vector3().subVectors(next, prev).setY(0).normalize();
        const right = new THREE.Vector3().crossVectors(tan, UP).normalize();
        const frac = THREE.MathUtils.lerp(sc.startFrac, sc.endFrac, i / (pts.length - 1));
        this.shortcutSamples.push({ pos, tangent: tan, right, fraction: frac });
      }
    }

    // 2. Alternate Risk/Reward Route branching alongside the main road
    const ar = this.config.altRoute;
    if (ar) {
      const iStart = Math.floor(ar.startFrac * N) % N;
      const iEnd = Math.floor(ar.endFrac * N) % N;
      const iMid1 = Math.floor(THREE.MathUtils.lerp(ar.startFrac, ar.endFrac, 0.32) * N) % N;
      const iMid2 = Math.floor(THREE.MathUtils.lerp(ar.startFrac, ar.endFrac, 0.68) * N) % N;

      const s0 = this.samples[iStart];
      const s1 = this.samples[iMid1];
      const s2 = this.samples[iMid2];
      const s3 = this.samples[iEnd];

      const p0 = s0.pos.clone().addScaledVector(s0.right, ar.side * (this.config.roadWidth * 0.42));
      const p1 = s1.pos.clone().addScaledVector(s1.right, ar.side * ar.offset);
      p1.y += 0.35;
      const p2 = s2.pos.clone().addScaledVector(s2.right, ar.side * ar.offset);
      p2.y += 0.35;
      const p3 = s3.pos.clone().addScaledVector(s3.right, ar.side * (this.config.roadWidth * 0.42));

      const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'centripetal', 0.5);
      const pts = curve.getSpacedPoints(28);
      for (let i = 0; i < pts.length; i++) {
        const pos = pts[i];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const prev = pts[Math.max(0, i - 1)];
        const tan = new THREE.Vector3().subVectors(next, prev).setY(0).normalize();
        const right = new THREE.Vector3().crossVectors(tan, UP).normalize();
        const frac = THREE.MathUtils.lerp(ar.startFrac, ar.endFrac, i / (pts.length - 1));
        this.altRouteSamples.push({ pos, tangent: tan, right, fraction: frac });
      }
    }
  }

  _buildOpenRibbonFromSamples(sampleList, halfW, yLift, mat) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    let v = 0;

    for (let i = 0; i < sampleList.length; i++) {
      const s = sampleList[i];
      if (i > 0) v += s.pos.distanceTo(sampleList[i - 1].pos) * 0.1;
      const pL = s.pos.clone().addScaledVector(s.right, -halfW);
      const pR = s.pos.clone().addScaledVector(s.right, halfW);
      pL.y += yLift;
      pR.y += yLift;
      positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, v, 1, v);
      if (i < sampleList.length - 1) {
        const a = i * 2;
        const b = i * 2 + 1;
        const c = (i + 1) * 2;
        const d = (i + 1) * 2 + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = this.quality.shadows;
    return mesh;
  }

  _buildDynamicRoutesMeshes() {
    const bonusCoinGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.24, 12);
    bonusCoinGeo.rotateX(Math.PI / 2);
    const bonusCoinMat = new THREE.MeshPhongMaterial({
      color: 0xffe047,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      shininess: 120
    });

    const spawnBonusCoinsOnRoute = (list, count, value) => {
      for (let k = 1; k <= count; k++) {
        const idx = Math.floor((k / (count + 1)) * (list.length - 1));
        const pos = list[idx].pos.clone();
        pos.y += 1.2;
        const mesh = new THREE.Mesh(bonusCoinGeo, bonusCoinMat);
        mesh.position.copy(pos);
        this.group.add(mesh);
        this.bonusCoins.push({
          mesh,
          basePos: pos.clone(),
          active: true,
          respawnTimer: 0,
          value,
          phase: k * 0.7
        });
      }
    };

    // Hidden Secret Shortcut Ribbon + glowing entrance lanterns + internal turbo pad + bonus coins
    if (this.shortcutSamples.length > 2 && this.config.shortcut) {
      const halfW = this.config.shortcut.width * 0.5;
      const scTex = createBridgeTexture(this.theme === 'beach' ? 'jungle' : this.theme, this.anisotropy);
      const scMat = new THREE.MeshLambertMaterial({ map: scTex });
      this.group.add(this._buildOpenRibbonFromSamples(this.shortcutSamples, halfW, 0.09, scMat));

      // Glowing secret portal markers at shortcut entry so observant players can discover it!
      const entry = this.shortcutSamples[2];
      const glowMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
      const postMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
      for (const side of [-1, 1]) {
        const p = entry.pos.clone().addScaledVector(entry.right, side * (halfW + 0.45));
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 3.6, 6), postMat);
        post.position.set(p.x, p.y + 1.8, p.z);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), glowMat);
        orb.position.set(p.x, p.y + 3.9, p.z);
        this.group.add(post, orb);
      }

      // Bonus coins + hidden Turbo Boost inside shortcut!
      spawnBonusCoinsOnRoute(this.shortcutSamples, 4, 2);
      const midSc = this.shortcutSamples[Math.floor(this.shortcutSamples.length * 0.5)];
      this.boostPads.push({ pos: midSc.pos.clone(), radius: 4.5, fraction: midSc.fraction, isSecret: true });
    }

    // Alternate Risk/Reward Route Ribbon + gold edge markers + 5 bonus coins + exit turbo!
    if (this.altRouteSamples.length > 2 && this.config.altRoute) {
      const halfW = this.config.altRoute.width * 0.5;
      const altColor = {
        beach: 0xd9a05b,
        jungle: 0x6b705c,
        desert: 0xc97b42,
        snow: 0x93c5fd,
        volcano: 0x4a2525
      }[this.theme] || 0xc97b42;
      const altMat = new THREE.MeshLambertMaterial({ color: altColor });
      this.group.add(this._buildOpenRibbonFromSamples(this.altRouteSamples, halfW, 0.11, altMat));

      spawnBonusCoinsOnRoute(this.altRouteSamples, 5, 2);
      const exitSample = this.altRouteSamples[Math.floor(this.altRouteSamples.length * 0.78)];
      this.boostPads.push({ pos: exitSample.pos.clone(), radius: 4.3, fraction: exitSample.fraction, isAlt: true });
    }
  }

  _buildSplineSamples() {
    const pts = this.config.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    const count = this.config.samples || 270;
    const spaced = this.curve.getSpacedPoints(count);

    this.samples = [];
    let accumLen = 0;

    const bankZones = this.config.bankZones || [];
    const computeBankAngle = (frac) => {
      let angle = 0;
      for (const bz of bankZones) {
        if (frac >= bz.startFrac && frac <= bz.endFrac) {
          const span = Math.max(0.001, bz.endFrac - bz.startFrac);
          const u = (frac - bz.startFrac) / span;
          // Smooth ramp in/out (sin curve over first/last 22% of zone) so banking has ZERO abrupt kink!
          const fade = u < 0.22
            ? Math.sin((u / 0.22) * (Math.PI * 0.5))
            : (u > 0.78 ? Math.sin(((1 - u) / 0.22) * (Math.PI * 0.5)) : 1.0);
          angle += bz.maxAngle * fade;
        }
      }
      return angle;
    };

    for (let i = 0; i < count; i++) {
      const pos = spaced[i].clone();
      const nextPos = spaced[(i + 1) % count];
      const prevPos = spaced[(i - 1 + count) % count];

      const tangent = new THREE.Vector3().subVectors(nextPos, prevPos).normalize();
      const flatTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
      const right = new THREE.Vector3().crossVectors(flatTan, UP).normalize();

      const frac = i / count;
      const bankAngle = computeBankAngle(frac);
      const slopePitch = Math.asin(THREE.MathUtils.clamp(tangent.y, -0.82, 0.82));

      // Compute true 3D road frame (surfaceRight & surfaceNormal tilted by bankAngle & slopePitch)
      const baseNormal = new THREE.Vector3().crossVectors(right, tangent).normalize();
      let surfaceRight = right.clone();
      let surfaceNormal = baseNormal.clone();
      if (Math.abs(bankAngle) > 0.0005) {
        const bankQuat = new THREE.Quaternion().setFromAxisAngle(tangent, -bankAngle);
        surfaceRight.applyQuaternion(bankQuat).normalize();
        surfaceNormal.applyQuaternion(bankQuat).normalize();
      }

      if (i > 0) accumLen += pos.distanceTo(spaced[i - 1]);

      this.samples.push({
        index: i,
        fraction: frac,
        pos,
        tangent: flatTan,
        tangent3D: tangent,
        right,
        surfaceRight,
        surfaceNormal,
        bankAngle,
        slopePitch,
        arcLength: accumLen,
        curvature: 0
      });
    }

    this.totalLength = accumLen + spaced[count - 1].distanceTo(spaced[0]);

    for (let i = 0; i < count; i++) {
      const prev = this.samples[(i - 2 + count) % count].tangent;
      const next = this.samples[(i + 2) % count].tangent;
      this.samples[i].curvature = prev.z * next.x - prev.x * next.z;
    }

    // Snap each jumpZone's launchFrac to the exact highest geometric ramp crest so launches ALWAYS clear the peak!
    this.resolvedJumpZones = (this.config.jumpZones || []).map((jz) => {
      let bestFrac = jz.launchFrac;
      let bestY = -Infinity;
      for (const s of this.samples) {
        if (s.fraction >= jz.rampStart && s.fraction <= jz.landFrac && s.pos.y > bestY) {
          bestY = s.pos.y;
          bestFrac = s.fraction;
        }
      }
      return {
        ...jz,
        launchFrac: bestFrac,
        gapStart: Math.min(jz.landFrac - 0.01, bestFrac + 0.002)
      };
    });
  }

  _buildSkyAndClouds() {
    const tp = this.timeProfile;
    if (tp && typeof FKR.createDynamicSkyDome === 'function') {
      const sky = FKR.createDynamicSkyDome(tp);
      this.group.add(sky);

      const celestial = FKR.createCelestialBody(tp);
      this.group.add(celestial);

      this.starfield = FKR.createStarfield(tp, this.quality);
      if (this.starfield) this.group.add(this.starfield);
    } else {
      const sky = createSkyDome(this.config.skyTopColor, this.config.skyBottomColor, this.theme);
      this.group.add(sky);

      const sunColor = this.theme === 'volcano' ? 0xff7b29 : (this.theme === 'snow' ? 0xe0f2fe : 0xfff7c2);
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(22, 16, 16),
        new THREE.MeshBasicMaterial({ color: sunColor, fog: false })
      );
      sun.position.set(...this.config.sunPosition).multiplyScalar(2.2);
      this.group.add(sun);

      const haloTex = createSunHaloTexture();
      const haloMat = new THREE.SpriteMaterial({
        map: haloTex,
        color: sunColor,
        transparent: true,
        opacity: this.theme === 'volcano' ? 0.65 : 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      });
      const sunHalo = new THREE.Sprite(haloMat);
      sunHalo.position.copy(sun.position);
      sunHalo.scale.set(175, 175, 1);
      this.group.add(sunHalo);
    }

    const cloudColor = tp ? tp.cloudColor : (this.theme === 'volcano' ? 0x5c474e : 0xffffff);
    const cloudMat = new THREE.MeshLambertMaterial({ color: cloudColor, fog: false });
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);
    const rand = mulberry32(9911 + this.config.name.length * 37);

    const cloudCount = Math.max(6, Math.round((tp?.isNight ? 10 : 14) * this.quality.decorScale));
    for (let i = 0; i < cloudCount; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + Math.floor(rand() * 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        const s = 9 + rand() * 9;
        m.scale.set(s * 1.4, s * 0.72, s);
        m.position.set((p - 1.5) * 10, rand() * 3, (rand() - 0.5) * 7);
        cloud.add(m);
      }
      const angle = (i / cloudCount) * Math.PI * 2 + rand() * 0.4;
      const radius = 195 + rand() * 210;
      cloud.position.set(Math.cos(angle) * radius, 84 + rand() * 44, Math.sin(angle) * radius);
      cloud.userData = { angle, radius, speed: 0.004 + rand() * 0.004 };
      this.clouds.push(cloud);
      this.group.add(cloud);
    }
  }

  _buildTerrainAndLiquid() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of this.samples) {
      if (s.pos.x < minX) minX = s.pos.x;
      if (s.pos.x > maxX) maxX = s.pos.x;
      if (s.pos.z < minZ) minZ = s.pos.z;
      if (s.pos.z > maxZ) maxZ = s.pos.z;
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const islandSize = Math.max((maxX - minX) + 250, (maxZ - minZ) + 250, 560);

    const segs = this.quality.decorScale < 0.6 ? 60 : 84;
    const terrainGeo = new THREE.PlaneGeometry(islandSize, islandSize, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const barrier = this.config.barrierOffset;
    const bridgeRange = this.config.bridgeRange;

    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i) + cx;
      const wz = posAttr.getZ(i) + cz;

      let minDistSq = Infinity;
      let nearestSample = this.samples[0];
      for (let j = 0; j < this.samples.length; j += 2) {
        const sp = this.samples[j].pos;
        const dx = wx - sp.x;
        const dz = wz - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDistSq) {
          minDistSq = dSq;
          nearestSample = this.samples[j];
        }
      }

      const dist = Math.sqrt(minDistSq);
      const frac = nearestSample.fraction;
      const inBridge = bridgeRange && frac >= bridgeRange[0] && frac <= bridgeRange[1];

      let h;
      if (this.config.isExtreme3D) {
        // Dramatic tropical mountain gorge beneath the elevated roller-coaster track!
        // Guaranteed never to poke through road, bridge, spiral, or drop decks.
        if (inBridge && dist <= barrier + 42) {
          h = -5.5;
        } else if (dist <= barrier + 18) {
          const valleyBase = Math.min(nearestSample.pos.y - 4.2, 1.8);
          h = Math.max(-4.5, valleyBase);
        } else if (dist <= barrier + 68) {
          const t = (dist - (barrier + 18)) / 50;
          const peakWave = (Math.sin(wx * 0.025) * Math.cos(wz * 0.025) + 0.65) * 26 * Math.sin(t * Math.PI);
          const ridgeH = THREE.MathUtils.lerp(Math.min(nearestSample.pos.y - 4.2, 2.0), 14, t) + peakWave;
          h = Math.min(ridgeH, nearestSample.pos.y + 38);
        } else {
          const t = Math.min(1, (dist - (barrier + 68)) / 65);
          h = THREE.MathUtils.lerp(14, -4.5, t * t);
        }
      } else if (inBridge && dist <= barrier + 18) {
        // Carve river / ice chasm / lava channel under bridge!
        h = -2.8;
      } else if (dist <= barrier + 10) {
        h = nearestSample.pos.y - 0.25;
      } else if (dist <= barrier + 46) {
        const t = (dist - (barrier + 10)) / 36;
        const hillScale = this.theme === 'desert' ? 3.2 : (this.theme === 'snow' ? 3.8 : (this.theme === 'volcano' ? 3.4 : 1.5));
        const dune = Math.sin(wx * 0.042) * Math.cos(wz * 0.042) * hillScale * Math.sin(t * Math.PI);
        const outerBase = this.theme === 'desert' ? 1.4 : (this.theme === 'snow' ? 2.2 : 0.25);
        h = THREE.MathUtils.lerp(nearestSample.pos.y - 0.25, outerBase, t) + dune;
      } else if (dist <= barrier + 96) {
        const t = (dist - (barrier + 46)) / 50;
        if (this.theme === 'desert') {
          h = THREE.MathUtils.lerp(1.4, -0.4, t) + Math.sin(wx * 0.03) * 2.4;
        } else {
          h = THREE.MathUtils.lerp(0.25, -3.5, t * t);
        }
      } else {
        h = this.theme === 'desert' ? -0.5 : -3.5;
      }

      posAttr.setY(i, h);
    }

    terrainGeo.computeVertexNormals();

    const useBump = Boolean(this.quality.bumpMaps);
    const groundTex = createGroundTexture(this.config.sandColor, this.theme, this.anisotropy);
    const terrainBump = useBump ? createSurfaceBumpTexture('terrain', this.anisotropy) : null;
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: terrainBump,
      bumpScale: useBump ? (this.theme === 'snow' ? 0.14 : 0.28) : 0,
      roughness: this.theme === 'snow' ? 0.55 : 0.90,
      metalness: 0.02,
      envMapIntensity: this.theme === 'snow' ? 0.85 : 0.45
    });
    const groundMesh = new THREE.Mesh(terrainGeo, groundMat);
    groundMesh.position.set(cx, 0, cz);
    groundMesh.receiveShadow = this.quality.shadows;
    this.group.add(groundMesh);

    // Liquid plane: shimmering PBR ocean, jungle river, frozen lake, desert basin, or glowing molten lava!
    this.waterTex = createLiquidTexture(this.config.waterColor, this.theme, this.anisotropy);
    this.waterBumpTex = (useBump && this.theme !== 'desert') ? createSurfaceBumpTexture('water', this.anisotropy) : null;
    const waterGeo = new THREE.PlaneGeometry(1850, 1850, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);

    const isNightVolcano = this.theme === 'volcano' && Boolean(this.timeProfile?.isNight);
    const waterMat = this.theme === 'volcano'
      ? new THREE.MeshStandardMaterial({
        map: this.waterTex,
        emissive: 0xff4500,
        emissiveMap: this.waterTex,
        emissiveIntensity: isNightVolcano ? 1.45 : 0.85,
        bumpMap: this.waterBumpTex,
        bumpScale: 0.35,
        roughness: 0.38,
        metalness: 0.1
      })
      : new THREE.MeshStandardMaterial({
        map: this.waterTex,
        bumpMap: this.waterBumpTex,
        bumpScale: this.theme === 'snow' ? 0.16 : 0.32,
        color: 0xffffff,
        roughness: this.theme === 'desert' ? 0.92 : (this.theme === 'snow' ? 0.12 : 0.16),
        metalness: this.theme === 'desert' ? 0.0 : 0.24,
        envMapIntensity: this.theme === 'desert' ? 0.25 : 1.5,
        transparent: this.theme !== 'desert',
        opacity: this.theme === 'desert' ? 1.0 : 0.92
      });

    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.set(cx, this.theme === 'desert' ? -1.4 : -0.68, cz);
    this.group.add(this.waterMesh);
  }

  _buildRibbonGeometry(innerOffset, outerOffset, yLift, vRepeatPerUnit, startIdx = 0, endIdx = null) {
    const N = this.samples.length;
    const end = endIdx === null ? N : endIdx;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    let vCoord = 0;
    let vertRow = 0;

    for (let i = startIdx; i <= end; i++) {
      const s = this.samples[i % N];
      if (i > startIdx) {
        const prev = this.samples[(i - 1 + N) % N];
        vCoord += s.pos.distanceTo(prev.pos) * vRepeatPerUnit;
      }

      const sRight = s.surfaceRight || s.right;
      const sNorm = s.surfaceNormal || UP;
      const pL = new THREE.Vector3().copy(s.pos).addScaledVector(sRight, innerOffset).addScaledVector(sNorm, yLift);
      const pR = new THREE.Vector3().copy(s.pos).addScaledVector(sRight, outerOffset).addScaledVector(sNorm, yLift);

      positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      normals.push(sNorm.x, sNorm.y, sNorm.z, sNorm.x, sNorm.y, sNorm.z);
      uvs.push(0, vCoord, 1, vCoord);

      if (i < end) {
        const a = vertRow * 2;
        const b = vertRow * 2 + 1;
        const c = (vertRow + 1) * 2;
        const d = (vertRow + 1) * 2 + 1;
        indices.push(a, b, c, b, d, c);
      }
      vertRow++;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _buildRoadAndCurbs() {
    const halfW = this.config.roadWidth * 0.5;
    const curbW = 1.45;
    const useBump = Boolean(this.quality.bumpMaps);

    const roadGeo = this._buildRibbonGeometry(-halfW, halfW, 0.04, 0.055);
    const roadTex = createRoadTexture(this.config.asphaltColor, this.theme, this.anisotropy);
    const roadBump = useBump ? createSurfaceBumpTexture('road', this.anisotropy) : null;
    const roadRoughness = {
      beach: 0.70,
      jungle: 0.80,
      desert: 0.84,
      snow: 0.22,
      volcano: 0.64,
      skyfall: 0.66
    }[this.theme] ?? 0.72;
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      bumpMap: roadBump,
      bumpScale: useBump ? (this.theme === 'snow' ? 0.06 : 0.14) : 0,
      roughness: roadRoughness,
      metalness: this.theme === 'snow' ? 0.18 : 0.06,
      envMapIntensity: this.theme === 'snow' ? 1.45 : 0.75
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = this.quality.shadows;
    this.group.add(roadMesh);

    const curbTex = createCurbTexture(this.config.curbColorA, this.config.curbColorB, this.anisotropy);
    const curbMat = new THREE.MeshStandardMaterial({
      map: curbTex,
      roughness: 0.52,
      metalness: 0.05,
      envMapIntensity: 0.85
    });

    const leftCurb = new THREE.Mesh(this._buildRibbonGeometry(-(halfW + curbW), -halfW + 0.05, 0.07, 0.22), curbMat);
    const rightCurb = new THREE.Mesh(this._buildRibbonGeometry(halfW - 0.05, halfW + curbW, 0.07, 0.22), curbMat);
    leftCurb.receiveShadow = this.quality.shadows;
    rightCurb.receiveShadow = this.quality.shadows;
    this.group.add(leftCurb, rightCurb);

    // Solid 3D Viaduct Underside Deck, Box-Girder Side Walls, Tall Support Pylons & Final Jump Arch for Extreme 3D Tracks!
    if (this.config.isExtreme3D) {
      this._buildExtremeViaductAndJump();
    }
  }

  _buildExtremeViaductAndJump() {
    const N = this.samples.length;
    const halfW = this.config.roadWidth * 0.5 + 1.55;
    const deckThick = 2.4;

    // Build continuous closed 3D side walls + underside beam along the entire elevated spline (ZERO gaps!)
    const positions = [];
    const indices = [];
    let row = 0;
    for (let i = 0; i <= N; i++) {
      const s = this.samples[i % N];
      const sr = s.surfaceRight || s.right;
      const sn = s.surfaceNormal || UP;

      const tl = s.pos.clone().addScaledVector(sr, -halfW).addScaledVector(sn, 0.02);
      const tr = s.pos.clone().addScaledVector(sr, halfW).addScaledVector(sn, 0.02);
      const br = s.pos.clone().addScaledVector(sr, halfW * 0.78).addScaledVector(sn, -deckThick);
      const bl = s.pos.clone().addScaledVector(sr, -halfW * 0.78).addScaledVector(sn, -deckThick);

      positions.push(
        tl.x, tl.y, tl.z,
        bl.x, bl.y, bl.z,
        br.x, br.y, br.z,
        tr.x, tr.y, tr.z
      );

      if (i < N) {
        const a = row * 4;
        const b = (row + 1) * 4;
        // Left side skirt, Underside beam, Right side skirt
        indices.push(
          a + 0, a + 1, b + 0, a + 1, b + 1, b + 0,
          a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
          a + 2, a + 3, b + 2, a + 3, b + 3, b + 2
        );
      }
      row++;
    }

    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    deckGeo.setIndex(indices);
    deckGeo.computeVertexNormals();
    const viaductPalettes = {
      beach: { deck: 0x8d5524, pylon: 0xbc8a5f, collar: 0xff9f1c, gateA: 0x00f5d4, gateB: 0xffe047 },
      jungle: { deck: 0x4a3b2c, pylon: 0x5c6760, collar: 0x52b788, gateA: 0x74c69d, gateB: 0xffe66d },
      desert: { deck: 0x8c4a27, pylon: 0xb5653d, collar: 0xf4a261, gateA: 0xff9f1c, gateB: 0xfefae0 },
      snow: { deck: 0x3b82f6, pylon: 0x93c5fd, collar: 0x38bdf8, gateA: 0x38bdf8, gateB: 0xffffff },
      volcano: { deck: 0x26202b, pylon: 0x3b2c35, collar: 0xff5400, gateA: 0xff5400, gateB: 0xffd166 },
      skyfall: { deck: 0x334155, pylon: 0x64748b, collar: 0xff5a36, gateA: 0x00f5d4, gateB: 0xffe047 }
    };
    const pal = viaductPalettes[this.theme] || viaductPalettes.skyfall;

    const deckMat = new THREE.MeshStandardMaterial({
      color: pal.deck,
      roughness: 0.75,
      metalness: 0.22,
      side: THREE.DoubleSide
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    this.group.add(deckMesh);

    // Tall Concrete/Stone/Timber Support Pylons descending from elevated spans down into the valley floor
    const pylonMat = new THREE.MeshLambertMaterial({ color: pal.pylon });
    const collarMat = new THREE.MeshLambertMaterial({ color: pal.collar });
    const jumpZones = this.resolvedJumpZones || this.config.jumpZones || [];
    const inAnyGap = (frac) => jumpZones.some((jz) => frac >= jz.gapStart - 0.01 && frac <= jz.gapEnd + 0.01);

    for (let i = 10; i < N - 6; i += 14) {
      const s = this.samples[i];
      if (s.pos.y < 6.5 || inAnyGap(s.fraction)) continue;
      const pylonH = s.pos.y + 8.5;
      const colGeo = new THREE.CylinderGeometry(1.15, 1.65, pylonH, 8);
      for (const side of [-1, 1]) {
        const basePt = s.pos.clone().addScaledVector(s.right, side * (halfW * 0.56));
        const col = new THREE.Mesh(colGeo, pylonMat);
        col.position.set(basePt.x, basePt.y - deckThick - pylonH * 0.5 + 0.6, basePt.z);
        this.group.add(col);
      }
      const cap = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.4, 1.35, 2.2), collarMat);
      cap.position.set(s.pos.x, s.pos.y - deckThick - 0.35, s.pos.z);
      cap.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      this.group.add(cap);
    }

    // Jump Ramp Launch Gates, Glowing Aerial Hoops & Landing Beacons!
    for (const jz of jumpZones) {
      const sLaunch = this.getSampleAtFraction(jz.launchFrac);
      const sLand = this.getSampleAtFraction(jz.landFrac);
      const yaw = Math.atan2(-sLaunch.tangent.x, -sLaunch.tangent.z);

      const gateGroup = new THREE.Group();
      gateGroup.position.copy(sLaunch.pos);
      gateGroup.rotation.y = yaw;
      const neonGoldMat = new THREE.MeshBasicMaterial({ color: pal.gateB });
      const neonCyanMat = new THREE.MeshBasicMaterial({ color: pal.gateA });
      const archPillarGeo = new THREE.CylinderGeometry(0.55, 0.72, 10.5, 8);
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(archPillarGeo, neonCyanMat);
        p.position.set(side * (this.config.roadWidth * 0.5 + 1.2), 5.0, 0);
        gateGroup.add(p);
      }
      const topArc = new THREE.Mesh(new THREE.TorusGeometry(this.config.roadWidth * 0.5 + 1.2, 0.52, 8, 20, Math.PI), neonGoldMat);
      topArc.position.set(0, 9.6, 0);
      gateGroup.add(topArc);
      this.group.add(gateGroup);

      // 3 Giant Floating Glowing Sky-Hoops along the parabolic jump flight path!
      for (let k = 1; k <= 3; k++) {
        const t = k / 4;
        const frac = THREE.MathUtils.lerp(jz.gapStart, jz.gapEnd, t);
        const sAir = this.getSampleAtFraction(frac);
        const arcLift = Math.sin(t * Math.PI) * 10.5 + 4.5;
        const hoop = new THREE.Mesh(
          new THREE.TorusGeometry(7.2, 0.42, 8, 28),
          k === 2 ? neonGoldMat : neonCyanMat
        );
        hoop.position.set(sAir.pos.x, Math.max(sLaunch.pos.y, sAir.pos.y) + arcLift - 2.0, sAir.pos.z);
        hoop.rotation.y = Math.atan2(-sAir.tangent.x, -sAir.tangent.z);
        this.group.add(hoop);
      }

      // Bright Landing Zone Beacons at landing terrace
      const landGroup = new THREE.Group();
      landGroup.position.copy(sLand.pos);
      landGroup.rotation.y = Math.atan2(-sLand.tangent.x, -sLand.tangent.z);
      for (const side of [-1, 1]) {
        const marker = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 6), neonGoldMat);
        marker.position.set(side * (this.config.roadWidth * 0.5 + 1.5), 2.1, 0);
        landGroup.add(marker);
      }
      this.group.add(landGroup);
    }
  }

  _buildBridgeIfPresent() {
    const range = this.config.bridgeRange;
    if (!range) return;

    const N = this.samples.length;
    const startIdx = Math.floor(range[0] * N);
    const endIdx = Math.floor(range[1] * N);
    const halfW = this.config.roadWidth * 0.5;

    // Textured bridge deck slightly above main road
    const deckGeo = this._buildRibbonGeometry(-(halfW + 0.6), halfW + 0.6, 0.11, 0.12, startIdx, endIdx);
    const deckTex = createBridgeTexture(this.theme, this.anisotropy);
    const deckMat = this.theme === 'snow'
      ? new THREE.MeshPhongMaterial({ map: deckTex, shininess: 110, transparent: true, opacity: 0.92 })
      : new THREE.MeshLambertMaterial({ map: deckTex });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.receiveShadow = this.quality.shadows;
    this.group.add(deck);

    // Bridge side railings & support piers down into water/lava/chasm
    const pillarColor = this.theme === 'snow' ? 0xbae6fd : (this.theme === 'volcano' ? 0x262129 : (this.theme === 'skyfall' ? 0xe2e8f0 : 0x6f4518));
    const railColor = this.theme === 'snow' ? 0x38bdf8 : (this.theme === 'volcano' ? 0xff5400 : (this.theme === 'skyfall' ? 0x00f5d4 : 0x8b5a2b));
    const pillarMat = new THREE.MeshLambertMaterial({ color: pillarColor });
    const railMat = this.theme === 'skyfall'
      ? new THREE.MeshBasicMaterial({ color: railColor })
      : new THREE.MeshLambertMaterial({ color: railColor });
    const pillarGeo = new THREE.BoxGeometry(0.9, this.theme === 'skyfall' ? 3.2 : 6.5, 0.9);

    for (let i = startIdx; i < endIdx; i += 2) {
      const s = this.samples[i % N];
      const sNext = this.samples[(i + 2) % N];
      const sr = s.surfaceRight || s.right;
      const srNext = sNext.surfaceRight || sNext.right;
      for (const side of [-1, 1]) {
        const p1 = new THREE.Vector3().copy(s.pos).addScaledVector(sr, side * (halfW + 1.0));
        const p2 = new THREE.Vector3().copy(sNext.pos).addScaledVector(srNext, side * (halfW + 1.0));

        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(p1.x, p1.y + (this.theme === 'skyfall' ? 0.5 : -1.6), p1.z);
        this.group.add(pillar);

        const segLen = p1.distanceTo(p2);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, segLen + 0.3), railMat);
        rail.position.lerpVectors(p1, p2, 0.5);
        rail.position.y += 1.35;
        rail.lookAt(p2.x, p2.y + 1.35, p2.z);
        this.group.add(rail);
      }
    }

    // Iconic Suspension Towers / Archways on Elevated 3D Bridges across all biomes!
    if (this.theme === 'skyfall' || this.config.isExtreme3D) {
      const bridgeTowerPal = {
        beach: { leg: 0x8d5524, cap: 0xff9f1c, cable: 0xffe5b4 },
        jungle: { leg: 0x6f4518, cap: 0x52b788, cable: 0xd4a373 },
        desert: { leg: 0x9a3412, cap: 0xf4a261, cable: 0xfde68a },
        snow: { leg: 0xe0f2fe, cap: 0x0ea5e9, cable: 0x7dd3fc },
        volcano: { leg: 0x26202b, cap: 0xff5400, cable: 0xfb923c },
        skyfall: { leg: 0xf8fafc, cap: 0xff5a36, cable: 0xbae6fd }
      }[this.theme] || { leg: 0xf8fafc, cap: 0xff5a36, cable: 0xbae6fd };
      const towerMat = new THREE.MeshStandardMaterial({ color: bridgeTowerPal.leg, roughness: 0.4, metalness: 0.28 });
      const coralMat = new THREE.MeshStandardMaterial({ color: bridgeTowerPal.cap, roughness: 0.35, metalness: 0.25 });
      const cableMat = new THREE.MeshBasicMaterial({ color: bridgeTowerPal.cable });
      const towerFracs = [
        THREE.MathUtils.lerp(range[0], range[1], 0.26),
        THREE.MathUtils.lerp(range[0], range[1], 0.74)
      ];
      for (const tf of towerFracs) {
        const st = this.getSampleAtFraction(tf);
        const yaw = Math.atan2(-st.tangent.x, -st.tangent.z);
        const tGroup = new THREE.Group();
        tGroup.position.copy(st.pos);
        tGroup.rotation.y = yaw;

        const towerH = this.theme === 'skyfall' ? 30 : 22;
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, towerH, 2.0), towerMat);
          leg.position.set(side * (halfW + 2.1), towerH * 0.42, 0);
          tGroup.add(leg);
          const cap = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), coralMat);
          cap.position.set(side * (halfW + 2.1), towerH * 0.92 + 0.4, 0);
          tGroup.add(cap);

          for (const dz of [-20, -12, -5, 5, 12, 20]) {
            const pTop = new THREE.Vector3(side * (halfW + 2.1), towerH * 0.85, 0);
            const pDeck = new THREE.Vector3(side * (halfW + 1.1), 1.4, dz);
            const dir = new THREE.Vector3().subVectors(pDeck, pTop);
            const cMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, dir.length(), 5), cableMat);
            cMesh.position.copy(pTop).add(pDeck).multiplyScalar(0.5);
            cMesh.quaternion.setFromUnitVectors(UP, dir.normalize());
            tGroup.add(cMesh);
          }
        }
        const crossTop = new THREE.Mesh(new THREE.BoxGeometry((halfW + 2.1) * 2 + 2.2, 1.8, 1.8), coralMat);
        crossTop.position.set(0, towerH * 0.82, 0);
        const crossMid = new THREE.Mesh(new THREE.BoxGeometry((halfW + 2.1) * 2 + 1.2, 1.2, 1.4), towerMat);
        crossMid.position.set(0, towerH * 0.50, 0);
        tGroup.add(crossTop, crossMid);
        this.group.add(tGroup);
      }
    }
  }

  _buildTunnelsAndSurfaceZones() {
    const N = this.samples.length;
    const halfW = this.config.roadWidth * 0.5;

    // 1. 3D Natural Stone / Vine / Glowing Ice Tunnels following full 3D road curvature & slope!
    for (const tun of this.config.tunnelRanges || []) {
      const startIdx = Math.floor(tun.startFrac * N);
      const endIdx = Math.floor(tun.endFrac * N);
      const isIce = tun.style === 'ice';
      const isVolcano = tun.style === 'volcano';
      const archR = halfW + 2.4;

      const shellMat = isIce
        ? new THREE.MeshPhongMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.25, shininess: 110, transparent: true, opacity: 0.76, side: THREE.DoubleSide })
        : new THREE.MeshPhongMaterial({ color: isVolcano ? 0x2c222e : 0x4b5848, flatShading: true, side: THREE.DoubleSide });
      const ribMat = isIce
        ? new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
        : new THREE.MeshLambertMaterial({ color: isVolcano ? 0xff5400 : 0x2d6a4f });
      const lampMat = new THREE.MeshBasicMaterial({ color: isIce ? 0x38bdf8 : (isVolcano ? 0xff9f1c : 0xffe047) });

      // Continuous arched tunnel shell (8 radial segments around upper half-circle)
      const radSegs = 8;
      const positions = [];
      const indices = [];
      let row = 0;
      for (let i = startIdx; i <= endIdx; i += 2) {
        const s = this.samples[i % N];
        const sr = s.surfaceRight || s.right;
        const sn = s.surfaceNormal || UP;
        for (let r = 0; r <= radSegs; r++) {
          const ang = (r / radSegs) * Math.PI;
          const xOff = -Math.cos(ang) * archR;
          const yOff = Math.sin(ang) * (archR * 0.92);
          const pt = s.pos.clone().addScaledVector(sr, xOff).addScaledVector(sn, yOff);
          positions.push(pt.x, pt.y, pt.z);
        }
        if (i + 2 <= endIdx) {
          const stride = radSegs + 1;
          for (let r = 0; r < radSegs; r++) {
            const a = row * stride + r;
            const b = a + 1;
            const c = (row + 1) * stride + r;
            const d = c + 1;
            indices.push(a, c, b, b, c, d);
          }
        }
        row++;
      }
      const tunGeo = new THREE.BufferGeometry();
      tunGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      tunGeo.setIndex(indices);
      tunGeo.computeVertexNormals();
      this.group.add(new THREE.Mesh(tunGeo, shellMat));

      // Interior structural ribs & glowing ceiling beacons for vivid sense of speed inside tunnel!
      for (let i = startIdx; i <= endIdx; i += 6) {
        const s = this.samples[i % N];
        const rib = new THREE.Mesh(new THREE.TorusGeometry(archR - 0.35, 0.45, 6, 14, Math.PI), ribMat);
        rib.position.copy(s.pos);
        rib.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
        this.group.add(rib);

        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), lampMat);
        lamp.position.copy(s.pos).addScaledVector(s.surfaceNormal || UP, archR * 0.85);
        this.group.add(lamp);
      }
    }

    // 2. Real Drivable 3D Biome Surface Zones (Wet, Mud, Sand, Glare Ice, Scorching Hot Road!)
    const zoneStyles = {
      wet: { color: 0x38bdf8, opacity: 0.48, emissive: 0x0284c7, emissiveIntensity: 0.25 },
      mud: { color: 0x5c3a21, opacity: 0.86, emissive: 0x2b190d, emissiveIntensity: 0.05 },
      sand: { color: 0xe9b45e, opacity: 0.84, emissive: 0xb45309, emissiveIntensity: 0.08 },
      ice: { color: 0xbae6fd, opacity: 0.72, emissive: 0x38bdf8, emissiveIntensity: 0.35 },
      hot: { color: 0xff5400, opacity: 0.72, emissive: 0xff3c00, emissiveIntensity: 0.75 }
    };
    for (const sz of this.config.surfaceZones || []) {
      const st = zoneStyles[sz.type] || zoneStyles.wet;
      const startIdx = Math.floor(sz.startFrac * N);
      const endIdx = Math.floor(sz.endFrac * N);
      const wHalf = halfW * (sz.widthFactor || 0.88);
      const geo = this._buildRibbonGeometry(-wHalf, wHalf, 0.10, 0.08, startIdx, endIdx);
      const mat = new THREE.MeshPhongMaterial({
        color: st.color,
        emissive: st.emissive,
        emissiveIntensity: st.emissiveIntensity,
        shininess: sz.type === 'ice' || sz.type === 'wet' ? 120 : 25,
        transparent: true,
        opacity: st.opacity
      });
      this.group.add(new THREE.Mesh(geo, mat));
    }
  }

  _buildStartFinishLine() {
    const s = this.samples[0];
    const halfW = this.config.roadWidth * 0.5;

    const container = new THREE.Group();
    container.position.copy(s.pos);
    container.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

    const checkTex = createCheckeredTexture(this.anisotropy);
    checkTex.repeat.set(2, 1);
    const stripGeo = new THREE.PlaneGeometry(this.config.roadWidth, 3.6);
    stripGeo.rotateX(-Math.PI / 2);
    const strip = new THREE.Mesh(stripGeo, new THREE.MeshLambertMaterial({ map: checkTex }));
    strip.position.y = 0.09;
    container.add(strip);

    const pillarHex = { beach: 0x8d5524, jungle: 0x582f0e, desert: 0xbc6c25, snow: 0x0284c7, volcano: 0x2b262d }[this.theme] || 0x8d5524;
    const pillarGeo = new THREE.CylinderGeometry(0.65, 0.85, 11, 10);
    const pillarMat = new THREE.MeshLambertMaterial({ color: pillarHex });
    const ringMat = new THREE.MeshLambertMaterial({ color: this.config.curbColorA });
    const ringGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.7, 10);

    for (const side of [-1, 1]) {
      const px = side * (halfW + 2.4);
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, 5.4, 0);
      pillar.castShadow = this.quality.shadows;
      container.add(pillar);

      for (const ry of [2.2, 6.2, 9.6]) {
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(px, ry, 0);
        container.add(ring);
      }
    }

    const bannerTex = createBannerTexture(this.config.name, this.theme, this.anisotropy);
    const bannerGeo = new THREE.BoxGeometry(this.config.roadWidth + 6.4, 3.2, 0.7);
    const sideMat = new THREE.MeshLambertMaterial({ color: this.config.curbColorA });
    const frontMat = new THREE.MeshBasicMaterial({ map: bannerTex });
    const banner = new THREE.Mesh(bannerGeo, [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat]);
    banner.position.set(0, 9.8, 0);
    banner.castShadow = this.quality.shadows;
    container.add(banner);

    const lightBox = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 1.1, 0.8),
      new THREE.MeshLambertMaterial({ color: 0x1e222d })
    );
    lightBox.position.set(0, 7.6, 0);
    container.add(lightBox);

    const bulbGeo = new THREE.SphereGeometry(0.28, 10, 10);
    this.startLightBulbs = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x3a3f4b });
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set((i - 1) * 1.4, 7.6, 0.42);
      this.startLightBulbs.push(mat);
      container.add(bulb);
    }

    this.group.add(container);
  }

  setStartLights(stage) {
    if (!this.startLightBulbs) return;
    this.startLightBulbs.forEach((mat, idx) => {
      if (stage === 4) mat.color.setHex(0x2eff66);
      else if (stage > idx) mat.color.setHex(0xff3333);
      else mat.color.setHex(0x3a3f4b);
    });
  }

  _buildBoostPads() {
    this.boostPadTex = createBoostPadTexture(this.anisotropy);
    const padGeo = new THREE.PlaneGeometry(4.6, 7.2);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshBasicMaterial({
      map: this.boostPadTex,
      transparent: true,
      opacity: 0.94
    });

    const alignPadToSample = (mesh, s, lift = 0.14) => {
      const sn = s.surfaceNormal || UP;
      const sr = s.surfaceRight || s.right;
      const fwd = (s.tangent3D || s.tangent).clone().normalize();
      mesh.position.copy(s.pos).addScaledVector(sn, lift);
      const basis = new THREE.Matrix4().makeBasis(sr, sn, fwd.clone().negate());
      mesh.quaternion.setFromRotationMatrix(basis);
    };

    const N = this.samples.length;
    for (const frac of this.config.boostPadFractions || []) {
      const idx = Math.floor(frac * N) % N;
      const s = this.samples[idx];
      const pad = new THREE.Mesh(padGeo, padMat);
      alignPadToSample(pad, s, 0.14);
      this.group.add(pad);

      this.boostPads.push({ pos: s.pos.clone(), radius: 4.9, fraction: frac });
    }

    // Also render visible boost pad meshes for secret shortcut & alt-route turbo strips!
    for (const padData of this.boostPads) {
      if (!padData.isSecret && !padData.isAlt) continue;
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.scale.set(0.82, 1, 0.85);
      pad.position.copy(padData.pos);
      pad.position.y += 0.16;
      const ref = this.getSampleAtFraction(padData.fraction);
      pad.rotation.y = Math.atan2(-ref.tangent.x, -ref.tangent.z);
      this.group.add(pad);
    }
  }

  _buildRegionalLandmarks() {
    // 1. Jungle Rush: Animated 3D Cascading Waterfall & Ancient Stone Ruins Archways
    if (this.theme === 'jungle') {
      const wfSample = this.getSampleAtFraction(0.37);
      const wfPos = wfSample.pos.clone().addScaledVector(wfSample.right, -28);

      // Cliff rock behind waterfall
      const cliff = new THREE.Mesh(
        new THREE.BoxGeometry(18, 22, 12),
        new THREE.MeshPhongMaterial({ color: 0x5c6760, flatShading: true })
      );
      cliff.position.set(wfPos.x, 9, wfPos.z);
      cliff.lookAt(wfSample.pos.x, 9, wfSample.pos.z);
      this.group.add(cliff);

      // Animated waterfall curtain
      const wfCanvas = document.createElement('canvas');
      wfCanvas.width = 128;
      wfCanvas.height = 256;
      const ctx = wfCanvas.getContext('2d');
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, 0, 128, 256);
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      for (let i = 0; i < 18; i++) {
        ctx.fillRect(Math.random() * 114, Math.random() * 220, 10, 44);
      }
      this.waterfallTex = FKR.configureSharpTexture(new THREE.CanvasTexture(wfCanvas), this.anisotropy);
      this.waterfallTex.wrapS = THREE.RepeatWrapping;
      this.waterfallTex.wrapT = THREE.RepeatWrapping;

      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(11, 21),
        new THREE.MeshBasicMaterial({ map: this.waterfallTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      curtain.position.set(wfPos.x, 9.5, wfPos.z);
      curtain.lookAt(wfSample.pos.x, 9.5, wfSample.pos.z);
      curtain.translateZ(6.2);
      this.group.add(curtain);

      // Ancient Stone Ruins Archway framing the Jungle Ruins Shortcut
      if (this.shortcutSamples.length > 12) {
        const mid = this.shortcutSamples[Math.floor(this.shortcutSamples.length * 0.5)];
        const ruinMat = new THREE.MeshPhongMaterial({ color: 0x6b7280, flatShading: true });
        const arch = new THREE.Group();
        arch.position.copy(mid.pos);
        arch.rotation.y = Math.atan2(-mid.tangent.x, -mid.tangent.z);
        for (const side of [-1, 1]) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.5, 1.4), ruinMat);
          p.position.set(side * 4.5, 3.75, 0);
          arch.add(p);
        }
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.5, 1.8), ruinMat);
        topBeam.position.set(0, 7.6, 0);
        arch.add(topBeam);
        this.group.add(arch);
      }
    }

    // 2. Desert Canyon: Towering Narrow Gorge Arch over the Desert Shortcut
    if (this.theme === 'desert' && this.shortcutSamples.length > 10) {
      const mid = this.shortcutSamples[Math.floor(this.shortcutSamples.length * 0.5)];
      const redMat = new THREE.MeshPhongMaterial({ color: 0xc2592d, flatShading: true });
      const arch = new THREE.Group();
      arch.position.copy(mid.pos);
      arch.rotation.y = Math.atan2(-mid.tangent.x, -mid.tangent.z);
      for (const side of [-1, 1]) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 9.5, 6), redMat);
        spire.position.set(side * 4.6, 4.6, 0);
        arch.add(spire);
      }
      const bridgeStone = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.0, 2.4), redMat);
      bridgeStone.position.set(0, 8.6, 0);
      arch.add(bridgeStone);
      this.group.add(arch);
    }

    // 3. Snow Mountain: Sparkling Ice Crystal Arch over Snow Shortcut
    if (this.theme === 'snow' && this.shortcutSamples.length > 10) {
      const mid = this.shortcutSamples[Math.floor(this.shortcutSamples.length * 0.5)];
      const iceMat = new THREE.MeshPhongMaterial({ color: 0x7dd3fc, flatShading: true, shininess: 100 });
      const arch = new THREE.Group();
      arch.position.copy(mid.pos);
      arch.rotation.y = Math.atan2(-mid.tangent.x, -mid.tangent.z);
      for (const side of [-1, 1]) {
        const crystal = new THREE.Mesh(new THREE.ConeGeometry(1.5, 8.2, 5), iceMat);
        crystal.position.set(side * 4.7, 4.1, 0);
        arch.add(crystal);
      }
      this.group.add(arch);
    }

    // 4. Volcano Island: Glowing Heat Vent Zones (Area Panas!) on track
    if (this.theme === 'volcano') {
      const ventGeo = new THREE.RingGeometry(2.0, 3.6, 16);
      ventGeo.rotateX(-Math.PI / 2);
      const ventMat = new THREE.MeshBasicMaterial({ color: 0xff5400, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      for (const f of [0.22, 0.50, 0.75]) {
        const s = this.getSampleAtFraction(f);
        const vent = new THREE.Mesh(ventGeo, ventMat);
        vent.position.copy(s.pos);
        vent.position.y += 0.14;
        this.group.add(vent);
        this.heatVentMeshes.push({ mesh: vent, pos: s.pos.clone(), radius: 3.8 });
      }
    }

    // 4. Skyfall Extreme: Twin Towering Tropical Waterfalls, Spiral Peak Mountain Spire & Gorge Clouds!
    if (this.theme === 'skyfall') {
      // Animated waterfall sheet texture
      const wfCanvas = document.createElement('canvas');
      wfCanvas.width = 128;
      wfCanvas.height = 256;
      const wCtx = wfCanvas.getContext('2d');
      wCtx.fillStyle = '#06b6d4';
      wCtx.fillRect(0, 0, 128, 256);
      wCtx.fillStyle = 'rgba(224, 247, 255, 0.72)';
      for (let x = 8; x < 128; x += 22) {
        wCtx.fillRect(x, 0, 10, 256);
      }
      this.waterfallTex = FKR.configureSharpTexture(new THREE.CanvasTexture(wfCanvas), 4);
      this.waterfallTex.wrapS = THREE.RepeatWrapping;
      this.waterfallTex.wrapT = THREE.RepeatWrapping;

      const rockMat = new THREE.MeshPhongMaterial({ color: 0x4b5563, flatShading: true });
      const mossCapMat = new THREE.MeshLambertMaterial({ color: 0x2d6a4f });
      const wfMat = new THREE.MeshBasicMaterial({ map: this.waterfallTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
      const mistMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 });

      // Twin colossal cliff waterfalls framing Sky Bridge & The Drop chasm!
      const wfSpecs = [
        { frac: 0.44, side: -1, dist: 56, height: 68, width: 16 },
        { frac: 0.57, side: 1, dist: 52, height: 62, width: 14 }
      ];
      for (const spec of wfSpecs) {
        const s = this.getSampleAtFraction(spec.frac);
        const pos = s.pos.clone().addScaledVector(s.right, spec.side * spec.dist);
        const cliff = new THREE.Mesh(new THREE.CylinderGeometry(spec.width * 0.75, spec.width * 1.25, spec.height, 7), rockMat);
        cliff.position.set(pos.x, spec.height * 0.46, pos.z);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(spec.width * 0.78, spec.width * 0.85, 4.5, 7), mossCapMat);
        cap.position.set(pos.x, spec.height * 0.96, pos.z);
        this.group.add(cliff, cap);

        const toRoad = new THREE.Vector3().subVectors(s.pos, pos).setY(0).normalize();
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(spec.width * 0.72, spec.height), wfMat);
        sheet.position.set(pos.x + toRoad.x * (spec.width * 0.88), spec.height * 0.48, pos.z + toRoad.z * (spec.width * 0.88));
        sheet.lookAt(s.pos.x, spec.height * 0.48, s.pos.z);
        this.group.add(sheet);

        // Misty spray clouds at waterfall splashdown base
        for (let m = 0; m < 3; m++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(5.5 + m * 1.5, 8, 6), mistMat);
          puff.position.set(
            sheet.position.x + (m - 1) * 5.5,
            2.2 + m * 0.8,
            sheet.position.z + (m - 1) * 3.0
          );
          this.group.add(puff);
        }
      }

      // Giant Spiral Peak Mountain Rock Spire rising dramatically inside the center of Spiral Peak!
      const spirePos = new THREE.Vector3(-124, 0, -48);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(28, 76, 8), rockMat);
      spire.position.set(spirePos.x, 34, spirePos.z);
      const spireCap = new THREE.Mesh(new THREE.ConeGeometry(16, 20, 8), mossCapMat);
      spireCap.position.set(spirePos.x, 58, spirePos.z);
      this.group.add(spire, spireCap);

      // Low-altitude misty tropical clouds drifting strictly under Sky Bridge gorge (Y = 14..22m, Z > 145) so they NEVER cross the road!
      const lowCloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
      const lowPuffGeo = new THREE.SphereGeometry(1, 8, 6);
      const lowRand = mulberry32(7731);
      for (let c = 0; c < 6; c++) {
        const cg = new THREE.Group();
        for (let p = 0; p < 3; p++) {
          const m = new THREE.Mesh(lowPuffGeo, lowCloudMat);
          const sc = 7 + lowRand() * 6;
          m.scale.set(sc * 1.5, sc * 0.55, sc);
          m.position.set((p - 1) * 8, lowRand() * 1.6, (lowRand() - 0.5) * 5);
          cg.add(m);
        }
        cg.position.set(20 + c * 32 + lowRand() * 15, 16 + lowRand() * 8, 185 + (lowRand() - 0.5) * 55);
        this.group.add(cg);
      }
    }
  }

  _buildMovingObstaclesAndPlatform() {
    // 1. Theme-appropriate Moving Obstacles patrolling smoothly across the road (REAL collision!)
    const fracs = this.config.movingObstacleFracs || [];
    const halfRoad = this.config.roadWidth * 0.5;

    fracs.forEach((frac, idx) => {
      const s = this.getSampleAtFraction(frac);
      const mesh = new THREE.Group();

      if (this.theme === 'beach') {
        // Giant Cartoon Beach Crab scuttling laterally!
        const crabMat = new THREE.MeshPhongMaterial({ color: 0xff4d2e, shininess: 50 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 8), crabMat);
        body.scale.set(1.3, 0.65, 1.0);
        body.position.y = 0.9;
        mesh.add(body);
        const clawGeo = new THREE.SphereGeometry(0.48, 8, 6);
        for (const side of [-1, 1]) {
          const claw = new THREE.Mesh(clawGeo, crabMat);
          claw.position.set(side * 1.6, 1.1, -0.75);
          mesh.add(claw);
        }
      } else if (this.theme === 'snow') {
        // Giant Rolling Cartoon Snowball!
        const ball = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.45, 1),
          new THREE.MeshPhongMaterial({ color: 0xf8fafc, flatShading: true, shininess: 40 })
        );
        ball.position.y = 1.45;
        mesh.add(ball);
      } else if (this.theme === 'desert') {
        // Giant Rolling Sandstone / Tumbleweed Boulder!
        const boulder = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.4, 0),
          new THREE.MeshPhongMaterial({ color: 0xb45309, flatShading: true })
        );
        boulder.position.y = 1.4;
        mesh.add(boulder);
      } else if (this.theme === 'volcano') {
        // Glowing Magma Roller!
        const magma = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.4, 0),
          new THREE.MeshPhongMaterial({ color: 0x262129, emissive: 0xff4500, emissiveIntensity: 0.65, flatShading: true })
        );
        magma.position.y = 1.4;
        mesh.add(magma);
      } else {
        // Jungle Moving Wooden Log Roller!
        const logMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 0.95, 3.4, 10),
          new THREE.MeshLambertMaterial({ color: 0x6f4518 })
        );
        logMesh.rotation.x = Math.PI / 2;
        logMesh.position.y = 0.98;
        mesh.add(logMesh);
      }

      mesh.position.copy(s.pos);
      this.group.add(mesh);

      this.movingObstacles.push({
        mesh,
        center: s.pos.clone(),
        right: s.right.clone(),
        amp: Math.max(4.0, halfRoad - 2.4),
        speed: 1.25 + (idx % 3) * 0.28,
        phase: idx * 2.1,
        radius: 1.9,
        pos: s.pos.clone()
      });
    });

    // 2. Moving Bridge Platform (glides laterally on bridge, granting Turbo Surge when driven over!)
    const mp = this.config.movingPlatform;
    if (mp) {
      const s = this.getSampleAtFraction(mp.frac);
      const platColor = mp.style === 'ice' ? 0x38bdf8 : (mp.style === 'volcano' ? 0xff6b00 : 0xffbe0b);
      const platGroup = new THREE.Group();
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.36, 9.5),
        new THREE.MeshPhongMaterial({ color: platColor, emissive: platColor, emissiveIntensity: 0.22, shininess: 80 })
      );
      deck.position.y = 0.22;
      platGroup.add(deck);
      platGroup.position.copy(s.pos);
      platGroup.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      this.group.add(platGroup);

      this.movingPlatform = {
        mesh: platGroup,
        center: s.pos.clone(),
        right: s.right.clone(),
        amp: mp.amp,
        speed: mp.speed,
        pos: s.pos.clone(),
        radius: 4.5
      };
    }

    // 3. Falling / Avalanche / Rockslide Hazards (telegraphed warning ring -> fall -> brief impact -> reset!)
    const fbFracs = this.config.fallingBoulderFracs || [];
    const ringGeo = new THREE.RingGeometry(1.5, 2.5, 16);
    ringGeo.rotateX(-Math.PI / 2);
    const fbRingColor = this.theme === 'snow' ? 0x38bdf8 : (this.theme === 'desert' ? 0xf59e0b : 0xff2a00);
    const ringMat = new THREE.MeshBasicMaterial({ color: fbRingColor, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const rockGeo = new THREE.DodecahedronGeometry(this.theme === 'snow' ? 1.85 : 1.55, this.theme === 'snow' ? 1 : 0);
    const rockMat = this.theme === 'snow'
      ? new THREE.MeshPhongMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.15, flatShading: true })
      : (this.theme === 'desert'
        ? new THREE.MeshPhongMaterial({ color: 0xb45309, flatShading: true })
        : new THREE.MeshPhongMaterial({ color: 0x1f1921, emissive: 0xff3c00, emissiveIntensity: 0.55, flatShading: true }));

    fbFracs.forEach((frac, idx) => {
      const s = this.getSampleAtFraction(frac);
      const lateral = (idx % 2 === 0 ? -1 : 1) * 3.2;
      const landPos = s.pos.clone().addScaledVector(s.surfaceRight || s.right, lateral);

      const ring = new THREE.Mesh(ringGeo, ringMat.clone());
      ring.position.set(landPos.x, landPos.y + 0.18, landPos.z);
      this.group.add(ring);

      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(landPos.x, landPos.y + 30, landPos.z);
      rock.visible = false;
      this.group.add(rock);

      this.fallingBoulders.push({
        ring,
        rock,
        landPos,
        cycleTime: idx * 2.2,
        cycleLen: 7.2,
        radius: 2.2,
        activeImpact: false
      });
    });
  }

  _buildBiomeHazards() {
    const hazards = this.config.biomeHazards || [];
    const halfRoad = this.config.roadWidth * 0.5;

    for (let idx = 0; idx < hazards.length; idx++) {
      const hz = hazards[idx];
      const s = this.getSampleAtFraction(hz.frac);
      const sr = s.surfaceRight || s.right;
      const sn = s.surfaceNormal || UP;
      const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

      if (hz.type === 'wave_sweep') {
        // Animated 3D Tropical Ocean Wave sweeping rhythmically partway across the coastal road!
        const waveGroup = new THREE.Group();
        const waveBody = new THREE.Mesh(
          new THREE.CylinderGeometry(1.35, 1.85, 8.8, 10),
          new THREE.MeshPhongMaterial({ color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.25, shininess: 95, transparent: true, opacity: 0.85 })
        );
        waveBody.rotation.x = Math.PI / 2;
        waveBody.position.y = 1.1;
        const foamCrest = new THREE.Mesh(
          new THREE.BoxGeometry(1.3, 0.85, 8.6),
          new THREE.MeshLambertMaterial({ color: 0xf0f9ff })
        );
        foamCrest.position.set(-0.55, 2.05, 0);
        waveGroup.add(waveBody, foamCrest);
        waveGroup.position.copy(s.pos);
        waveGroup.rotation.y = yaw;
        this.group.add(waveGroup);

        this.waveHazards.push({
          mesh: waveGroup,
          center: s.pos.clone(),
          right: sr.clone(),
          side: hz.side || 1,
          phase: idx * 2.4,
          speed: 1.15,
          pos: s.pos.clone(),
          radius: 3.1
        });
      } else if (hz.type === 'geyser') {
        // Telegraphed Rhythmic Water Spout (Beach) or Lava Fountain (Volcano)!
        const isLava = hz.style === 'lava';
        const lat = (hz.lane ?? (idx % 2 === 0 ? -3.0 : 3.0));
        const basePos = s.pos.clone().addScaledVector(sr, lat);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.3, 2.2, 16),
          new THREE.MeshBasicMaterial({ color: isLava ? 0xff4500 : 0x38bdf8, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(basePos).addScaledVector(sn, 0.18);
        this.group.add(ring);

        const jetGroup = new THREE.Group();
        const colMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(1.05, 1.55, 9.5, 10),
          new THREE.MeshBasicMaterial({ color: isLava ? 0xff5400 : 0x38bdf8, transparent: true, opacity: 0.84 })
        );
        colMesh.position.y = 4.75;
        const capMesh = new THREE.Mesh(
          new THREE.SphereGeometry(1.8, 10, 8),
          new THREE.MeshBasicMaterial({ color: isLava ? 0xffe047 : 0xe0f2fe, transparent: true, opacity: 0.9 })
        );
        capMesh.position.y = 9.4;
        jetGroup.add(colMesh, capMesh);
        jetGroup.position.copy(basePos);
        jetGroup.visible = false;
        this.group.add(jetGroup);

        this.geyserHazards.push({
          ring,
          jetGroup,
          pos: basePos,
          isLava,
          cycleTime: idx * 2.1,
          cycleLen: 6.4,
          radius: 2.35,
          active: false
        });
      } else {
        // Fair half-road static obstacle (fallen_log, static_rock, ice_shard) ALWAYS leaving a wide open lane!
        const side = hz.side || (idx % 2 === 0 ? -1 : 1);
        const lat = side * (halfRoad * 0.48);
        const obsPos = s.pos.clone().addScaledVector(sr, lat);
        const obsGroup = new THREE.Group();
        obsGroup.position.copy(obsPos);
        obsGroup.rotation.y = yaw;

        if (hz.type === 'fallen_log') {
          const log = new THREE.Mesh(
            new THREE.CylinderGeometry(0.75, 0.85, 6.2, 10),
            new THREE.MeshLambertMaterial({ color: 0x6f4518 })
          );
          log.rotation.z = Math.PI / 2;
          log.position.y = 0.82;
          obsGroup.add(log);
        } else if (hz.type === 'ice_shard') {
          const shardMat = new THREE.MeshPhongMaterial({ color: 0xbae6fd, emissive: 0x0ea5e9, emissiveIntensity: 0.35, shininess: 120, flatShading: true });
          const mainShard = new THREE.Mesh(new THREE.ConeGeometry(1.45, 4.4, 5), shardMat);
          mainShard.position.y = 2.1;
          const subShard = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.9, 5), shardMat);
          subShard.position.set(1.1, 1.35, 0.5);
          subShard.rotation.z = -0.25;
          obsGroup.add(mainShard, subShard);
        } else {
          // Giant biome rock obstacle
          const rockCol = this.theme === 'desert' ? 0xb45309 : (this.theme === 'volcano' ? 0x26202b : 0x5c6760);
          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(1.85, 0),
            new THREE.MeshPhongMaterial({ color: rockCol, flatShading: true })
          );
          rock.scale.set(1.15, 0.95, 1.05);
          rock.position.y = 1.45;
          obsGroup.add(rock);
        }

        this.group.add(obsGroup);
        this.staticObstacles.push({
          mesh: obsGroup,
          pos: obsPos,
          radius: hz.type === 'fallen_log' ? 2.4 : 2.1
        });
      }
    }
  }

  _buildBarriersAndSigns() {
    const N = this.samples.length;
    const barrierDist = this.config.barrierOffset + 0.5;
    const postGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.55, 6);
    const postColor = this.theme === 'snow' ? 0x0369a1 : (this.theme === 'volcano' ? 0x262129 : (this.theme === 'skyfall' ? 0xe2e8f0 : 0x7f4f24));
    const postMat = new THREE.MeshLambertMaterial({ color: postColor });
    const railMatA = new THREE.MeshLambertMaterial({ color: this.config.curbColorA });
    const railMatB = new THREE.MeshLambertMaterial({ color: this.config.curbColorB });

    const step = this.quality.decorScale < 0.6 ? 4 : 3;
    const bridgeRange = this.config.bridgeRange;
    const jumpZones = this.resolvedJumpZones || this.config.jumpZones || [];
    const hasEnvModule = typeof FKR.TrackEnvironment === 'function';

    const postMats = [];
    const railAMats = [];
    const railBMats = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < N; i += step) {
      const s = this.samples[i];
      if (bridgeRange && s.fraction >= bridgeRange[0] && s.fraction <= bridgeRange[1]) continue;
      if (jumpZones.some((jz) => s.fraction >= jz.gapStart && s.fraction <= jz.gapEnd)) continue;
      const sNext = this.samples[(i + step) % N];
      const sr = s.surfaceRight || s.right;
      const sn = s.surfaceNormal || UP;
      const srNext = sNext.surfaceRight || sNext.right;
      const snNext = sNext.surfaceNormal || UP;

      for (const side of [-1, 1]) {
        // Leave clean barrier openings at Hidden Shortcut & Alternate Route entries/exits!
        const sc = this.config.shortcut;
        if (sc && side === sc.side && s.fraction >= sc.startFrac - 0.015 && s.fraction <= sc.endFrac + 0.015) continue;
        const ar = this.config.altRoute;
        if (ar && side === ar.side && s.fraction >= ar.startFrac - 0.015 && s.fraction <= ar.endFrac + 0.015) continue;

        const p1 = new THREE.Vector3().copy(s.pos).addScaledVector(sr, side * barrierDist);
        const p2 = new THREE.Vector3().copy(sNext.pos).addScaledVector(srNext, side * barrierDist);

        dummy.position.copy(p1).addScaledVector(sn, 0.62);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postMats.push(dummy.matrix.clone());

        const segLen = p1.distanceTo(p2);
        const r1 = p1.clone().addScaledVector(sn, 0.96);
        const r2 = p2.clone().addScaledVector(snNext, 0.96);
        dummy.position.lerpVectors(r1, r2, 0.5);
        dummy.scale.set(1, 1, segLen + 0.2);
        dummy.lookAt(r2);
        dummy.updateMatrix();
        if (((i / step) % 2) === 0) railAMats.push(dummy.matrix.clone());
        else railBMats.push(dummy.matrix.clone());
      }

      if (!hasEnvModule && Math.abs(s.curvature) > 0.11 && i % (step * 2) === 0) {
        const outerSide = s.curvature > 0 ? -1 : 1;
        const signPos = new THREE.Vector3().copy(s.pos).addScaledVector(sr, outerSide * (barrierDist + 1.2)).addScaledVector(sn, 1.85);
        const signGroup = new THREE.Group();
        signGroup.position.copy(signPos);
        signGroup.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

        const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.2), new THREE.MeshLambertMaterial({ color: 0xffd166 }));
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 0.24), new THREE.MeshLambertMaterial({ color: 0x1d2330 }));
        signGroup.add(board, stripe);
        this.group.add(signGroup);
      }
    }

    const emitInstanced = (geo, mat, mats) => {
      if (mats.length === 0) {
        geo.dispose();
        mat.dispose();
        return;
      }
      const im = new THREE.InstancedMesh(geo, mat, mats.length);
      for (let k = 0; k < mats.length; k++) im.setMatrixAt(k, mats[k]);
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      this.group.add(im);
    };
    const unitRailGeo = new THREE.BoxGeometry(0.28, 0.42, 1.0);
    emitInstanced(postGeo, postMat, postMats);
    emitInstanced(unitRailGeo, railMatA, railAMats);
    emitInstanced(unitRailGeo.clone(), railMatB, railBMats);
  }

  _isClearOfTrack(x, z, minClearance) {
    const minSq = minClearance * minClearance;
    for (let i = 0; i < this.samples.length; i += 2) {
      const p = this.samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    const routeMinSq = 9.5 * 9.5;
    for (const s of this.shortcutSamples) {
      const dx = x - s.pos.x;
      const dz = z - s.pos.z;
      if (dx * dx + dz * dz < routeMinSq) return false;
    }
    for (const s of this.altRouteSamples) {
      const dx = x - s.pos.x;
      const dz = z - s.pos.z;
      if (dx * dx + dz * dz < routeMinSq) return false;
    }
    return true;
  }

  // ---- Biome Prop Builders ----

  _createPalmTree(scale, rand) {
    const tree = new THREE.Group();
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x9c6644 });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x2ec44d, side: THREE.DoubleSide });
    const coconutMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });

    let curX = 0, curY = 0;
    const lean = (rand() - 0.5) * 0.45 + 0.22;
    for (let i = 0; i < 5; i++) {
      const h = 1.9 * scale;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry((0.45 - i * 0.065) * scale, (0.52 - i * 0.065) * scale, h, 7),
        trunkMat
      );
      const tilt = lean * (i + 1) * 0.14;
      seg.position.set(curX + Math.sin(tilt) * h * 0.5, curY + Math.cos(tilt) * h * 0.5, 0);
      seg.rotation.z = -tilt;
      seg.castShadow = this.quality.shadows;
      tree.add(seg);
      curX += Math.sin(tilt) * h * 0.92;
      curY += Math.cos(tilt) * h * 0.92;
    }

    const crown = new THREE.Group();
    crown.position.set(curX, curY, 0);
    const cocoGeo = new THREE.SphereGeometry(0.36 * scale, 7, 6);
    for (let c = 0; c < 3; c++) {
      const a = (c / 3) * Math.PI * 2;
      const coco = new THREE.Mesh(cocoGeo, coconutMat);
      coco.position.set(Math.cos(a) * 0.44 * scale, -0.25 * scale, Math.sin(a) * 0.44 * scale);
      crown.add(coco);
    }
    const frondGeo = new THREE.BoxGeometry(0.95 * scale, 0.12 * scale, 4.3 * scale);
    for (let f = 0; f < 7; f++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (f / 7) * Math.PI * 2 + rand() * 0.2;
      const frond = new THREE.Mesh(frondGeo, leafMat);
      frond.position.set(0, 0.1 * scale, 2.0 * scale);
      frond.rotation.x = 0.42 + rand() * 0.18;
      pivot.add(frond);
      crown.add(pivot);
    }
    tree.add(crown);
    tree.rotation.y = rand() * Math.PI * 2;
    return tree;
  }

  _createJungleTree(scale, rand) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45 * scale, 0.72 * scale, 6.2 * scale, 7),
      new THREE.MeshLambertMaterial({ color: 0x5c3d28 })
    );
    trunk.position.y = 3.1 * scale;
    trunk.castShadow = this.quality.shadows;
    g.add(trunk);

    const greens = [0x1b7a3d, 0x2d9b4f, 0x43b95d];
    for (let i = 0; i < 3; i++) {
      const canopy = new THREE.Mesh(
        new THREE.DodecahedronGeometry((3.1 - i * 0.65) * scale, 0),
        new THREE.MeshPhongMaterial({ color: greens[i], flatShading: true, shininess: 18 })
      );
      canopy.position.set((rand() - 0.5) * 0.9 * scale, (5.8 + i * 1.9) * scale, (rand() - 0.5) * 0.9 * scale);
      canopy.scale.y = 0.72;
      canopy.castShadow = this.quality.shadows;
      g.add(canopy);
    }
    return g;
  }

  _createDesertProp(scale, rand) {
    if (rand() < 0.48) {
      // Towering Canyon Mesa / Cliff Pillar
      const g = new THREE.Group();
      const colors = [0xc96535, 0xb8522a, 0xd98245];
      for (let i = 0; i < 3; i++) {
        const w = (7.5 - i * 1.8) * scale;
        const h = (3.8 + i * 1.1) * scale;
        const slab = new THREE.Mesh(
          new THREE.CylinderGeometry(w * 0.85, w, h, 7),
          new THREE.MeshPhongMaterial({ color: colors[i], flatShading: true, shininess: 12 })
        );
        slab.position.y = i * 3.4 * scale + h * 0.5;
        slab.castShadow = this.quality.shadows;
        g.add(slab);
      }
      return g;
    }
    // Cartoon Saguaro Cactus
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0x3b8c47 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.52 * scale, 4.4 * scale, 8), mat);
    body.position.y = 2.2 * scale;
    g.add(body);
    for (const side of [-1, 1]) {
      const armH = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.3 * scale, 1.3 * scale, 6), mat);
      armH.rotation.z = Math.PI / 2;
      armH.position.set(side * 0.8 * scale, (2.2 + side * 0.3) * scale, 0);
      const armV = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.28 * scale, 1.5 * scale, 6), mat);
      armV.position.set(side * 1.3 * scale, (2.8 + side * 0.3) * scale, 0);
      g.add(armH, armV);
    }
    g.rotation.y = rand() * Math.PI * 2;
    return g;
  }

  _createPineTree(scale) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35 * scale, 0.55 * scale, 2.4 * scale, 6),
      new THREE.MeshLambertMaterial({ color: 0x6b4423 })
    );
    trunk.position.y = 1.2 * scale;
    g.add(trunk);

    const pineMat = new THREE.MeshLambertMaterial({ color: 0x1e6045 });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

    for (let i = 0; i < 3; i++) {
      const r = (2.8 - i * 0.65) * scale;
      const h = (3.4 - i * 0.4) * scale;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), pineMat);
      cone.position.y = (3.4 + i * 2.1) * scale;
      cone.castShadow = this.quality.shadows;
      g.add(cone);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, h * 0.42, 8), snowMat);
      cap.position.y = (3.4 + i * 2.1 + h * 0.3) * scale;
      g.add(cap);
    }
    return g;
  }

  _createVolcanoCone(scale, rand) {
    const g = new THREE.Group();
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x2d2730 });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.8 * scale, 9.5 * scale, 14 * scale, 8), rockMat);
    cone.position.y = 7 * scale;
    cone.castShadow = this.quality.shadows;
    g.add(cone);

    const crater = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5 * scale, 2.5 * scale, 0.6 * scale, 8),
      new THREE.MeshBasicMaterial({ color: 0xff5400 })
    );
    crater.position.y = 14.0 * scale;
    g.add(crater);

    // Rising decorative smoke puffs
    const smokeMat = new THREE.MeshLambertMaterial({ color: 0x6b6068, transparent: true, opacity: 0.55 });
    for (let s = 0; s < 3; s++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry((1.8 + s * 0.7) * scale, 8, 6), smokeMat);
      puff.position.set((rand() - 0.5) * 1.4, (15.5 + s * 3.8) * scale, (rand() - 0.5) * 1.4);
      puff.userData = {
        baseY: 15.2 * scale,
        maxRise: 12 * scale,
        phase: rand() * 10,
        speed: 1.6 + rand() * 0.8
      };
      this.smokePuffs.push(puff);
      g.add(puff);
    }

    return g;
  }

  _createBeachUmbrella(colorA, colorB) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 4.2, 6),
      new THREE.MeshLambertMaterial({ color: 0xf4f4f4 })
    );
    pole.position.y = 2.1;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(2.8, 1.1, 8),
      new THREE.MeshLambertMaterial({ color: colorA })
    );
    canopy.position.y = 4.1;
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(2.65, 0.18, 6, 8),
      new THREE.MeshLambertMaterial({ color: colorB })
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 3.6;
    g.add(pole, canopy, trim);
    g.rotation.z = 0.12;
    return g;
  }

  _buildBiomeScenery() {
    let seed = 4242;
    for (let i = 0; i < this.config.id.length; i++) seed += this.config.id.charCodeAt(i) * (i + 17);
    const rand = mulberry32(seed);
    const minClear = this.config.barrierOffset + 5.2;
    const N = this.samples.length;

    const mainStep = Math.max(3, Math.round(5 / Math.max(0.45, this.quality.decorScale)));

    for (let i = 0; i < N; i += mainStep) {
      const s = this.samples[i];
      for (const side of [-1, 1]) {
        if (rand() > 0.70) continue;
        const offset = minClear + 3.0 + rand() * 25;
        const px = s.pos.x + s.right.x * side * offset;
        const pz = s.pos.z + s.right.z * side * offset;
        if (!this._isClearOfTrack(px, pz, minClear)) continue;

        const scale = 0.85 + rand() * 0.6;
        let obj;
        if (this.config.isExtreme3D) {
          // Grounded biome cliffs/pedestals rising from the gorge floor for ALL elevated 3D tracks (zero floating props!)
          if (offset < minClear + 9) continue;
          const spireH = 6 + rand() * Math.max(10, s.pos.y * 0.68);
          const group = new THREE.Group();
          const cliffCol = {
            beach: 0xc99c63,
            jungle: 0x4b5848,
            desert: 0xb5653d,
            snow: 0x93c5fd,
            volcano: 0x2f2933,
            skyfall: 0x52606d
          }[this.theme] || 0x52606d;
          const capCol = {
            beach: 0xe6b87c,
            jungle: 0x2d6a4f,
            desert: 0xd97706,
            snow: 0xf8fafc,
            volcano: 0x4a2525,
            skyfall: 0x2d6a4f
          }[this.theme] || 0x2d6a4f;

          const cliff = new THREE.Mesh(
            new THREE.CylinderGeometry(3.2 * scale, 6.2 * scale, spireH, 7),
            new THREE.MeshPhongMaterial({ color: cliffCol, flatShading: true })
          );
          cliff.position.y = spireH * 0.5 - 3.5;
          const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(3.4 * scale, 3.8 * scale, 1.8, 7),
            new THREE.MeshLambertMaterial({ color: capCol })
          );
          cap.position.y = spireH - 3.2;

          let topProp = null;
          if (this.theme === 'beach') topProp = this._createPalmTree(scale * 0.9, rand);
          else if (this.theme === 'jungle') topProp = this._createJungleTree(scale * 0.95, rand);
          else if (this.theme === 'desert') topProp = this._createDesertProp(scale * 0.9, rand);
          else if (this.theme === 'snow') topProp = this._createPineTree(scale * 0.95);
          else if (this.theme === 'volcano') topProp = rand() < 0.32 ? this._createVolcanoCone(0.65 + rand() * 0.45, rand) : null;
          else topProp = rand() > 0.45 ? this._createJungleTree(scale * 0.9, rand) : this._createPalmTree(scale * 0.9, rand);

          group.add(cliff, cap);
          if (topProp) {
            topProp.position.y = spireH - 2.6;
            group.add(topProp);
          }
          group.position.set(px, 0, pz);
          this.group.add(group);
          continue;
        } else if (this.theme === 'jungle') {
          obj = this._createJungleTree(scale, rand);
        } else if (this.theme === 'desert') {
          obj = this._createDesertProp(scale, rand);
        } else if (this.theme === 'snow') {
          obj = this._createPineTree(scale);
        } else if (this.theme === 'volcano') {
          if (rand() < 0.25) {
            obj = this._createVolcanoCone(0.8 + rand() * 0.7, rand);
          } else {
            // Obsidian spire rock
            obj = new THREE.Mesh(
              new THREE.ConeGeometry(2.2 * scale, 6.2 * scale, 6),
              new THREE.MeshLambertMaterial({ color: 0x2f2933 })
            );
            obj.position.y = 2.6 * scale;
          }
        } else {
          obj = this._createPalmTree(scale, rand);
        }

        if (obj) {
          obj.position.set(px, Math.max(-0.1, s.pos.y - 0.5) + (obj.isMesh ? obj.position.y : 0), pz);
          this.group.add(obj);
        }
      }
    }

    // Secondary boulders / ice crystals / lava rocks
    const rockColor = {
      beach: 0x9aa0a6,
      jungle: 0x6c757d,
      desert: 0xb5653d,
      snow: 0xbae6fd,
      volcano: 0x241e26
    }[this.theme] || 0x9aa0a6;
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshPhongMaterial({ color: rockColor, flatShading: true, shininess: 16 });
    const rockStep = Math.max(5, Math.round(9 / Math.max(0.45, this.quality.decorScale)));

    for (let i = 0; i < N; i += rockStep) {
      const s = this.samples[i];
      const side = rand() > 0.5 ? 1 : -1;
      const offset = minClear + 4 + rand() * 28;
      const rx = s.pos.x + s.right.x * side * offset;
      const rz = s.pos.z + s.right.z * side * offset;
      if (!this._isClearOfTrack(rx, rz, minClear)) continue;

      const rock = new THREE.Mesh(rockGeo, rockMat);
      const sx = 1.9 + rand() * 3.5;
      const sy = 1.4 + rand() * 2.6;
      const sz = 1.8 + rand() * 3.2;
      rock.scale.set(sx, sy, sz);
      const rockY = this.config.isExtreme3D ? (-0.6 + sy * 0.4) : (Math.max(-0.2, s.pos.y - 0.5) + sy * 0.35);
      rock.position.set(rx, rockY, rz);
      rock.rotation.set(rand(), rand(), rand());
      rock.castShadow = this.quality.shadows;
      this.group.add(rock);
    }

    // Beach umbrellas exclusively on beach theme (grounded only on coastal low sections!)
    if (this.theme === 'beach') {
      const umbrellaColors = [
        [0xff5a36, 0xffffff],
        [0x00b8d9, 0xffe66d],
        [0xffbe0b, 0xff5a36],
        [0x38d955, 0xffffff]
      ];
      for (let i = 6; i < N; i += 24) {
        const s = this.samples[i];
        if (this.config.isExtreme3D && s.pos.y > 7.5) continue;
        const side = (i % 48 === 6) ? 1 : -1;
        const offset = minClear + 5.5 + rand() * 10;
        const ux = s.pos.x + s.right.x * side * offset;
        const uz = s.pos.z + s.right.z * side * offset;
        if (!this._isClearOfTrack(ux, uz, minClear)) continue;

        const pair = umbrellaColors[i % umbrellaColors.length];
        const umbrella = this._createBeachUmbrella(pair[0], pair[1]);
        umbrella.position.set(ux, Math.max(0.0, s.pos.y - 0.25), uz);
        this.group.add(umbrella);
      }
    }
  }

  getStartGridSlot(slotIndex, totalPlayers = 4) {
    const N = this.samples.length;
    const row = Math.floor(slotIndex / 2);
    const col = slotIndex % 2;

    const rowGap = totalPlayers > 4 ? 6.2 : 7.8;
    const leadOffset = totalPlayers > 4 ? 7.0 : 8.5;
    const samplesBack = Math.round(((row * rowGap) + leadOffset) / (this.totalLength / N));
    const idx = (N - samplesBack + N) % N;
    const s = this.samples[idx];
    const lateral = (col === 0 ? (totalPlayers > 4 ? -3.1 : -3.4) : (totalPlayers > 4 ? 3.1 : 3.4));

    const pos = new THREE.Vector3().copy(s.pos).addScaledVector(s.right, lateral);
    pos.y += 0.1;
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

    return { position: pos, yaw, trackIndex: idx };
  }

  getSampleAtFraction(frac) {
    const N = this.samples.length;
    const wrapped = ((frac % 1) + 1) % 1;
    return this.samples[Math.floor(wrapped * N) % N];
  }

  queryPosition(worldPos, hintIndex = -1) {
    const N = this.samples.length;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    const yWeight = this.config.isExtreme3D ? 0.65 : 0.0;
    const scanFull = () => {
      for (let i = 0; i < N; i++) {
        const p = this.samples[i].pos;
        const dx = worldPos.x - p.x;
        const dz = worldPos.z - p.z;
        const dy = worldPos.y - p.y;
        const dSq = dx * dx + dz * dz + dy * dy * yWeight;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    };

    if (hintIndex >= 0 && hintIndex < N) {
      const windowSize = this.config.isExtreme3D ? 28 : 22;
      for (let offset = -windowSize; offset <= windowSize; offset++) {
        const idx = (hintIndex + offset + N) % N;
        const p = this.samples[idx].pos;
        const dx = worldPos.x - p.x;
        const dz = worldPos.z - p.z;
        const dy = worldPos.y - p.y;
        const dSq = dx * dx + dz * dz + dy * dy * yWeight;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      if (bestDistSq > 1600) {
        bestDistSq = Infinity;
        scanFull();
      }
    } else {
      scanFull();
    }

    const sCurr = this.samples[bestIdx];
    const nextIdx = (bestIdx + 1) % N;
    const prevIdx = (bestIdx - 1 + N) % N;
    const sNext = this.samples[nextIdx];
    const sPrev = this.samples[prevIdx];

    const toNext = new THREE.Vector3().subVectors(sNext.pos, sCurr.pos);
    const toPos = new THREE.Vector3().subVectors(worldPos, sCurr.pos);
    let segT = (toPos.x * toNext.x + toPos.z * toNext.z) / Math.max(0.0001, toNext.x * toNext.x + toNext.z * toNext.z);

    let segStart = sCurr;
    let segEnd = sNext;
    let baseIdx = bestIdx;

    if (segT < 0) {
      const fromPrev = new THREE.Vector3().subVectors(sCurr.pos, sPrev.pos);
      const fromPrevToPos = new THREE.Vector3().subVectors(worldPos, sPrev.pos);
      segT = (fromPrevToPos.x * fromPrev.x + fromPrevToPos.z * fromPrev.z) / Math.max(0.0001, fromPrev.x * fromPrev.x + fromPrev.z * fromPrev.z);
      segStart = sPrev;
      segEnd = sCurr;
      baseIdx = prevIdx;
    }

    segT = Math.max(0, Math.min(1, segT));

    const center = new THREE.Vector3().lerpVectors(segStart.pos, segEnd.pos, segT);
    const tangent = new THREE.Vector3().lerpVectors(segStart.tangent, segEnd.tangent, segT).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, UP).normalize();
    const slopePitch = THREE.MathUtils.lerp(segStart.slopePitch || 0, segEnd.slopePitch || 0, segT);
    const bankAngle = THREE.MathUtils.lerp(segStart.bankAngle || 0, segEnd.bankAngle || 0, segT);

    const relX = worldPos.x - center.x;
    const relZ = worldPos.z - center.z;
    const signedLateral = relX * right.x + relZ * right.z;
    const absLat = Math.abs(signedLateral);

    const roadHalf = this.config.roadWidth * 0.5;
    const shoulderMax = roadHalf + this.config.shoulderWidth;
    const progress = ((baseIdx + segT) / N) % 1;

    // Tighten collision boundary on bridge spans & elevated 3D viaduct guardrails so karts never clip off cliffs!
    const br = this.config.bridgeRange;
    const onBridge = Boolean(br && progress >= br[0] && progress <= br[1]);
    let barrierMax = (onBridge || this.config.isExtreme3D) ? (roadHalf + 0.72) : this.config.barrierOffset;
    let onRoad = absLat <= roadHalf;
    let offRoad = absLat > roadHalf;
    // Banked road surface elevation adjusts accurately with lateral position across Spiral Peak!
    let roadY = center.y + signedLateral * Math.sin(bankAngle);
    let hitBarrier = absLat > barrierMax;
    let inShortcut = false;
    let inAltRoute = false;

    // Detect Jump Zones (launch ramp crest & airborne gap)
    let activeJumpZone = null;
    let inJumpLaunch = false;
    let inJumpGap = false;
    for (const jz of this.resolvedJumpZones || this.config.jumpZones || []) {
      if (progress >= jz.rampStart && progress <= jz.landFrac) {
        activeJumpZone = jz;
        if (progress >= jz.launchFrac && progress <= jz.launchFrac + 0.015) inJumpLaunch = true;
        if (progress >= jz.gapStart && progress <= jz.gapEnd) inJumpGap = true;
        break;
      }
    }

    // Real physical support for drivable Hidden Shortcut!
    if (this.shortcutSamples.length > 0 && this.config.shortcut) {
      const scHalf = this.config.shortcut.width * 0.5 + 1.4;
      const scHalfSq = scHalf * scHalf;
      for (let i = 0; i < this.shortcutSamples.length; i++) {
        const sp = this.shortcutSamples[i].pos;
        const dx = worldPos.x - sp.x;
        const dz = worldPos.z - sp.z;
        if (dx * dx + dz * dz <= scHalfSq) {
          inShortcut = true;
          onRoad = true;
          offRoad = false;
          hitBarrier = false;
          roadY = sp.y;
          break;
        }
      }
    }

    // Real physical support for drivable Alternate Risk/Reward Route!
    if (!inShortcut && this.altRouteSamples.length > 0 && this.config.altRoute) {
      const arHalf = this.config.altRoute.width * 0.5 + 1.4;
      const arHalfSq = arHalf * arHalf;
      for (let i = 0; i < this.altRouteSamples.length; i++) {
        const sp = this.altRouteSamples[i].pos;
        const dx = worldPos.x - sp.x;
        const dz = worldPos.z - sp.z;
        if (dx * dx + dz * dz <= arHalfSq) {
          inAltRoute = true;
          onRoad = true;
          offRoad = false;
          hitBarrier = false;
          roadY = sp.y;
          break;
        }
      }
    }

    // Apply Biome Surface Zones (Wet, Mud, Sand, Glare Ice, Scorching Hot Road) & Blizzard grip modifier!
    let effectiveGrip = this.config.surfaceGrip ?? 1.0;
    let surfaceZoneType = null;
    let surfaceSpeedMult = 1.0;
    for (const sz of this.config.surfaceZones || []) {
      if (progress >= sz.startFrac && progress <= sz.endFrac && absLat <= roadHalf * (sz.widthFactor || 0.9)) {
        surfaceZoneType = sz.type;
        if (sz.type === 'wet') effectiveGrip = Math.min(effectiveGrip, 0.80);
        else if (sz.type === 'mud') { effectiveGrip = Math.min(effectiveGrip, 0.88); surfaceSpeedMult = 0.84; }
        else if (sz.type === 'sand') { effectiveGrip = Math.min(effectiveGrip, 0.82); surfaceSpeedMult = 0.89; }
        else if (sz.type === 'ice') effectiveGrip = Math.min(effectiveGrip, 0.65);
        else if (sz.type === 'hot') surfaceSpeedMult = 1.08; // Risk/reward scorching volcanic heat surge!
        break;
      }
    }
    if (this.activeTrackEvent?.id === 'blizzard') {
      effectiveGrip = Math.max(0.60, effectiveGrip - 0.10);
    }

    return {
      index: bestIdx,
      progress,
      center,
      tangent,
      right,
      roadY,
      slopePitch,
      bankAngle,
      activeJumpZone,
      inJumpLaunch,
      inJumpGap,
      signedLateral,
      onRoad,
      onShoulder: !onRoad && absLat <= shoulderMax,
      offRoad,
      onBridge,
      inShortcut,
      inAltRoute,
      hitBarrier,
      barrierLimit: barrierMax,
      surfaceGrip: effectiveGrip,
      surfaceZoneType,
      surfaceSpeedMult
    };
  }

  checkDynamicInteractions(vehicle, dt, callbacks) {
    if (!vehicle || vehicle.finished) return;

    // 1. Bonus Coins along Secret Shortcut & Alternate Route (also pulled by Magnet Coin!)
    for (const bc of this.bonusCoins) {
      if (!bc.active) continue;
      const dx = vehicle.position.x - bc.basePos.x;
      const dz = vehicle.position.z - bc.basePos.z;
      const pullRadiusSq = vehicle.magnetTimer > 0 ? 196 : 7.8;
      if (dx * dx + dz * dz < pullRadiusSq) {
        bc.active = false;
        bc.mesh.visible = false;
        bc.respawnTimer = 14.0;
        vehicle.coinsCollected += bc.value;
        callbacks.onBonusCoin?.(vehicle, bc.basePos, bc.value);
      }
    }

    // 2. Moving Bridge Platform Turbo Surge
    if (this.movingPlatform && vehicle.boostCooldown <= 0) {
      const dx = vehicle.position.x - this.movingPlatform.pos.x;
      const dz = vehicle.position.z - this.movingPlatform.pos.z;
      if (dx * dx + dz * dz < this.movingPlatform.radius * this.movingPlatform.radius) {
        vehicle.boostCooldown = 1.6;
        vehicle.triggerBoost(0.85, () => callbacks.onBoost?.(vehicle));
      }
    }

    // 3. Volcano Heat Vents (Area Panas -> supercharge speed when Heat Eruption active or on contact!)
    if (this.heatVentMeshes.length > 0 && vehicle.boostCooldown <= 0) {
      for (const hv of this.heatVentMeshes) {
        const dx = vehicle.position.x - hv.pos.x;
        const dz = vehicle.position.z - hv.pos.z;
        if (dx * dx + dz * dz < hv.radius * hv.radius) {
          vehicle.boostCooldown = 1.8;
          vehicle.triggerBoost(this.activeTrackEvent?.id === 'heat_eruption' ? 1.25 : 0.75, () => callbacks.onBoost?.(vehicle));
          break;
        }
      }
    }

    // 4. Moving Obstacles real physical collision (with safe cooldown so kart NEVER gets trapped!)
    if (vehicle.obstacleHitCooldown > 0) {
      vehicle.obstacleHitCooldown = Math.max(0, vehicle.obstacleHitCooldown - dt);
    } else {
      for (const ob of this.movingObstacles) {
        if (Math.abs(vehicle.position.y - ob.pos.y) > 5.5) continue;
        const dx = vehicle.position.x - ob.pos.x;
        const dz = vehicle.position.z - ob.pos.z;
        const minR = ob.radius + 1.15;
        if (dx * dx + dz * dz < minR * minR) {
          vehicle.obstacleHitCooldown = 0.85;
          if (vehicle.shieldTimer > 0) {
            vehicle.shieldTimer = 0;
            callbacks.onShieldBlock?.(vehicle);
          } else {
            const dist = Math.max(0.1, Math.sqrt(dx * dx + dz * dz));
            vehicle.position.x += (dx / dist) * 1.4;
            vehicle.position.z += (dz / dist) * 1.4;
            vehicle.speed = Math.max(12, vehicle.speed * 0.66);
            callbacks.onObstacleHit?.(vehicle, ob.pos);
          }
          break;
        }
      }

      // 5. Falling / Avalanche / Rockslide Boulders real collision during active impact window
      for (const fb of this.fallingBoulders) {
        if (!fb.activeImpact || Math.abs(vehicle.position.y - fb.landPos.y) > 5.5) continue;
        const dx = vehicle.position.x - fb.landPos.x;
        const dz = vehicle.position.z - fb.landPos.z;
        const minR = fb.radius + 1.1;
        if (dx * dx + dz * dz < minR * minR) {
          vehicle.obstacleHitCooldown = 1.0;
          if (vehicle.shieldTimer > 0) {
            vehicle.shieldTimer = 0;
            callbacks.onShieldBlock?.(vehicle);
          } else {
            const dist = Math.max(0.1, Math.sqrt(dx * dx + dz * dz));
            vehicle.position.x += (dx / dist) * 1.6;
            vehicle.position.z += (dz / dist) * 1.6;
            vehicle.speed = Math.max(10, vehicle.speed * 0.58);
            callbacks.onObstacleHit?.(vehicle, fb.landPos);
          }
          break;
        }
      }

      // 5b. Ocean Wave Sweep real collision (gentle lateral splash push + mild slowdown!)
      if (vehicle.obstacleHitCooldown <= 0) {
        for (const wh of this.waveHazards) {
          if (Math.abs(vehicle.position.y - wh.pos.y) > 5.5) continue;
          const dx = vehicle.position.x - wh.pos.x;
          const dz = vehicle.position.z - wh.pos.z;
          const minR = wh.radius + 1.1;
          if (dx * dx + dz * dz < minR * minR) {
            vehicle.obstacleHitCooldown = 0.95;
            if (vehicle.shieldTimer > 0) {
              vehicle.shieldTimer = 0;
              callbacks.onShieldBlock?.(vehicle);
            } else {
              vehicle.position.addScaledVector(wh.right, -wh.side * 1.5);
              vehicle.speed = Math.max(14, vehicle.speed * 0.76);
              vehicle.suspVel = Math.max(vehicle.suspVel, 1.1);
              callbacks.onObstacleHit?.(vehicle, wh.pos);
            }
            break;
          }
        }
      }

      // 5c. Erupting Water Spout / Lava Geyser real collision (upward bounce + burst!)
      if (vehicle.obstacleHitCooldown <= 0) {
        for (const gh of this.geyserHazards) {
          if (!gh.active || Math.abs(vehicle.position.y - gh.pos.y) > 6.5) continue;
          const dx = vehicle.position.x - gh.pos.x;
          const dz = vehicle.position.z - gh.pos.z;
          const minR = gh.radius + 1.05;
          if (dx * dx + dz * dz < minR * minR) {
            vehicle.obstacleHitCooldown = 1.0;
            if (vehicle.shieldTimer > 0) {
              vehicle.shieldTimer = 0;
              callbacks.onShieldBlock?.(vehicle);
            } else {
              vehicle.suspVel = Math.max(vehicle.suspVel, 2.2);
              vehicle.speed = Math.max(12, vehicle.speed * (gh.isLava ? 0.62 : 0.74));
              callbacks.onObstacleHit?.(vehicle, gh.pos);
            }
            break;
          }
        }
      }

      // 5d. Half-Road Static Biome Obstacles (Fallen Logs, Canyon Rocks, Ice Shards — fair deflect, never traps!)
      if (vehicle.obstacleHitCooldown <= 0) {
        for (const so of this.staticObstacles) {
          if (Math.abs(vehicle.position.y - so.pos.y) > 5.5) continue;
          const dx = vehicle.position.x - so.pos.x;
          const dz = vehicle.position.z - so.pos.z;
          const minR = so.radius + 1.05;
          if (dx * dx + dz * dz < minR * minR) {
            vehicle.obstacleHitCooldown = 0.85;
            if (vehicle.shieldTimer > 0) {
              vehicle.shieldTimer = 0;
              callbacks.onShieldBlock?.(vehicle);
            } else {
              const dist = Math.max(0.1, Math.sqrt(dx * dx + dz * dz));
              vehicle.position.x += (dx / dist) * 1.65;
              vehicle.position.z += (dz / dist) * 1.65;
              vehicle.speed = Math.max(13, vehicle.speed * 0.68);
              callbacks.onObstacleHit?.(vehicle, so.pos);
            }
            break;
          }
        }
      }
    }

    // 6. Regional Track Event physical effects (Sandstorm crosswind / Tidal & Jungle slipstream)
    if (this.activeTrackEvent && Math.abs(vehicle.speed) > 12) {
      if (this.activeTrackEvent.id === 'sandstorm') {
        // Gentle lateral desert wind push
        const q = this.queryPosition(vehicle.position, vehicle.trackIndex);
        vehicle.position.addScaledVector(q.right, 2.2 * dt);
      } else if (this.activeTrackEvent.id === 'tidal_surge' || this.activeTrackEvent.id === 'jungle_gust' || this.activeTrackEvent.id === 'sky_tailwind') {
        vehicle.speed = Math.min(vehicle.effectivePhysics.maxSpeed + 7, vehicle.speed + 5.5 * dt);
      }
    }
  }

  checkBoostPad(worldPos) {
    for (const pad of this.boostPads) {
      const dx = worldPos.x - pad.pos.x;
      const dz = worldPos.z - pad.pos.z;
      const dy = Math.abs(worldPos.y - pad.pos.y);
      if (dy < 6.5 && dx * dx + dz * dz < pad.radius * pad.radius) return true;
    }
    return false;
  }

  getNearestBoostPadAhead(vehicle, maxDist = 34) {
    const fwd = vehicle.getForwardVector();
    let best = null;
    let bestDistSq = maxDist * maxDist;
    for (const pad of this.boostPads) {
      if (Math.abs(pad.pos.y - vehicle.position.y) > 10) continue;
      const dx = pad.pos.x - vehicle.position.x;
      const dz = pad.pos.z - vehicle.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq && dSq > 9) {
        if (dx * fwd.x + dz * fwd.z > 4) {
          bestDistSq = dSq;
          best = pad.pos;
        }
      }
    }
    return best;
  }

  update(dt, onTrackEventStart = null) {
    this.dynamicTime += dt;

    if (this.waterTex) {
      const flow = this.theme === 'volcano' ? 0.018 : (this.theme === 'desert' ? 0 : 0.035);
      this.waterTex.offset.x = (this.waterTex.offset.x + dt * flow) % 1;
      this.waterTex.offset.y = (this.waterTex.offset.y + dt * flow * 0.65) % 1;
      if (this.waterBumpTex) {
        this.waterBumpTex.offset.x = (this.waterBumpTex.offset.x - dt * flow * 0.7) % 1;
        this.waterBumpTex.offset.y = (this.waterBumpTex.offset.y + dt * flow * 0.95) % 1;
      }
    }
    if (this.waterfallTex) {
      this.waterfallTex.offset.y = (this.waterfallTex.offset.y + dt * 1.4) % 1;
    }
    if (this.boostPadTex) {
      this.boostPadTex.offset.y = (this.boostPadTex.offset.y - dt * 1.6) % 1;
    }
    for (const cloud of this.clouds) {
      cloud.userData.angle += cloud.userData.speed * dt;
      cloud.position.x = Math.cos(cloud.userData.angle) * cloud.userData.radius;
      cloud.position.z = Math.sin(cloud.userData.angle) * cloud.userData.radius;
    }
    if (this.starfield) {
      this.starfield.rotation.y += dt * 0.0025;
      const baseOp = this.timeProfile?.starOpacity ?? 1.0;
      this.starfield.material.opacity = baseOp * (0.86 + Math.sin(this.dynamicTime * 2.4) * 0.14);
    }
    for (const puff of this.smokePuffs) {
      puff.userData.phase += dt * puff.userData.speed;
      const frac = (puff.userData.phase % 3) / 3;
      puff.position.y = puff.userData.baseY + frac * puff.userData.maxRise;
      const s = 0.8 + frac * 1.3;
      puff.scale.setScalar(s);
    }

    // Animate Bonus Coins
    for (const bc of this.bonusCoins) {
      if (!bc.active) {
        bc.respawnTimer -= dt;
        if (bc.respawnTimer <= 0) {
          bc.active = true;
          bc.mesh.visible = true;
        }
        continue;
      }
      bc.mesh.rotation.y += dt * 3.8;
      bc.mesh.position.y = bc.basePos.y + Math.sin(this.dynamicTime * 4.2 + bc.phase) * 0.25;
    }

    // Animate Moving Obstacles patrolling smoothly across the road
    for (const ob of this.movingObstacles) {
      const offset = Math.sin(this.dynamicTime * ob.speed + ob.phase) * ob.amp;
      ob.pos.copy(ob.center).addScaledVector(ob.right, offset);
      ob.mesh.position.copy(ob.pos);
      if (this.theme !== 'beach') {
        ob.mesh.rotation.z -= dt * ob.speed * 2.2;
      }
    }

    // Animate Ocean Wave Sweeps surging rhythmically from ocean edge partway onto road
    for (const wh of this.waveHazards) {
      const surge = Math.sin(this.dynamicTime * wh.speed + wh.phase); // -1..+1
      // Moves between outer sea edge (+11m) and mid-road (+1.2m), leaving opposite lane always passable!
      const lat = wh.side * (6.4 - surge * 5.2);
      wh.pos.copy(wh.center).addScaledVector(wh.right, lat);
      wh.mesh.position.copy(wh.pos);
      wh.mesh.scale.y = 0.72 + Math.max(0, surge) * 0.42;
    }

    // Animate Erupting Water Spouts & Lava Geysers (telegraph ring -> active eruption -> cooldown)
    for (const gh of this.geyserHazards) {
      gh.cycleTime = (gh.cycleTime + dt) % gh.cycleLen;
      const t = gh.cycleTime;
      if (t < 1.8) {
        gh.ring.visible = true;
        gh.jetGroup.visible = false;
        gh.active = false;
        gh.ring.scale.setScalar(0.85 + Math.sin(t * 14) * 0.18);
      } else if (t < 3.6) {
        gh.ring.visible = true;
        gh.jetGroup.visible = true;
        gh.active = true;
        const u = (t - 1.8) / 1.8;
        const hScale = Math.sin(u * Math.PI);
        gh.jetGroup.scale.set(0.9 + hScale * 0.25, Math.max(0.15, hScale), 0.9 + hScale * 0.25);
        gh.jetGroup.rotation.y += dt * 4.5;
      } else {
        gh.ring.visible = false;
        gh.jetGroup.visible = false;
        gh.active = false;
      }
    }

    // Animate Moving Bridge Platform
    if (this.movingPlatform) {
      const offset = Math.sin(this.dynamicTime * this.movingPlatform.speed) * this.movingPlatform.amp;
      this.movingPlatform.pos.copy(this.movingPlatform.center).addScaledVector(this.movingPlatform.right, offset);
      this.movingPlatform.mesh.position.copy(this.movingPlatform.pos);
    }

    // Animate Volcano Falling Boulders (telegraph ring -> fall -> brief impact -> clean reset)
    const speedMult = this.activeTrackEvent?.id === 'heat_eruption' ? 1.45 : 1.0;
    for (const fb of this.fallingBoulders) {
      fb.cycleTime = (fb.cycleTime + dt * speedMult) % fb.cycleLen;
      const t = fb.cycleTime;
      if (t < 1.6) {
        // Warning phase
        fb.ring.visible = true;
        fb.rock.visible = false;
        fb.activeImpact = false;
        const pulse = 0.85 + Math.sin(t * 14) * 0.2;
        fb.ring.scale.setScalar(pulse);
      } else if (t < 2.25) {
        // Falling phase
        fb.ring.visible = true;
        fb.rock.visible = true;
        fb.activeImpact = false;
        const f = (t - 1.6) / 0.65;
        fb.rock.position.set(fb.landPos.x, fb.landPos.y + (1 - f * f) * 28 + 1.4, fb.landPos.z);
        fb.rock.scale.setScalar(1);
      } else if (t < 3.45) {
        // Active impact phase (real collision!)
        fb.ring.visible = false;
        fb.rock.visible = true;
        fb.activeImpact = true;
        const bounce = Math.abs(Math.sin((t - 2.25) * 5)) * 1.2;
        fb.rock.position.set(fb.landPos.x, fb.landPos.y + 1.4 + bounce, fb.landPos.z);
        fb.rock.rotation.x += dt * 4;
      } else {
        // Cooldown / clear road
        fb.ring.visible = false;
        fb.rock.visible = false;
        fb.activeImpact = false;
      }
    }

    // Update Immersive Track Environment (cheering cartoon spectators, waving flags, lighthouse beacon, waterfalls)
    if (this.environment) {
      this.environment.update(dt);
    }

    // Regional Track Event cycle (active only when racing callback provided)
    const evCfg = this.config.trackEvent;
    if (evCfg && onTrackEventStart) {
      this._eventClock -= dt;
      if (!this.activeTrackEvent && this._eventClock <= 0) {
        this.activeTrackEvent = { ...evCfg, remaining: evCfg.duration };
        this._eventClock = evCfg.interval;
        onTrackEventStart(this.activeTrackEvent);
      } else if (this.activeTrackEvent) {
        this.activeTrackEvent.remaining -= dt;
        if (this.activeTrackEvent.remaining <= 0) {
          this.activeTrackEvent = null;
        }
      }
    }
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m?.map?.dispose();
          m?.bumpMap?.dispose();
          m?.emissiveMap?.dispose();
          m?.dispose();
        }
      }
    });
  }
}

  FKR.RaceTrack = RaceTrack;
})();
