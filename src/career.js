// Frontier Kart Racing - TAHAP 1: Career & Championship System (5 Linear Cups, Points, Standings & Resume)
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});

  // Exact official Championship points table
  const CHAMPIONSHIP_POINTS = {
    1: 10,
    2: 8,
    3: 6,
    4: 4,
    5: 2,
    6: 0,
    7: 0,
    8: 0
  };

  function getChampionshipPoints(rank) {
    return CHAMPIONSHIP_POINTS[rank] ?? 0;
  }

  const CHAMPIONSHIP_CUPS = [
    {
      id: 'rookie-cup',
      index: 0,
      regionName: 'Sunset Lagoon',
      cupName: 'Rookie Cup',
      fullTitle: 'Sunset Lagoon — Rookie Cup',
      trackId: 'sunset-lagoon',
      biomeIcon: '🌴',
      difficultyLabel: 'Hard — Kejuaraan Pembuka',
      summary: 'Kejuaraan pembuka di pesisir tropis. Raih podium di klasemen akhir untuk membuka Jungle Cup!',
      requirementRank: 2,
      requirementText: 'Finis minimal Peringkat 2 di Klasemen Akhir',
      rivalId: 'blaze',
      bossName: 'Blaze',
      bossKartId: 'tide-breaker',
      rewards: {
        first: { coins: 200, xp: 180 },
        second: { coins: 140, xp: 130 },
        third: { coins: 90, xp: 90 },
        fourth: { coins: 50, xp: 60 }
      },
      races: [
        { name: 'Race 1: Lagoon Qualifier', trackId: 'sunset-lagoon', mode: 'hybrid', laps: 2, aiScale: 0.94 },
        { name: 'Race 2: Coconut Bay Sprint', trackId: 'coconut-bay', mode: 'battle', laps: 2, aiScale: 0.96 },
        { name: 'Race 3: Sunset Finale', trackId: 'sunset-lagoon', mode: 'boss', laps: 3, aiScale: 0.98 }
      ]
    },
    {
      id: 'jungle-cup',
      index: 1,
      regionName: 'Jungle Rush',
      cupName: 'Jungle Cup',
      fullTitle: 'Jungle Rush — Jungle Cup',
      trackId: 'jungle-rush',
      biomeIcon: '🌿',
      difficultyLabel: 'Hard — Sirkuit Hutan',
      summary: 'Taklukkan jembatan kayu dan tikungan tajam hutan tropis melawan Master Drift Bimo.',
      requirementRank: 2,
      requirementText: 'Finis minimal Peringkat 2 di Klasemen Akhir',
      rivalId: 'drift',
      bossName: 'Drift',
      bossKartId: 'mango-turbo',
      rewards: {
        first: { coins: 260, xp: 240 },
        second: { coins: 180, xp: 170 },
        third: { coins: 120, xp: 110 },
        fourth: { coins: 70, xp: 75 }
      },
      races: [
        { name: 'Race 1: Canopy Trail', trackId: 'jungle-rush', mode: 'hybrid', laps: 2, aiScale: 0.96 },
        { name: 'Race 2: Lagoon Rematch', trackId: 'sunset-lagoon', mode: 'battle', laps: 2, aiScale: 0.98 },
        { name: 'Race 3: Jungle Bridge Finale', trackId: 'jungle-rush', mode: 'boss', laps: 3, aiScale: 1.00 }
      ]
    },
    {
      id: 'desert-cup',
      index: 2,
      regionName: 'Desert Canyon',
      cupName: 'Desert Cup',
      fullTitle: 'Desert Canyon — Desert Cup',
      trackId: 'desert-canyon',
      biomeIcon: '🏜️',
      difficultyLabel: 'Hard — Ngarai Cepat',
      summary: 'Lintasan gurun berkelok berkecepatan tinggi dengan persaingan battle sengit.',
      requirementRank: 2,
      requirementText: 'Finis minimal Peringkat 2 di Klasemen Akhir',
      rivalId: 'trick',
      bossName: 'Trick',
      bossKartId: 'volcano-drift',
      rewards: {
        first: { coins: 340, xp: 320 },
        second: { coins: 230, xp: 220 },
        third: { coins: 150, xp: 140 },
        fourth: { coins: 90, xp: 90 }
      },
      races: [
        { name: 'Race 1: Red Gorge Run', trackId: 'desert-canyon', mode: 'hybrid', laps: 2, aiScale: 0.98 },
        { name: 'Race 2: Jungle Ambush', trackId: 'jungle-rush', mode: 'battle', laps: 3, aiScale: 1.00 },
        { name: 'Race 3: Canyon Showdown', trackId: 'desert-canyon', mode: 'boss', laps: 3, aiScale: 1.02 }
      ]
    },
    {
      id: 'ice-cup',
      index: 3,
      regionName: 'Snow Mountain',
      cupName: 'Ice Cup',
      fullTitle: 'Snow Mountain — Ice Cup',
      trackId: 'snow-mountain',
      biomeIcon: '❄️',
      difficultyLabel: 'Hard — Pegunungan Es',
      summary: 'Uji kendali drift di tikungan es licin dan jembatan es untuk merebut tiket World Championship.',
      requirementRank: 2,
      requirementText: 'Finis minimal Peringkat 2 di Klasemen Akhir',
      rivalId: 'titan',
      bossName: 'Titan',
      bossKartId: 'titan-crusher',
      rewards: {
        first: { coins: 420, xp: 400 },
        second: { coins: 290, xp: 280 },
        third: { coins: 190, xp: 180 },
        fourth: { coins: 110, xp: 110 }
      },
      races: [
        { name: 'Race 1: Frostbite Circuit', trackId: 'snow-mountain', mode: 'hybrid', laps: 3, aiScale: 1.00 },
        { name: 'Race 2: Canyon Frost Clash', trackId: 'desert-canyon', mode: 'battle', laps: 3, aiScale: 1.02 },
        { name: 'Race 3: Ice Summit Finale', trackId: 'snow-mountain', mode: 'boss', laps: 3, aiScale: 1.04 }
      ]
    },
    {
      id: 'world-championship',
      index: 4,
      regionName: 'Volcano Island',
      cupName: 'World Championship',
      fullTitle: 'Volcano Island — World Championship',
      trackId: 'volcano-island',
      biomeIcon: '🌋',
      difficultyLabel: 'Hard — Kejuaraan Dunia',
      summary: 'Kejuaraan puncak 4 balapan lintas wilayah menuju Volcano Island. Raih Juara 1 Klasemen untuk Trofi Dunia!',
      requirementRank: 1,
      requirementText: 'Raih Peringkat 1 (Juara Umum) di Klasemen Akhir',
      rivalId: 'phantom',
      bossName: 'Phantom',
      bossKartId: 'apex-flash',
      rewards: {
        first: { coins: 650, xp: 600 },
        second: { coins: 400, xp: 380 },
        third: { coins: 260, xp: 250 },
        fourth: { coins: 150, xp: 150 }
      },
      races: [
        { name: 'Race 1: Jungle Qualifier', trackId: 'jungle-rush', mode: 'hybrid', laps: 3, aiScale: 1.02 },
        { name: 'Race 2: Desert Storm Battle', trackId: 'desert-canyon', mode: 'battle', laps: 3, aiScale: 1.03 },
        { name: 'Race 3: Frozen Peak Clash', trackId: 'snow-mountain', mode: 'battle', laps: 3, aiScale: 1.04 },
        { name: 'Race 4: Volcano Grand Finale', trackId: 'volcano-island', mode: 'boss', laps: 3, aiScale: 1.06 }
      ]
    }
  ];

  function getCupById(cupId) {
    return CHAMPIONSHIP_CUPS.find((c) => c.id === cupId) || null;
  }

  function isCupUnlocked(cupIndex, progress) {
    const unlockedIdx = progress?.championship?.unlockedCupIndex ?? 0;
    return cupIndex <= unlockedIdx;
  }

  function getCareerSummary(progress) {
    const champ = progress?.championship || { unlockedCupIndex: 0, completedCups: {}, activeRun: null };
    const completed = champ.completedCups || {};
    let clearedCups = 0;
    let goldTrophies = 0;
    for (const c of CHAMPIONSHIP_CUPS) {
      const rec = completed[c.id];
      if (rec?.cleared) clearedCups += 1;
      if (rec?.bestRank === 1) goldTrophies += 1;
    }
    return {
      totalCups: CHAMPIONSHIP_CUPS.length,
      clearedCups,
      goldTrophies,
      unlockedCupIndex: champ.unlockedCupIndex ?? 0,
      hasActiveRun: Boolean(champ.activeRun && getCupById(champ.activeRun.cupId)),
      isWorldChampion: Boolean(completed['world-championship']?.cleared)
    };
  }

  function createChampionshipRun(cupId, playerKartCfg, allKarts) {
    const cup = getCupById(cupId);
    if (!cup) return null;

    // Build consistent 4-racer Championship roster (Player + Cup Boss + 2 Rivals)
    const standings = [
      {
        id: 'player',
        name: playerKartCfg.driver,
        kartId: playerKartCfg.id,
        kartName: playerKartCfg.name,
        isPlayer: true,
        isBoss: false,
        color: '#ff3b30',
        points: 0,
        lastPoints: 0,
        lastRank: 0,
        wins: 0
      }
    ];

    const usedIds = new Set([playerKartCfg.id]);
    const rivalObj = FKR.getRivalById ? FKR.getRivalById(cup.rivalId) : null;
    const bossCfg = allKarts.find((k) => k.id === (rivalObj?.kartId || cup.bossKartId))
      || allKarts.find((k) => !usedIds.has(k.id))
      || allKarts[0];
    usedIds.add(bossCfg.id);
    standings.push({
      id: 'boss',
      rivalId: rivalObj?.id || cup.rivalId || null,
      name: rivalObj ? `${rivalObj.icon} ${rivalObj.name}` : cup.bossName,
      kartId: bossCfg.id,
      kartName: bossCfg.name,
      paintHex: rivalObj?.paintHex ?? null,
      isPlayer: false,
      isBoss: true,
      color: rivalObj?.color || '#facc15',
      points: 0,
      lastPoints: 0,
      lastRank: 0,
      wins: 0
    });

    const rivalColors = ['#00e5ff', '#c77dff'];
    const pool = allKarts.filter((k) => !usedIds.has(k.id));
    for (let i = 0; i < 2 && pool.length > 0; i++) {
      const idx = (cup.index * 2 + i) % pool.length;
      const cfg = pool.splice(idx, 1)[0];
      standings.push({
        id: `rival-${i + 1}`,
        name: cfg.driver,
        kartId: cfg.id,
        kartName: cfg.name,
        isPlayer: false,
        isBoss: false,
        color: rivalColors[i],
        points: 0,
        lastPoints: 0,
        lastRank: 0,
        wins: 0
      });
    }

    return {
      cupId: cup.id,
      currentRaceIndex: 0,
      standings,
      raceHistory: []
    };
  }

  function sortChampionshipStandings(standings) {
    return [...standings].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (a.lastRank !== b.lastRank) return (a.lastRank || 9) - (b.lastRank || 9);
      return a.isPlayer ? -1 : 1;
    });
  }

  /**
   * Records finished race positions into the active Championship run.
   * raceResults: array ordered by finish rank [{ racerId, rank, time }]
   */
  function recordChampionshipRaceResult(activeRun, raceResults, trackName) {
    const cup = getCupById(activeRun.cupId);
    if (!cup) return null;

    let playerPointsEarned = 0;
    let playerRank = 4;

    for (const r of raceResults) {
      const entry = activeRun.standings.find((s) => s.id === r.racerId);
      if (!entry) continue;
      const pts = getChampionshipPoints(r.rank);
      entry.points += pts;
      entry.lastPoints = pts;
      entry.lastRank = r.rank;
      if (r.rank === 1) entry.wins += 1;
      if (entry.isPlayer) {
        playerPointsEarned = pts;
        playerRank = r.rank;
      }
    }

    activeRun.standings = sortChampionshipStandings(activeRun.standings);
    activeRun.raceHistory.push({
      raceIndex: activeRun.currentRaceIndex,
      raceName: cup.races[activeRun.currentRaceIndex]?.name || `Race ${activeRun.currentRaceIndex + 1}`,
      trackName,
      playerRank,
      pointsEarned: playerPointsEarned
    });

    const completedRaceIndex = activeRun.currentRaceIndex;
    activeRun.currentRaceIndex += 1;
    const isCupComplete = activeRun.currentRaceIndex >= cup.races.length;

    const playerStandingsIdx = activeRun.standings.findIndex((s) => s.isPlayer);
    return {
      cup,
      completedRaceNumber: completedRaceIndex + 1,
      totalRaces: cup.races.length,
      playerRank,
      playerPointsEarned,
      playerCupRank: playerStandingsIdx >= 0 ? playerStandingsIdx + 1 : 4,
      playerTotalPoints: activeRun.standings[playerStandingsIdx]?.points ?? 0,
      standings: activeRun.standings,
      isCupComplete
    };
  }

  function finalizeChampionship(activeRun, progress) {
    const cup = getCupById(activeRun.cupId);
    if (!cup) return null;

    const finalStandings = sortChampionshipStandings(activeRun.standings);
    const playerIdx = finalStandings.findIndex((s) => s.isPlayer);
    const finalRank = playerIdx >= 0 ? playerIdx + 1 : 4;
    const playerPoints = finalStandings[playerIdx]?.points ?? 0;
    const cleared = finalRank <= cup.requirementRank;

    const rewardTier = finalRank === 1
      ? cup.rewards.first
      : (finalRank === 2 ? cup.rewards.second : (finalRank === 3 ? cup.rewards.third : cup.rewards.fourth));

    const trophy = finalRank === 1 ? '🥇' : (finalRank === 2 ? '🥈' : (finalRank === 3 ? '🥉' : '🏁'));

    if (!progress.championship) {
      progress.championship = { unlockedCupIndex: 0, completedCups: {}, activeRun: null };
    }
    if (!progress.championship.completedCups) {
      progress.championship.completedCups = {};
    }

    const prev = progress.championship.completedCups[cup.id] || {
      cleared: false,
      bestRank: 4,
      bestPoints: 0,
      trophy: '🏁'
    };

    const bestRank = Math.min(prev.bestRank || 4, finalRank);
    const bestTrophy = bestRank === 1 ? '🥇' : (bestRank === 2 ? '🥈' : (bestRank === 3 ? '🥉' : '🏁'));

    progress.championship.completedCups[cup.id] = {
      cleared: prev.cleared || cleared,
      bestRank,
      bestPoints: Math.max(prev.bestPoints || 0, playerPoints),
      trophy: bestTrophy
    };

    let newlyUnlockedCup = null;
    if (cleared) {
      const nextIdx = cup.index + 1;
      if (nextIdx < CHAMPIONSHIP_CUPS.length && progress.championship.unlockedCupIndex < nextIdx) {
        progress.championship.unlockedCupIndex = nextIdx;
        newlyUnlockedCup = CHAMPIONSHIP_CUPS[nextIdx];
        if (!progress.unlockedTracks.includes(newlyUnlockedCup.trackId)) {
          progress.unlockedTracks.push(newlyUnlockedCup.trackId);
        }
      }
    }

    // Award Championship Coins + XP
    progress.coins += rewardTier.coins;
    const xpResult = FKR.addXpToProgress ? FKR.addXpToProgress(progress, rewardTier.xp) : { leveledUp: false, level: progress.level || 1 };

    // Clear activeRun since Championship is finished
    progress.championship.activeRun = null;

    return {
      cup,
      finalRank,
      playerPoints,
      cleared,
      trophy,
      rewardCoins: rewardTier.coins,
      rewardXp: rewardTier.xp,
      leveledUp: xpResult.leveledUp,
      newLevel: xpResult.level,
      finalStandings,
      newlyUnlockedCup,
      isWorldChampion: cup.id === 'world-championship' && cleared
    };
  }

  Object.assign(FKR, {
    CHAMPIONSHIP_POINTS,
    CHAMPIONSHIP_CUPS,
    getChampionshipPoints,
    getCupById,
    isCupUnlocked,
    getCareerSummary,
    createChampionshipRun,
    recordChampionshipRaceResult,
    finalizeChampionship
  });
})();
