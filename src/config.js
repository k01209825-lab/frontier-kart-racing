// Frontier Kart Racing - Configuration, 8 Original Karts, 6 Themed Tracks, 6 Power-Ups & Progression
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});
  // Enable proper Three.js Color Management so all hex material/light colors convert sRGB -> Linear accurately!
  if (window.THREE && window.THREE.ColorManagement) {
    window.THREE.ColorManagement.legacyMode = false;
  }

  const STORAGE_KEY = 'frontier_kart_racing_settings_v2';
  const PROGRESS_STORAGE_KEY = 'frontier_kart_racing_progress_v2';

  const DEFAULT_SETTINGS = {
    quality: 'high',          // 'low' | 'medium' | 'high' | 'ultra'
    renderScale: 'auto',      // 'auto' | '0.75' | '1.0' | '1.25'
    motionBlur: true,         // Optional lightweight high-speed edge motion blur
    laps: 3,                  // 2 | 3 | 5
    difficulty: 'hard',       // 'easy' | 'normal' | 'hard'
    soundEnabled: true,
    musicEnabled: true,
    volume: 0.65,
    touchControls: 'auto',    // 'auto' | 'always' | 'hidden'
    selectedKartId: 'coral-dasher',
    selectedPaintIndex: 0,
    selectedSkinId: 'classic',
    selectedTrackId: 'sunset-lagoon',
    selectedTimeOfDay: 'noon' // 'morning' | 'noon' | 'sunset' | 'night'
  };

const DEFAULT_PROGRESS = {
  coins: 100,
  xp: 0,
  level: 1,
  unlockedKarts: ['coral-dasher', 'tide-breaker'],
  unlockedSkins: ['classic'],
  unlockedTracks: ['sunset-lagoon', 'coconut-bay', 'skyfall-extreme'],
  kartUpgrades: {},
  championship: {
    unlockedCupIndex: 0,
    completedCups: {},
    activeRun: null
  },
  defeatedRivals: {},
  stats: {
    totalPowerupsUsed: 0,
    totalCoinsCollected: 0,
    totalTimeTrials: 0,
    totalShortcutsFound: 0
  },
  daily: null,
  claimedAchievements: [],
  totalRaces: 0,
  totalWins: 0,
  bestTimes: {}
};

const KART_SKINS = [
  { id: 'classic', name: 'Classic Stripe', price: 0, badge: '🏁' },
  { id: 'tropical', name: 'Tropical Wave', price: 80, badge: '🌊' },
  { id: 'checkered', name: 'Grand Prix', price: 120, badge: '🏎️' },
  { id: 'flame', name: 'Blaze Flame', price: 160, badge: '🔥' },
  { id: 'cyber', name: 'Neon Carbon', price: 220, badge: '⚡' }
];

const KART_UPGRADE_COSTS = [90, 180, 300]; // Lv.1->2 = 90, Lv.2->3 = 180, Lv.3->4 = 300

const KART_UPGRADE_TYPES = [
  { key: 'engine', label: 'Mesin', statField: 'speed', statGain: 4, statHint: '+Top Speed', icon: '⚙️' },
  { key: 'turbo', label: 'Turbo', statField: 'accel', statGain: 4, statHint: '+Accel & Boost', icon: '🔥' },
  { key: 'tires', label: 'Ban', statField: 'drift', statGain: 4, statHint: '+Drift & Grip', icon: '🛞' },
  { key: 'handling', label: 'Handling', statField: 'handling', statGain: 4, statHint: '+Belokan Tajam', icon: '🎯' },
  { key: 'durability', label: 'Durability', statField: 'durability', statGain: 4, statHint: '+Ketahanan', icon: '🛡️' }
];

function getXpForNextLevel(level) {
  return Math.max(150, (Number(level) || 1) * 200);
}

function addXpToProgress(progress, amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  progress.xp = (Number(progress.xp) || 0) + gain;
  progress.level = Math.max(1, Number(progress.level) || 1);
  let leveledUp = false;
  while (progress.xp >= getXpForNextLevel(progress.level)) {
    progress.xp -= getXpForNextLevel(progress.level);
    progress.level += 1;
    leveledUp = true;
  }
  return {
    leveledUp,
    level: progress.level,
    xp: progress.xp,
    nextLevelXp: getXpForNextLevel(progress.level)
  };
}

const RACE_REWARDS = {
  positions: {
    1: 120,
    2: 85,
    3: 60,
    4: 40
  },
  coinPickupValue: 5,
  battleModeBonus: 30
};

const PAINT_SWATCHES = [
  { name: 'Default', hex: null },
  { name: 'Coral Flame', hex: 0xff5a36 },
  { name: 'Lagoon Cyan', hex: 0x00b8d9 },
  { name: 'Mango Gold', hex: 0xffbe0b },
  { name: 'Palm Lime', hex: 0x38d955 },
  { name: 'Orchid Berry', hex: 0xc946ff },
  { name: 'Crimson Lava', hex: 0xe63946 },
  { name: 'Arctic Pearl', hex: 0xf4f7fb }
];

// 6 Original Cartoon Battle Power-Ups
const POWERUPS = {
  turbo: {
    id: 'turbo',
    name: 'Turbo Boost',
    icon: '🚀',
    color: '#00f5d4',
    accentHex: 0x00f5d4,
    description: 'Lonjakan kecepatan turbo sementara!',
    duration: 2.2,
    cooldown: 0.5
  },
  shield: {
    id: 'shield',
    name: 'Bubble Shield',
    icon: '🫧',
    color: '#60a5fa',
    accentHex: 0x60a5fa,
    description: 'Perisai gelembung penahan 1 serangan power-up.',
    duration: 10.0,
    cooldown: 0.5
  },
  paint: {
    id: 'paint',
    name: 'Paint Splash',
    icon: '🎨',
    color: '#f472b6',
    accentHex: 0xf472b6,
    description: 'Menyemprotkan cat kartun warna-warni ke lawan di depan!',
    duration: 2.8,
    cooldown: 0.6
  },
  foam: {
    id: 'foam',
    name: 'Foam Launcher',
    icon: '🫧',
    badgeIcon: '⚪',
    color: '#38bdf8',
    accentHex: 0x7dd3fc,
    description: 'Menembakkan bola busa ke pembalap di depan untuk memperlambatnya.',
    duration: 2.1,
    cooldown: 0.6
  },
  banana: {
    id: 'banana',
    name: 'Banana Trap',
    icon: '🍌',
    color: '#facc15',
    accentHex: 0xfacc15,
    description: 'Meletakkan kulit pisang di belakang untuk mengacaukan lawan.',
    duration: 1.6,
    cooldown: 0.5
  },
  magnet: {
    id: 'magnet',
    name: 'Magnet Coin',
    icon: '🧲',
    color: '#fb923c',
    accentHex: 0xfb923c,
    description: 'Menarik koin di sekitar kart selama beberapa detik!',
    duration: 6.5,
    cooldown: 0.5
  }
};

const POWERUP_IDS = Object.keys(POWERUPS);

// 8 Original Karts across 5 Categories with Real Performance Differences
const KARTS = [
  {
    id: 'coral-dasher',
    name: 'Coral Dasher',
    category: 'Balanced Kart',
    driver: 'Kai',
    price: 0,
    tagline: 'Lincah & seimbang di segala lintasan dan cuaca.',
    style: 'buggy',
    primaryColor: 0xff5a36,
    secondaryColor: 0xfff5e4,
    accentColor: 0x00c2d1,
    helmetColor: 0x1e88e5,
    visorColor: 0xffd54f,
    stats: {
      speed: 78,
      accel: 80,
      handling: 82,
      drift: 80,
      durability: 76
    },
    physics: {
      maxSpeed: 56.5,
      acceleration: 35,
      brakePower: 48,
      turnRate: 2.38,
      driftTurnBonus: 1.48,
      driftSlide: 0.34,
      driftChargeRate: 1.0,
      offroadGrip: 0.74,
      iceGrip: 0.80,
      durabilityFactor: 0.76,
      boostPower: 17.5
    }
  },
  {
    id: 'tide-breaker',
    name: 'Tide Breaker',
    category: 'Speed Kart',
    driver: 'Marina',
    price: 0,
    tagline: 'Kecepatan puncak tinggi dengan bodi aerodinamis ramping.',
    style: 'aero',
    primaryColor: 0x00a8e8,
    secondaryColor: 0x0b2545,
    accentColor: 0xffd166,
    helmetColor: 0xff6b6b,
    visorColor: 0x90f1ef,
    stats: {
      speed: 91,
      accel: 72,
      handling: 74,
      drift: 76,
      durability: 68
    },
    physics: {
      maxSpeed: 61.0,
      acceleration: 31.5,
      brakePower: 45,
      turnRate: 2.16,
      driftTurnBonus: 1.42,
      driftSlide: 0.38,
      driftChargeRate: 0.95,
      offroadGrip: 0.68,
      iceGrip: 0.74,
      durabilityFactor: 0.66,
      boostPower: 19.5
    }
  },
  {
    id: 'mango-turbo',
    name: 'Mango Turbo',
    category: 'Drift Kart',
    driver: 'Bimo',
    price: 150,
    tagline: 'Akselerasi kilat dengan drift super tajam dan pengisian boost cepat.',
    style: 'rally',
    primaryColor: 0xffbe0b,
    secondaryColor: 0x2ec4b6,
    accentColor: 0xff3b30,
    helmetColor: 0x38b000,
    visorColor: 0xffffff,
    stats: {
      speed: 75,
      accel: 92,
      handling: 90,
      drift: 93,
      durability: 70
    },
    physics: {
      maxSpeed: 55.5,
      acceleration: 40.5,
      brakePower: 52,
      turnRate: 2.62,
      driftTurnBonus: 1.60,
      driftSlide: 0.30,
      driftChargeRate: 1.32,
      offroadGrip: 0.76,
      iceGrip: 0.84,
      durabilityFactor: 0.70,
      boostPower: 18.5
    }
  },
  {
    id: 'volcano-drift',
    name: 'Volcano Drift',
    category: 'Offroad Kart',
    driver: 'Zara',
    price: 250,
    unlockReq: { type: 'races', minRaces: 1 },
    tagline: 'Ban besar anti-selip, tangguh di pasir gurun, salju, dan bebatuan.',
    style: 'offroad',
    primaryColor: 0x8338ec,
    secondaryColor: 0x242423,
    accentColor: 0xff9f1c,
    helmetColor: 0xff9f1c,
    visorColor: 0x4cc9f0,
    stats: {
      speed: 82,
      accel: 82,
      handling: 80,
      drift: 84,
      durability: 86
    },
    physics: {
      maxSpeed: 58.0,
      acceleration: 36.5,
      brakePower: 50,
      turnRate: 2.34,
      driftTurnBonus: 1.50,
      driftSlide: 0.33,
      driftChargeRate: 1.08,
      offroadGrip: 0.90,
      iceGrip: 0.92,
      durabilityFactor: 0.86,
      boostPower: 20.0
    }
  },
  {
    id: 'titan-crusher',
    name: 'Titan Crusher',
    category: 'Heavy Kart',
    driver: 'Raka',
    price: 350,
    unlockReq: { type: 'level_or_rival', minLevel: 2, rivalId: 'blaze', rivalName: 'Blaze' },
    tagline: 'Rangka baja kokoh! Sangat stabil saat tabrakan dan cepat pulih dari serangan.',
    style: 'heavy',
    primaryColor: 0xe63946,
    secondaryColor: 0x1d2d44,
    accentColor: 0xf4a261,
    helmetColor: 0xf1faee,
    visorColor: 0xe63946,
    stats: {
      speed: 86,
      accel: 68,
      handling: 70,
      drift: 72,
      durability: 98
    },
    physics: {
      maxSpeed: 59.5,
      acceleration: 30.0,
      brakePower: 46,
      turnRate: 2.08,
      driftTurnBonus: 1.38,
      driftSlide: 0.36,
      driftChargeRate: 0.92,
      offroadGrip: 0.86,
      iceGrip: 0.88,
      durabilityFactor: 1.0,
      boostPower: 21.0
    }
  },
  {
    id: 'apex-flash',
    name: 'Apex Flash',
    category: 'Speed Kart',
    driver: 'Nadia',
    price: 500,
    unlockReq: { type: 'level_or_cup', minLevel: 3, cupId: 'rookie-cup', cupName: 'Rookie Cup' },
    tagline: 'Prototipe balap sayap ganda dengan kecepatan puncak tertinggi di liga!',
    style: 'formula',
    primaryColor: 0x06d6a0,
    secondaryColor: 0x111827,
    accentColor: 0xffe66d,
    helmetColor: 0x06d6a0,
    visorColor: 0x111827,
    stats: {
      speed: 98,
      accel: 84,
      handling: 78,
      drift: 79,
      durability: 64
    },
    physics: {
      maxSpeed: 64.0,
      acceleration: 37.0,
      brakePower: 49,
      turnRate: 2.26,
      driftTurnBonus: 1.45,
      driftSlide: 0.37,
      driftChargeRate: 1.05,
      offroadGrip: 0.65,
      iceGrip: 0.72,
      durabilityFactor: 0.62,
      boostPower: 22.0
    }
  },
  {
    id: 'dune-hopper',
    name: 'Dune Hopper',
    category: 'Offroad Kart',
    driver: 'Tarek',
    price: 650,
    unlockReq: { type: 'level_or_cup', minLevel: 4, cupId: 'jungle-cup', cupName: 'Jungle Cup' },
    tagline: 'Buggy petualang bersuspensi tinggi, nyaris tak terpengaruh medan berat & es.',
    style: 'dune',
    primaryColor: 0xf77f00,
    secondaryColor: 0x2b2d42,
    accentColor: 0x90e0ef,
    helmetColor: 0xfcbf49,
    visorColor: 0x0077b6,
    stats: {
      speed: 85,
      accel: 88,
      handling: 88,
      drift: 86,
      durability: 90
    },
    physics: {
      maxSpeed: 59.2,
      acceleration: 39.0,
      brakePower: 53,
      turnRate: 2.52,
      driftTurnBonus: 1.54,
      driftSlide: 0.31,
      driftChargeRate: 1.15,
      offroadGrip: 0.96,
      iceGrip: 0.96,
      durabilityFactor: 0.91,
      boostPower: 20.5
    }
  },
  {
    id: 'neon-drifter',
    name: 'Neon Drifter',
    category: 'Drift Kart',
    driver: 'Sora',
    price: 800,
    unlockReq: { type: 'level_or_rivals', minLevel: 5, minRivals: 2 },
    tagline: 'Master tikungan! Pengisian Mini-Turbo tercepat dengan handling presisi tinggi.',
    style: 'cyberdrift',
    primaryColor: 0xd946ef,
    secondaryColor: 0x0f172a,
    accentColor: 0x22d3ee,
    helmetColor: 0x22d3ee,
    visorColor: 0xf472b6,
    stats: {
      speed: 89,
      accel: 94,
      handling: 95,
      drift: 99,
      durability: 78
    },
    physics: {
      maxSpeed: 61.2,
      acceleration: 42.0,
      brakePower: 55,
      turnRate: 2.72,
      driftTurnBonus: 1.66,
      driftSlide: 0.28,
      driftChargeRate: 1.48,
      offroadGrip: 0.80,
      iceGrip: 0.88,
      durabilityFactor: 0.78,
      boostPower: 22.5
    }
  }
];

// 6 Distinct 3D Tracks (5 Major Biomes + Classic Coconut Bay Bonus)
const TRACKS = [
  {
    id: 'sunset-lagoon',
    name: 'Sunset Lagoon',
    theme: 'beach',
    isExtreme3D: true,
    subtitle: 'Tropical Roller Coaster & Jembatan Laut',
    difficulty: 'Sedang',
    price: 0,
    surfaceGrip: 0.98,
    description: 'Roller coaster pantai tropis senja: jalan berkelok pantai, tikungan S & hairpin, jembatan kayu melayang di atas laut, bukit pantai, lompatan teluk, ombak & semburan air!',
    roadWidth: 18.0,
    shoulderWidth: 2.6,
    barrierOffset: 10.8,
    samples: 360,
    skyTopColor: 0x3b2c85,
    skyBottomColor: 0xff9a62,
    fogColor: 0xffb380,
    fogNear: 340,
    fogFar: 980,
    sunColor: 0xffba6b,
    sunIntensity: 1.55,
    sunPosition: [-150, 115, -120],
    hemiSkyColor: 0xffb784,
    hemiGroundColor: 0xd99b66,
    waterColor: 0x0b7a99,
    sandColor: 0xe6b87c,
    asphaltColor: 0x414656,
    curbColorA: 0xff9f1c,
    curbColorB: 0xfff8eb,
    boostPadFractions: [0.10, 0.38, 0.62, 0.905],
    itemBoxFractions: [0.07, 0.24, 0.48, 0.68, 0.80],
    coinArcFractions: [0.16, 0.42, 0.56, 0.74],
    bridgeRange: [0.32, 0.47],
    bankZones: [
      { startFrac: 0.14, endFrac: 0.26, maxAngle: -0.24 },
      { startFrac: 0.55, endFrac: 0.67, maxAngle: -0.26 }
    ],
    jumpZones: [
      {
        name: 'LAGOON GAP JUMP',
        rampStart: 0.875,
        launchFrac: 0.925,
        gapStart: 0.928,
        gapEnd: 0.972,
        landFrac: 0.978,
        launchVelY: 17.5,
        minLaunchSpeed: 56
      }
    ],
    surfaceZones: [
      { startFrac: 0.08, endFrac: 0.16, type: 'wet' },
      { startFrac: 0.50, endFrac: 0.58, type: 'wet' }
    ],
    biomeHazards: [
      { type: 'wave_sweep', frac: 0.12, side: 1 },
      { type: 'geyser', frac: 0.27, style: 'water', lane: -2.8 },
      { type: 'fallen_log', frac: 0.54, side: 1 },
      { type: 'wave_sweep', frac: 0.72, side: -1 },
      { type: 'geyser', frac: 0.78, style: 'water', lane: 2.8 }
    ],
    shortcut: { name: 'Shortcut Pantai Tersembunyi', startFrac: 0.14, endFrac: 0.23, side: 1, bulge: 15, width: 7.8 },
    altRoute: { name: 'Jalur Pesisir Berisiko', startFrac: 0.58, endFrac: 0.69, side: -1, offset: 13.5, width: 6.6 },
    movingPlatform: { frac: 0.39, amp: 3.4, speed: 1.5, style: 'wood' },
    movingObstacleFracs: [0.22, 0.65],
    trackEvent: { id: 'tidal_surge', label: '🌊 PASANG LAUT — Ombak & Turbo Pesisir!', interval: 20, duration: 6 },
    controlPoints: [
      // Start / Finish Coastal Terrace (flat Y=4m)
      [0, 4.0, 0],
      [0, 4.0, -56],
      // Coastal Beach S-Curves & Wet Wave Shore (Y=4m -> 15m)
      [38, 6.5, -118],
      [112, 13.0, -138],
      [172, 22.0, -96],
      [134, 28.0, -34], // Beach Hill Peak & Hairpin!
      [198, 25.0, 28],
      // Elevated Wooden Suspension Bridge Floating Over Ocean (Y=22m -> 24m)
      [176, 23.0, 108],
      [108, 24.0, 166],
      [28, 22.0, 184],
      // Fast Coastal Drop & Wide Beach Hairpin (Y=22m -> 8m -> 18m -> 10m)
      [-48, 12.0, 166],
      [-122, 8.0, 134],
      [-172, 15.0, 62],
      [-148, 18.0, -24],
      [-84, 14.0, -18],
      [-68, 9.5, 66],
      [-38, 10.5, 128],
      // Ocean Cove Jump Ramp aligned cleanly back toward Finish!
      [-6, 12.0, 124],
      [0, 19.5, 90],   // LAGOON GAP JUMP CREST!
      [0, 8.0, 56],    // Cove Gap Valley
      [0, 4.0, 26]     // Landing Terrace into Finish [0, 4, 0]
    ]
  },
  {
    id: 'jungle-rush',
    name: 'Jungle Rush',
    theme: 'jungle',
    isExtreme3D: true,
    subtitle: 'Jungle Adventure, Jembatan Gantung & Terowongan Alami',
    difficulty: 'Menengah',
    price: 0,
    surfaceGrip: 0.96,
    description: 'Petualangan hutan lebat 3D: tanjakan & turunan di antara pepohonan, jembatan gantung tinggi, tebing air terjun, terowongan batu alami, batang kayu & area lumpur!',
    roadWidth: 16.5,
    shoulderWidth: 2.4,
    barrierOffset: 10.0,
    samples: 380,
    skyTopColor: 0x168aad,
    skyBottomColor: 0xb7e4c7,
    fogColor: 0x95d5b2,
    fogNear: 320,
    fogFar: 940,
    sunColor: 0xfff4c2,
    sunIntensity: 1.45,
    sunPosition: [110, 175, 75],
    hemiSkyColor: 0x99e2b4,
    hemiGroundColor: 0x3b6e3c,
    waterColor: 0x189ab4,
    sandColor: 0x4f9d45,
    asphaltColor: 0x5c4b3b,
    curbColorA: 0x74c69d,
    curbColorB: 0xffe66d,
    boostPadFractions: [0.12, 0.35, 0.58, 0.78, 0.875],
    itemBoxFractions: [0.08, 0.24, 0.45, 0.64, 0.82],
    coinArcFractions: [0.18, 0.38, 0.54, 0.72],
    bridgeRange: [0.28, 0.42],
    tunnelRanges: [
      { startFrac: 0.61, endFrac: 0.73, style: 'jungle' }
    ],
    bankZones: [
      { startFrac: 0.14, endFrac: 0.25, maxAngle: -0.22 },
      { startFrac: 0.46, endFrac: 0.58, maxAngle: -0.28 }
    ],
    jumpZones: [
      {
        name: 'WATERFALL RAVINE JUMP',
        rampStart: 0.855,
        launchFrac: 0.895,
        gapStart: 0.898,
        gapEnd: 0.942,
        landFrac: 0.948,
        launchVelY: 17.0,
        minLaunchSpeed: 55
      }
    ],
    surfaceZones: [
      { startFrac: 0.16, endFrac: 0.23, type: 'mud' },
      { startFrac: 0.50, endFrac: 0.56, type: 'mud' }
    ],
    biomeHazards: [
      { type: 'fallen_log', frac: 0.19, side: -1 },
      { type: 'static_rock', frac: 0.47, side: 1 },
      { type: 'fallen_log', frac: 0.66, side: 1 },
      { type: 'static_rock', frac: 0.79, side: -1 }
    ],
    shortcut: { name: 'Shortcut Reruntuhan Hutan', startFrac: 0.50, endFrac: 0.59, side: 1, bulge: 14.0, width: 7.4 },
    altRoute: { name: 'Jalur Air Terjun', startFrac: 0.14, endFrac: 0.24, side: -1, offset: 12.6, width: 6.4 },
    movingPlatform: { frac: 0.35, amp: 3.4, speed: 1.7, style: 'wood' },
    movingObstacleFracs: [0.26, 0.54, 0.76],
    trackEvent: { id: 'jungle_gust', label: '🌿 ANGIN HUTAN — Arus Turbo Rimba!', interval: 21, duration: 6 },
    controlPoints: [
      // Jungle Start Terrace (flat Y=5m)
      [0, 5.0, 0],
      [0, 5.0, -56],
      // Forest Climb & Winding Hairpins (Y=5m -> 34m)
      [-46, 11.0, -112],
      [-118, 20.0, -138],
      [-172, 28.0, -86],
      [-126, 33.0, -24],
      // High Wooden Rope Suspension Bridge over Jungle River & Waterfall (Y=34m -> 36m)
      [-174, 35.0, 44],
      [-154, 36.0, 124],
      [-86, 34.0, 174],
      // Narrow Cliffside Descent & Waterfall Sharp Hairpins (Y=34m -> 15m)
      [-12, 25.0, 152],
      [58, 18.0, 188],
      [134, 15.0, 156],
      // Natural Vine-Draped Stone Tunnel climbing & sweeping (Y=15m -> 22m -> 14m)
      [176, 19.0, 88],
      [148, 22.0, 12],
      [96, 16.0, 42],
      [74, 12.0, 116],
      // Waterfall Ravine Jump straight onto Finish Axis!
      [34, 13.0, 138],
      [0, 21.0, 96],   // JUNGLE JUMP RAMP CREST!
      [0, 9.0, 58],    // Ravine Gap
      [0, 5.0, 28]     // Finish Terrace [0, 5, 0]
    ]
  },
  {
    id: 'desert-canyon',
    name: 'Desert Canyon',
    theme: 'desert',
    isExtreme3D: true,
    subtitle: 'Desert Rush, Jembatan Jurang & Lompatan Panjang',
    difficulty: 'Menengah',
    price: 150,
    surfaceGrip: 0.94,
    description: 'Roller coaster gurun & ngarai merah: jalur tebing berkelok, jembatan tinggi di atas jurang, turunan curam, lintasan melingkar, lompatan panjang, batu jatuh & badai pasir!',
    roadWidth: 17.2,
    shoulderWidth: 2.6,
    barrierOffset: 10.4,
    samples: 390,
    skyTopColor: 0x2b8be6,
    skyBottomColor: 0xffd59e,
    fogColor: 0xf4c794,
    fogNear: 340,
    fogFar: 980,
    sunColor: 0xffe4a8,
    sunIntensity: 1.6,
    sunPosition: [160, 165, -80],
    hemiSkyColor: 0xffe3b3,
    hemiGroundColor: 0xc97b42,
    waterColor: 0xd99b52,
    sandColor: 0xe2a45c,
    asphaltColor: 0x6b4c3b,
    curbColorA: 0xe76f51,
    curbColorB: 0xfefae0,
    boostPadFractions: [0.10, 0.30, 0.52, 0.72, 0.885],
    itemBoxFractions: [0.07, 0.22, 0.43, 0.62, 0.80],
    coinArcFractions: [0.16, 0.36, 0.57, 0.76],
    bridgeRange: [0.24, 0.37],
    bankZones: [
      { startFrac: 0.54, endFrac: 0.74, maxAngle: -0.36 } // Circular Cliffside Mesa Banked Turn (~21 deg)!
    ],
    jumpZones: [
      {
        name: 'GRAND CANYON LEAP',
        rampStart: 0.865,
        launchFrac: 0.905,
        gapStart: 0.908,
        gapEnd: 0.955,
        landFrac: 0.962,
        launchVelY: 18.0,
        minLaunchSpeed: 58
      }
    ],
    surfaceZones: [
      { startFrac: 0.14, endFrac: 0.21, type: 'sand' },
      { startFrac: 0.45, endFrac: 0.52, type: 'sand' }
    ],
    biomeHazards: [
      { type: 'static_rock', frac: 0.17, side: 1 },
      { type: 'static_rock', frac: 0.48, side: -1 },
      { type: 'static_rock', frac: 0.76, side: 1 }
    ],
    shortcut: { name: 'Celah Ngarai Sempit', startFrac: 0.12, endFrac: 0.21, side: 1, bulge: 14.5, width: 7.0 },
    altRoute: { name: 'Jalur Tebing Canyon', startFrac: 0.56, endFrac: 0.68, side: -1, offset: 13.0, width: 6.4 },
    movingPlatform: null,
    movingObstacleFracs: [0.42, 0.66],
    fallingBoulderFracs: [0.19, 0.49, 0.75],
    trackEvent: { id: 'sandstorm', label: '🌪️ BADAI PASIR — Angin & Batu Gurun!', interval: 19, duration: 6 },
    controlPoints: [
      // Desert Canyon Start Terrace (flat Y=5m)
      [0, 5.0, 0],
      [0, 5.0, -58],
      // Red-Cliff Canyon Ascent (Y=5m -> 43m)
      [34, 14.0, -124],
      [108, 28.0, -162],
      [182, 40.0, -130],
      // High Canyon Trestle Bridge over Deep Gorge (Y=43m -> 44m)
      [212, 43.5, -52],
      [196, 44.0, 34],
      [148, 42.5, 108],
      // Steep Canyon Drop (Y=42.5m -> 11m!)
      [78, 28.0, 154],
      [2, 14.0, 174],
      [-74, 11.5, 152],
      // Circular Cliffside Mesa Loop with 21° Banked Turn (Y=12m -> 24m -> 14m)
      [-144, 16.0, 108],
      [-186, 22.0, 38],
      [-172, 24.0, -42],
      [-112, 20.0, -76],
      [-64, 15.0, -18],
      [-76, 12.0, 62],
      [-52, 13.0, 128],
      // Long Canyon Leap Ramp aligned dead straight onto Finish!
      [-8, 15.0, 140],
      [0, 23.0, 96],   // GRAND CANYON LEAP CREST!
      [0, 9.5, 56],    // Deep Canyon Gap
      [0, 5.0, 26]     // Finish Terrace [0, 5, 0]
    ]
  },
  {
    id: 'snow-mountain',
    name: 'Snow Mountain',
    theme: 'snow',
    isExtreme3D: true,
    subtitle: 'Frozen Challenge, Jembatan Es & Terowongan Gletser',
    difficulty: 'Sulit (Licin)',
    price: 260,
    surfaceGrip: 0.76,
    description: 'Roller coaster pegunungan bersalju: tanjakan tinggi, jembatan es melayang di atas lembah, terowongan es berkilau, tikungan menurun ekstrem miring 24°, bola salju & longsoran!',
    roadWidth: 17.5,
    shoulderWidth: 2.5,
    barrierOffset: 10.6,
    samples: 390,
    skyTopColor: 0x2563eb,
    skyBottomColor: 0xe0f2fe,
    fogColor: 0xdbeafe,
    fogNear: 340,
    fogFar: 980,
    sunColor: 0xf0f9ff,
    sunIntensity: 1.45,
    sunPosition: [-120, 175, 110],
    hemiSkyColor: 0xe0f2fe,
    hemiGroundColor: 0x93c5fd,
    waterColor: 0x38bdf8,
    sandColor: 0xeef6ff,
    asphaltColor: 0x7aa9d6,
    curbColorA: 0x0ea5e9,
    curbColorB: 0xffffff,
    boostPadFractions: [0.11, 0.37, 0.63, 0.885],
    itemBoxFractions: [0.08, 0.25, 0.47, 0.71, 0.82],
    coinArcFractions: [0.18, 0.41, 0.54, 0.77],
    bridgeRange: [0.30, 0.44],
    tunnelRanges: [
      { startFrac: 0.57, endFrac: 0.69, style: 'ice' }
    ],
    bankZones: [
      { startFrac: 0.14, endFrac: 0.26, maxAngle: 0.34 },
      { startFrac: 0.46, endFrac: 0.57, maxAngle: -0.42 } // Extreme 24° icy banked plunge!
    ],
    jumpZones: [
      {
        name: 'GLACIER CREVASSE JUMP',
        rampStart: 0.865,
        launchFrac: 0.905,
        gapStart: 0.908,
        gapEnd: 0.955,
        landFrac: 0.962,
        launchVelY: 17.5,
        minLaunchSpeed: 56
      }
    ],
    surfaceZones: [
      { startFrac: 0.18, endFrac: 0.28, type: 'ice' },
      { startFrac: 0.48, endFrac: 0.56, type: 'ice' },
      { startFrac: 0.72, endFrac: 0.80, type: 'ice' }
    ],
    biomeHazards: [
      { type: 'ice_shard', frac: 0.21, side: 1 },
      { type: 'ice_shard', frac: 0.51, side: -1 },
      { type: 'ice_shard', frac: 0.75, side: 1 }
    ],
    shortcut: { name: 'Jalur Rahasia Pinus Es', startFrac: 0.71, endFrac: 0.79, side: 1, bulge: 14.0, width: 7.4 },
    altRoute: { name: 'Jalur Kristal Salju', startFrac: 0.15, endFrac: 0.25, side: -1, offset: 12.8, width: 6.4 },
    movingPlatform: { frac: 0.37, amp: 3.6, speed: 1.6, style: 'ice' },
    movingObstacleFracs: [0.27, 0.53, 0.79],
    fallingBoulderFracs: [0.23, 0.50, 0.77], // Snow Avalanche Boulders!
    trackEvent: { id: 'blizzard', label: '❄️ BADAI SALJU — Longsoran & Jalan Ekstra Licin!', interval: 20, duration: 6 },
    controlPoints: [
      // Alpine Snow Start Terrace (flat Y=6m)
      [0, 6.0, 0],
      [0, 6.0, -58],
      // Steep Winding Alpine Mountain Ascent (Y=6m -> 46m)
      [-44, 15.0, -120],
      [-122, 28.0, -148],
      [-186, 40.0, -96],
      [-152, 46.0, -18],
      // Glittering Floating Ice Bridge Over Snowy Alpine Valley (Y=46m -> 48m)
      [-182, 48.0, 62],
      [-136, 47.0, 146],
      [-58, 45.0, 188],
      // Sharp Downhill Icy Hairpins & Extreme Banked Plunge (Y=45m -> 16m!)
      [24, 34.0, 174],
      [98, 22.0, 198],
      [168, 16.0, 156],
      // Glowing Crystal Ice Tunnel Sweeping Along Ridge (Y=16m -> 22m -> 14m)
      [196, 20.0, 82],
      [162, 22.0, 6],
      [104, 17.0, 32],
      [82, 13.0, 108],
      // Glacier Crevasse Jump aligned straight into Finish!
      [36, 14.0, 142],
      [0, 22.5, 96],   // GLACIER JUMP CREST!
      [0, 10.0, 56],   // Frozen Valley Crevasse
      [0, 6.0, 26]     // Finish Terrace [0, 6, 0]
    ]
  },
  {
    id: 'volcano-island',
    name: 'Volcano Island',
    theme: 'volcano',
    isExtreme3D: true,
    subtitle: 'Volcanic Mayhem, Spiral Kawah & Lompatan Lava',
    difficulty: 'Sangat Sulit',
    price: 400,
    surfaceGrip: 0.94,
    description: 'Roller coaster gunung berapi ekstrem: tanjakan tinggi, jembatan di atas lava, jalur spiral kawah miring 23°, turunan curam, lompatan besar, semburan lava & letusan!',
    roadWidth: 16.8,
    shoulderWidth: 2.5,
    barrierOffset: 10.2,
    samples: 410,
    skyTopColor: 0x2b102f,
    skyBottomColor: 0xd9480f,
    fogColor: 0x6b2720,
    fogNear: 340,
    fogFar: 980,
    sunColor: 0xff8c42,
    sunIntensity: 1.55,
    sunPosition: [140, 145, -130],
    hemiSkyColor: 0xff9e64,
    hemiGroundColor: 0x4a1d1f,
    waterColor: 0xff4500,
    sandColor: 0x3b353c,
    asphaltColor: 0x2a2933,
    curbColorA: 0xff5400,
    curbColorB: 0xffd166,
    boostPadFractions: [0.10, 0.28, 0.48, 0.70, 0.895],
    itemBoxFractions: [0.07, 0.21, 0.41, 0.62, 0.81],
    coinArcFractions: [0.15, 0.34, 0.54, 0.74],
    bridgeRange: [0.22, 0.35],
    bankZones: [
      { startFrac: 0.37, endFrac: 0.58, maxAngle: -0.40 }, // Fiery Volcanic Spiral 23° Banked Climb!
      { startFrac: 0.68, endFrac: 0.78, maxAngle: 0.28 }
    ],
    jumpZones: [
      {
        name: 'CALDERA LAVA JUMP',
        rampStart: 0.875,
        launchFrac: 0.915,
        gapStart: 0.918,
        gapEnd: 0.962,
        landFrac: 0.968,
        launchVelY: 18.6,
        minLaunchSpeed: 59
      }
    ],
    surfaceZones: [
      { startFrac: 0.14, endFrac: 0.20, type: 'hot' },
      { startFrac: 0.46, endFrac: 0.54, type: 'hot' },
      { startFrac: 0.74, endFrac: 0.81, type: 'hot' }
    ],
    biomeHazards: [
      { type: 'geyser', frac: 0.17, style: 'lava', lane: -2.8 },
      { type: 'static_rock', frac: 0.43, side: 1 },
      { type: 'geyser', frac: 0.64, style: 'lava', lane: 2.8 },
      { type: 'geyser', frac: 0.79, style: 'lava', lane: -2.6 }
    ],
    shortcut: { name: 'Shortcut Obsidian Lava', startFrac: 0.11, endFrac: 0.20, side: 1, bulge: 14.0, width: 7.0 },
    altRoute: { name: 'Jalur Bibir Kawah Panas', startFrac: 0.66, endFrac: 0.76, side: -1, offset: 12.6, width: 6.2 },
    movingPlatform: { frac: 0.28, amp: 3.5, speed: 1.9, style: 'volcano' },
    movingObstacleFracs: [0.39, 0.68, 0.83],
    fallingBoulderFracs: [0.20, 0.52, 0.72, 0.85],
    trackEvent: { id: 'heat_eruption', label: '🌋 LETUSAN GUNUNG — Semburan Lava & Batuan Jatuh!', interval: 18, duration: 7 },
    controlPoints: [
      // Volcano Obsidian Start Terrace (flat Y=6m)
      [0, 6.0, 0],
      [0, 6.0, -58],
      // Hot Lava Foothill Sweep (Y=6m -> 24m)
      [52, 13.0, -124],
      [134, 22.0, -148],
      // Obsidian Bridge Over Molten Lava River (Y=25m -> 28m)
      [196, 26.0, -96],
      [212, 28.0, -16],
      [172, 31.0, 56],
      // Fiery Volcanic Banked Spiral Climb Around Caldera Peak (Y=31m -> 52m!)
      [204, 38.0, 128],
      [152, 46.0, 192],
      [74, 52.0, 186],
      [34, 49.0, 120],
      // Floating High-Caldera Sky Span & Steep Volcanic Drop (Y=49m -> 15m!)
      [-32, 42.0, 162],
      [-112, 30.0, 174],
      [-172, 19.0, 118],
      [-158, 15.0, 38],
      // Scorching Basalt S-Curves approaching Caldera Jump (Y=15m -> 16m)
      [-104, 15.0, 68],
      [-76, 14.0, 134],
      [-28, 15.0, 152],
      // Massive Caldera Lava Chasm Jump aligned straight onto Finish!
      [0, 23.5, 98],   // CALDERA LAVA JUMP CREST!
      [0, 9.5, 58],    // Molten Lava Chasm
      [0, 6.0, 26]     // Finish Terrace [0, 6, 0]
    ]
  },
  {
    id: 'coconut-bay',
    name: 'Coconut Bay Circuit',
    theme: 'beach',
    subtitle: 'Pantai Tropis Cerah (Klasik)',
    difficulty: 'Mudah',
    price: 0,
    surfaceGrip: 1.0,
    description: 'Sirkuit pantai klasik berpasir putih dengan tikungan lebar, hutan pohon kelapa, dan laguna biru cerah.',
    roadWidth: 18.0,
    shoulderWidth: 3.5,
    barrierOffset: 13.8,
    samples: 260,
    skyTopColor: 0x1ea7fd,
    skyBottomColor: 0xc2f0ff,
    fogColor: 0xb7ebff,
    fogNear: 310,
    fogFar: 860,
    sunColor: 0xfff5d6,
    sunIntensity: 1.45,
    sunPosition: [120, 165, 90],
    hemiSkyColor: 0x87e0ff,
    hemiGroundColor: 0xf4cf8b,
    waterColor: 0x00a6c7,
    sandColor: 0xf3d492,
    asphaltColor: 0x4b5362,
    curbColorA: 0xff4d4d,
    curbColorB: 0xfffdf7,
    boostPadFractions: [0.16, 0.48, 0.78],
    itemBoxFractions: [0.10, 0.30, 0.56, 0.80],
    coinArcFractions: [0.22, 0.42, 0.66, 0.88],
    bridgeRange: null,
    shortcut: { name: 'Shortcut Teluk Kelapa', startFrac: 0.16, endFrac: 0.26, side: 1, bulge: 14, width: 7.8 },
    altRoute: { name: 'Jalur Bukit Pasir', startFrac: 0.58, endFrac: 0.69, side: -1, offset: 12.6, width: 6.4 },
    movingPlatform: null,
    movingObstacleFracs: [0.36, 0.72],
    trackEvent: { id: 'tidal_surge', label: '🌊 PASANG LAUT — Turbo Pesisir!', interval: 22, duration: 6 },
    controlPoints: [
      [0, 0.4, 0],
      [0, 0.4, -75],
      [28, 1.2, -138],
      [96, 2.2, -152],
      [156, 1.4, -112],
      [166, 0.6, -42],
      [124, 0.6, 12],
      [156, 1.5, 72],
      [188, 2.4, 132],
      [136, 1.6, 186],
      [70, 0.8, 182],
      [12, 0.6, 156],
      [-48, 1.2, 174],
      [-92, 1.5, 130],
      [-52, 0.8, 86],
      [-2, 0.4, 62]
    ]
  },
  {
    id: 'skyfall-extreme',
    name: 'Skyfall Extreme',
    theme: 'skyfall',
    isExtreme3D: true,
    subtitle: 'Roller Coaster Pegunungan Tropis 3D',
    difficulty: 'Ekstrem',
    price: 0,
    surfaceGrip: 1.0,
    description: 'Lintasan roller coaster 3D ekstrem: tanjakan tebing curam, tikungan S Serpentine, jembatan langit di atas air terjun, turunan ekstrem, spiral miring (banked turn), dan lompatan besar menuju finis!',
    roadWidth: 18.0,
    shoulderWidth: 2.2,
    barrierOffset: 10.6,
    samples: 420,
    skyTopColor: 0x0ea5e9,
    skyBottomColor: 0xcffafe,
    fogColor: 0xa5f3fc,
    fogNear: 380,
    fogFar: 1150,
    sunColor: 0xfff8dc,
    sunIntensity: 1.55,
    sunPosition: [145, 210, 115],
    hemiSkyColor: 0x7dd3fc,
    hemiGroundColor: 0x2d6a4f,
    waterColor: 0x06b6d4,
    sandColor: 0x3b8c52,
    asphaltColor: 0x374151,
    curbColorA: 0xff5a36,
    curbColorB: 0xffe047,
    boostPadFractions: [0.08, 0.33, 0.45, 0.61, 0.77, 0.936],
    itemBoxFractions: [0.12, 0.28, 0.43, 0.59, 0.74, 0.87],
    coinArcFractions: [0.16, 0.36, 0.50, 0.66, 0.81],
    bridgeRange: [0.38, 0.52],
    guardrailRanges: [[0.04, 0.38], [0.52, 0.942]],
    bankZones: [
      { startFrac: 0.21, endFrac: 0.29, maxAngle: 0.18 },
      { startFrac: 0.30, endFrac: 0.37, maxAngle: -0.18 },
      { startFrac: 0.68, endFrac: 0.85, maxAngle: -0.40 } // SPIRAL PEAK ~23 deg inward banked turn!
    ],
    jumpZones: [
      {
        name: 'FINAL JUMP',
        rampStart: 0.912,
        launchFrac: 0.944,
        gapStart: 0.946,
        gapEnd: 0.978,
        landFrac: 0.982,
        launchVelY: 18.2,
        minLaunchSpeed: 58
      }
    ],
    shortcut: null,
    altRoute: null,
    movingPlatform: null,
    movingObstacleFracs: [],
    trackEvent: { id: 'sky_tailwind', label: '🌪️ SKYFALL UPDRAFT — Angin Turbo Pegunungan!', interval: 22, duration: 7 },
    controlPoints: [
      // START / FINISH TERRACE (heading -Z, flat Y=6m)
      [0, 6.0, 0],
      [0, 6.0, -58],
      // 1. THE CLIFF ROAD (sweeping mountain climb Y=6m -> 29m)
      [24, 12.5, -120],
      [88, 21.5, -166],
      [158, 29.0, -158],
      // 2. SERPENTINE RIDGE (high-altitude S-curves & hairpins Y=29m -> 54m)
      [212, 35.0, -110],
      [164, 41.0, -54],
      [226, 46.5, 8],
      [174, 51.5, 68],
      [210, 54.5, 134],
      // 3. SKY BRIDGE (high suspension bridge floating over chasm & waterfalls Y=55m-57m)
      [158, 56.0, 186],
      [82, 57.0, 204],
      [8, 55.5, 194],
      // 4. THE DROP (steep twisty high-speed downhill plunge Y=55m -> 17m)
      [-62, 46.5, 164],
      [-124, 34.0, 122],
      [-118, 24.0, 68],
      [-156, 17.5, 16],
      // 5. SPIRAL PEAK (sweeping banked 270-deg circular turn around mountain spire Y=17m -> 29m -> 18m)
      [-188, 23.0, -46],
      [-148, 29.5, -104],
      [-82, 27.5, -96],
      [-58, 20.5, -34],
      // 6. APPROACH & FINAL JUMP (aligned dead-straight onto X=0 launch ramp -> chasm leap -> Finish!)
      [-48, 14.0, 36],
      [-54, 13.0, 108],
      [-24, 14.0, 148],
      [0, 15.2, 134],
      [0, 22.0, 92],   // LAUNCH RAMP CREST!
      [0, 10.5, 56],   // JUMP GAP VALLEY (airborne flight flies high above!)
      [0, 6.0, 26]     // SMOOTH LANDING DECK straight into Finish Line [0, 6, 0]!
    ]
  }
];

const AI_DIFFICULTY_PRESETS = {
  easy: {
    speedScale: 0.81,
    rubberBandMax: 0.05,
    cornerSlowdown: 0.72,
    reaction: 0.88,
    itemUseChance: 0.55
  },
  normal: {
    speedScale: 0.91,
    rubberBandMax: 0.075,
    cornerSlowdown: 0.82,
    reaction: 1.0,
    itemUseChance: 0.80
  },
  hard: {
    speedScale: 0.99,
    rubberBandMax: 0.095,
    cornerSlowdown: 0.90,
    reaction: 1.15,
    itemUseChance: 0.95
  }
};

const QUALITY_PRESETS = {
  low: {
    name: 'low',
    maxDpr: 1.0,
    defaultScale: 0.80,
    shadows: false,
    shadowType: 'none',
    shadowMapSize: 512,
    shadowFrustum: 52,
    anisotropy: 2,
    pbrEnvMap: false,
    bumpMaps: false,
    weatherCount: 0,
    particleCap: 0,
    decorScale: 0.45,
    particles: false
  },
  medium: {
    name: 'medium',
    maxDpr: 1.35,
    defaultScale: 0.95,
    shadows: true,
    shadowType: 'pcf',
    shadowMapSize: 1024,
    shadowFrustum: 66,
    anisotropy: 8,
    pbrEnvMap: true,
    bumpMaps: false,
    weatherCount: 160,
    particleCap: 110,
    decorScale: 0.78,
    particles: true
  },
  high: {
    name: 'high',
    maxDpr: 1.75,
    defaultScale: 1.0,
    shadows: true,
    shadowType: 'pcfsoft',
    shadowMapSize: 2048,
    shadowFrustum: 78,
    anisotropy: 16,
    pbrEnvMap: true,
    bumpMaps: true,
    weatherCount: 320,
    particleCap: 180,
    decorScale: 1.0,
    particles: true
  },
  ultra: {
    name: 'ultra',
    maxDpr: 2.25,
    defaultScale: 1.15,
    shadows: true,
    shadowType: 'pcfsoft',
    shadowMapSize: 4096,
    shadowFrustum: 88,
    anisotropy: 16,
    pbrEnvMap: true,
    bumpMaps: true,
    weatherCount: 520,
    particleCap: 260,
    decorScale: 1.15,
    particles: true
  }
};

function configureSharpTexture(tex, anisotropy = 8) {
  if (!tex || !window.THREE) return tex;
  const THREE = window.THREE;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  } else if ('encoding' in tex && THREE.sRGBEncoding) {
    tex.encoding = THREE.sRGBEncoding;
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('frontier_kart_racing_settings_v1');
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_SETTINGS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    if (!QUALITY_PRESETS[merged.quality]) merged.quality = DEFAULT_SETTINGS.quality;
    if (!['auto', '0.75', '1.0', '1.25'].includes(String(merged.renderScale))) merged.renderScale = 'auto';
    if (![2, 3, 5].includes(Number(merged.laps))) merged.laps = 3;
    if (!AI_DIFFICULTY_PRESETS[merged.difficulty]) merged.difficulty = DEFAULT_SETTINGS.difficulty;
    if (!['auto', 'always', 'hidden'].includes(merged.touchControls)) merged.touchControls = 'auto';
    merged.soundEnabled = merged.soundEnabled !== false;
    merged.musicEnabled = merged.musicEnabled !== false;
    merged.motionBlur = merged.motionBlur !== false;
    merged.volume = Number.isFinite(Number(merged.volume)) ? Math.max(0, Math.min(1, Number(merged.volume))) : DEFAULT_SETTINGS.volume;
    merged.selectedPaintIndex = Math.max(0, Math.min(PAINT_SWATCHES.length - 1, Number(merged.selectedPaintIndex) || 0));
    if (!KARTS.some((k) => k.id === merged.selectedKartId)) merged.selectedKartId = DEFAULT_SETTINGS.selectedKartId;
    if (!KART_SKINS.some((s) => s.id === merged.selectedSkinId)) merged.selectedSkinId = DEFAULT_SETTINGS.selectedSkinId;
    if (!TRACKS.some((t) => t.id === merged.selectedTrackId)) merged.selectedTrackId = DEFAULT_SETTINGS.selectedTrackId;
    if (!['morning', 'noon', 'sunset', 'night'].includes(merged.selectedTimeOfDay)) {
      merged.selectedTimeOfDay = DEFAULT_SETTINGS.selectedTimeOfDay;
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

function createFreshProgress() {
  return {
    ...DEFAULT_PROGRESS,
    unlockedKarts: [...DEFAULT_PROGRESS.unlockedKarts],
    unlockedSkins: [...DEFAULT_PROGRESS.unlockedSkins],
    unlockedTracks: [...DEFAULT_PROGRESS.unlockedTracks],
    kartUpgrades: {},
    championship: { unlockedCupIndex: 0, completedCups: {}, activeRun: null },
    defeatedRivals: {},
    stats: { totalPowerupsUsed: 0, totalCoinsCollected: 0, totalTimeTrials: 0, totalShortcutsFound: 0 },
    daily: null,
    claimedAchievements: [],
    bestTimes: {}
  };
}

function resetAllProgress() {
  try {
    localStorage.removeItem(PROGRESS_STORAGE_KEY);
    localStorage.removeItem('frontier_kart_racing_progress_v1');
  } catch {
    // Ignore storage removal errors
  }
  const fresh = createFreshProgress();
  saveProgress(fresh);
  return fresh;
}

function loadProgress() {
  const freshDefault = () => ({
    ...DEFAULT_PROGRESS,
    unlockedKarts: [...DEFAULT_PROGRESS.unlockedKarts],
    unlockedSkins: [...DEFAULT_PROGRESS.unlockedSkins],
    unlockedTracks: [...DEFAULT_PROGRESS.unlockedTracks],
    kartUpgrades: {},
    championship: { unlockedCupIndex: 0, completedCups: {}, activeRun: null },
    defeatedRivals: {},
    stats: { totalPowerupsUsed: 0, totalCoinsCollected: 0, totalTimeTrials: 0, totalShortcutsFound: 0 },
    daily: null,
    claimedAchievements: [],
    bestTimes: {}
  });
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return freshDefault();
    const parsed = JSON.parse(raw);
    const unlockedKarts = Array.from(new Set([...DEFAULT_PROGRESS.unlockedKarts, ...(parsed.unlockedKarts || [])]));
    const unlockedSkins = Array.from(new Set([...DEFAULT_PROGRESS.unlockedSkins, ...(parsed.unlockedSkins || [])]));
    const unlockedTracks = Array.from(new Set([...DEFAULT_PROGRESS.unlockedTracks, ...(parsed.unlockedTracks || [])]));
    const champRaw = parsed.championship && typeof parsed.championship === 'object' ? parsed.championship : {};
    const validActiveRun = champRaw.activeRun && typeof champRaw.activeRun === 'object' && champRaw.activeRun.cupId && Array.isArray(champRaw.activeRun.standings)
      ? champRaw.activeRun
      : null;
    const statsRaw = parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {};
    return {
      coins: Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : DEFAULT_PROGRESS.coins,
      xp: Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0,
      level: Number.isFinite(parsed.level) ? Math.max(1, Math.floor(parsed.level)) : 1,
      unlockedKarts,
      unlockedSkins,
      unlockedTracks,
      kartUpgrades: parsed.kartUpgrades && typeof parsed.kartUpgrades === 'object' ? parsed.kartUpgrades : {},
      championship: {
        unlockedCupIndex: Math.max(0, Math.min(4, Number(champRaw.unlockedCupIndex) || 0)),
        completedCups: champRaw.completedCups && typeof champRaw.completedCups === 'object' ? champRaw.completedCups : {},
        activeRun: validActiveRun
      },
      defeatedRivals: parsed.defeatedRivals && typeof parsed.defeatedRivals === 'object' ? parsed.defeatedRivals : {},
      stats: {
        totalPowerupsUsed: Number(statsRaw.totalPowerupsUsed) || 0,
        totalCoinsCollected: Number(statsRaw.totalCoinsCollected) || 0,
        totalTimeTrials: Number(statsRaw.totalTimeTrials) || 0,
        totalShortcutsFound: Number(statsRaw.totalShortcutsFound) || 0
      },
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : null,
      claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
      totalRaces: Number(parsed.totalRaces) || 0,
      totalWins: Number(parsed.totalWins) || 0,
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {}
    };
  } catch {
    return freshDefault();
  }
}

function getKartUpgrades(progress, kartId) {
  const raw = progress?.kartUpgrades?.[kartId] || {};
  // Backward-compatible with earlier 'armor' key mapped cleanly to 'durability'
  const durVal = raw.durability ?? raw.armor ?? 0;
  return {
    engine: Math.max(0, Math.min(3, Number(raw.engine) || 0)),
    turbo: Math.max(0, Math.min(3, Number(raw.turbo) || 0)),
    tires: Math.max(0, Math.min(3, Number(raw.tires) || 0)),
    handling: Math.max(0, Math.min(3, Number(raw.handling) || 0)),
    durability: Math.max(0, Math.min(3, Number(durVal) || 0))
  };
}

function getUpgradedKartStats(kart, upgrades) {
  const up = upgrades || { engine: 0, turbo: 0, tires: 0, handling: 0, durability: 0 };
  return {
    speed: Math.min(100, kart.stats.speed + up.engine * 4),
    accel: Math.min(100, kart.stats.accel + up.turbo * 4),
    handling: Math.min(100, kart.stats.handling + up.handling * 4),
    drift: Math.min(100, kart.stats.drift + up.tires * 4),
    durability: Math.min(100, kart.stats.durability + up.durability * 4)
  };
}

function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

function getKartById(id) {
  return KARTS.find((k) => k.id === id) || KARTS[0];
}

function getTrackById(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}

Object.assign(FKR, {
  STORAGE_KEY,
  PROGRESS_STORAGE_KEY,
  DEFAULT_SETTINGS,
  DEFAULT_PROGRESS,
  KART_SKINS,
  KART_UPGRADE_COSTS,
  KART_UPGRADE_TYPES,
  RACE_REWARDS,
  PAINT_SWATCHES,
  POWERUPS,
  POWERUP_IDS,
  KARTS,
  TRACKS,
  AI_DIFFICULTY_PRESETS,
  QUALITY_PRESETS,
  loadSettings,
  saveSettings,
  loadProgress,
  saveProgress,
  createFreshProgress,
  resetAllProgress,
  getKartById,
  getTrackById,
  getKartUpgrades,
  getUpgradedKartStats,
  getXpForNextLevel,
  addXpToProgress,
  configureSharpTexture
});
})();
