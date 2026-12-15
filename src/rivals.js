// Frontier Kart Racing - TAHAP 2: 5 Distinct Rivals & Boss Race Progression
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});

  const RIVALS = [
    {
      id: 'blaze',
      name: 'Blaze',
      title: 'Raja Kecepatan Pesisir',
      archetype: 'aggressive',
      specialty: 'Agresif & Cepat — memburu Boost Pad dan menyalip tanpa ragu.',
      quote: '"Kalau bisa tancap gas penuh, buat apa mengerem?"',
      icon: '🔥',
      color: '#ff4d2e',
      paintHex: 0xff3b1f,
      cupId: 'rookie-cup',
      trackId: 'sunset-lagoon',
      kartId: 'tide-breaker',
      laps: 3,
      stats: { speed: 93, accel: 82, handling: 76, drift: 78, durability: 72 },
      bossUpgrades: { engine: 1, turbo: 1, tires: 0, armor: 0 },
      rewards: {
        firstWinCoins: 180,
        firstWinXp: 160,
        repeatWinCoins: 95,
        repeatWinXp: 85
      },
      // Fair, physics-respecting AI tuning (NO speed hacks, NO teleport)
      aiProfile: {
        speedScale: 0.99,
        baseSpeedFactor: 1.02,
        cornerSlowdown: 0.91,
        driftAggression: 0.65,
        apexStrength: 18,
        boostHuntWeight: 1.0,
        itemHuntWeight: 0.65,
        defensiveBlock: 0.35,
        unpredictability: 0.25,
        itemUseChance: 0.90,
        sensorRange: 46,
        preferredLane: -1.8
      }
    },
    {
      id: 'drift',
      name: 'Drift',
      title: 'Master Tikungan Hutan',
      archetype: 'drifter',
      specialty: 'Ahli Drifting & Tikungan — memotong apex dan memicu Mini-Turbo beruntun.',
      quote: '"Tikungan tajam bukan hambatan, tapi lintasan luncurnya!"',
      icon: '💨',
      color: '#22c55e',
      paintHex: 0x16a34a,
      cupId: 'jungle-cup',
      trackId: 'jungle-rush',
      kartId: 'mango-turbo',
      laps: 3,
      stats: { speed: 82, accel: 93, handling: 95, drift: 98, durability: 74 },
      bossUpgrades: { engine: 1, turbo: 1, tires: 2, armor: 0 },
      rewards: {
        firstWinCoins: 230,
        firstWinXp: 210,
        repeatWinCoins: 120,
        repeatWinXp: 105
      },
      aiProfile: {
        speedScale: 1.00,
        baseSpeedFactor: 1.015,
        cornerSlowdown: 0.93,
        driftAggression: 0.98,
        apexStrength: 24,
        boostHuntWeight: 0.75,
        itemHuntWeight: 0.70,
        defensiveBlock: 0.25,
        unpredictability: 0.30,
        itemUseChance: 0.88,
        sensorRange: 44,
        preferredLane: 0.8
      }
    },
    {
      id: 'trick',
      name: 'Trick',
      title: 'Ahli Taktik Power-Up',
      archetype: 'trickster',
      specialty: 'Pintar Power-Up — berburu Item Box, menebar jebakan, & memakai Shield tepat waktu.',
      quote: '"Kecepatan itu bagus, tapi kejutan di tikungan jauh lebih seru!"',
      icon: '🎭',
      color: '#ec4899',
      paintHex: 0xdb2777,
      cupId: 'desert-cup',
      trackId: 'desert-canyon',
      kartId: 'volcano-drift',
      laps: 3,
      stats: { speed: 86, accel: 86, handling: 85, drift: 86, durability: 86 },
      bossUpgrades: { engine: 1, turbo: 1, tires: 1, armor: 1 },
      rewards: {
        firstWinCoins: 290,
        firstWinXp: 260,
        repeatWinCoins: 145,
        repeatWinXp: 130
      },
      aiProfile: {
        speedScale: 1.00,
        baseSpeedFactor: 1.015,
        cornerSlowdown: 0.90,
        driftAggression: 0.78,
        apexStrength: 19,
        boostHuntWeight: 0.60,
        itemHuntWeight: 1.0,
        defensiveBlock: 0.40,
        unpredictability: 0.45,
        itemUseChance: 0.98,
        sensorRange: 50,
        preferredLane: 2.0
      }
    },
    {
      id: 'titan',
      name: 'Titan',
      title: 'Benteng Pegunungan Es',
      archetype: 'tank',
      specialty: 'Tangguh & Sulit Disalip — menjaga jalur tengah dan sangat stabil di tikungan es.',
      quote: '"Coba saja menyalip jika kau sanggup menembus jalurku!"',
      icon: '🛡️',
      color: '#f97316',
      paintHex: 0x334155,
      cupId: 'ice-cup',
      trackId: 'snow-mountain',
      kartId: 'titan-crusher',
      laps: 3,
      stats: { speed: 89, accel: 76, handling: 79, drift: 78, durability: 99 },
      bossUpgrades: { engine: 1, turbo: 1, tires: 1, armor: 2 },
      rewards: {
        firstWinCoins: 360,
        firstWinXp: 320,
        repeatWinCoins: 175,
        repeatWinXp: 155
      },
      aiProfile: {
        speedScale: 1.01,
        baseSpeedFactor: 1.02,
        cornerSlowdown: 0.90,
        driftAggression: 0.74,
        apexStrength: 17,
        boostHuntWeight: 0.70,
        itemHuntWeight: 0.75,
        defensiveBlock: 0.90,
        unpredictability: 0.15,
        itemUseChance: 0.92,
        sensorRange: 38,
        preferredLane: 0.0
      }
    },
    {
      id: 'phantom',
      name: 'Phantom',
      title: 'Bayangan Pulau Vulkanik',
      archetype: 'phantom',
      specialty: 'Strategis & Tak Terduga — mengubah racing line tiap sektor, berburu boost & taktik elite.',
      quote: '"Saat kau mengira sudah membaca jalanku, aku sudah di depanmu."',
      icon: '👻',
      color: '#a855f7',
      paintHex: 0x6d28d9,
      cupId: 'world-championship',
      trackId: 'volcano-island',
      kartId: 'apex-flash',
      laps: 3,
      stats: { speed: 96, accel: 91, handling: 89, drift: 91, durability: 82 },
      bossUpgrades: { engine: 2, turbo: 1, tires: 2, armor: 1 },
      rewards: {
        firstWinCoins: 480,
        firstWinXp: 440,
        repeatWinCoins: 230,
        repeatWinXp: 200
      },
      aiProfile: {
        speedScale: 1.02,
        baseSpeedFactor: 1.02,
        cornerSlowdown: 0.93,
        driftAggression: 0.92,
        apexStrength: 23,
        boostHuntWeight: 0.95,
        itemHuntWeight: 0.90,
        defensiveBlock: 0.65,
        unpredictability: 0.95,
        itemUseChance: 0.96,
        sensorRange: 50,
        preferredLane: -0.6
      }
    }
  ];

  function getRivalById(id) {
    return RIVALS.find((r) => r.id === id) || null;
  }

  function getRivalForCup(cupId) {
    return RIVALS.find((r) => r.cupId === cupId) || RIVALS[0];
  }

  function getRivalDefeatSummary(progress) {
    const map = progress?.defeatedRivals || {};
    let defeatedCount = 0;
    for (const r of RIVALS) {
      if (map[r.id]?.defeated) defeatedCount += 1;
    }
    return {
      defeatedCount,
      totalRivals: RIVALS.length,
      allDefeated: defeatedCount >= RIVALS.length
    };
  }

  function recordRivalBossResult(rivalId, playerWon, finishTime, progress) {
    const rival = getRivalById(rivalId);
    if (!rival) return null;

    if (!progress.defeatedRivals || typeof progress.defeatedRivals !== 'object') {
      progress.defeatedRivals = {};
    }

    const prev = progress.defeatedRivals[rival.id] || { defeated: false, wins: 0, bestTime: null };
    const isFirstDefeat = playerWon && !prev.defeated;

    let rewardCoins = 0;
    let rewardXp = 0;
    let xpRes = { leveledUp: false, level: progress.level || 1 };

    if (playerWon) {
      rewardCoins = isFirstDefeat ? rival.rewards.firstWinCoins : rival.rewards.repeatWinCoins;
      rewardXp = isFirstDefeat ? rival.rewards.firstWinXp : rival.rewards.repeatWinXp;
      progress.coins += rewardCoins;
      xpRes = FKR.addXpToProgress ? FKR.addXpToProgress(progress, rewardXp) : xpRes;

      const bestTime = finishTime && (!prev.bestTime || finishTime < prev.bestTime)
        ? finishTime
        : prev.bestTime;

      progress.defeatedRivals[rival.id] = {
        defeated: true,
        wins: (prev.wins || 0) + 1,
        bestTime
      };
    }

    return {
      rival,
      playerWon,
      isFirstDefeat,
      rewardCoins,
      rewardXp,
      leveledUp: xpRes.leveledUp,
      newLevel: xpRes.level
    };
  }

  Object.assign(FKR, {
    RIVALS,
    getRivalById,
    getRivalForCup,
    getRivalDefeatSummary,
    recordRivalBossResult
  });
})();
