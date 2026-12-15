// Frontier Kart Racing - TAHAP 4: Player Progression, Daily Missions, Achievements, Stats & Unlock Rules
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});

  const DAILY_MISSION_TEMPLATES = [
    {
      id: 'daily_win_2',
      title: 'Menangkan 2 Balapan',
      icon: '🏆',
      metric: 'wins',
      target: 2,
      rewardCoins: 110,
      rewardXp: 100
    },
    {
      id: 'daily_coins_20',
      title: 'Kumpulkan 20 Koin di Lintasan',
      icon: '🪙',
      metric: 'coins',
      target: 20,
      rewardCoins: 90,
      rewardXp: 85
    },
    {
      id: 'daily_powerup_5',
      title: 'Gunakan Power-Up 5 Kali',
      icon: '⚡',
      metric: 'powerups',
      target: 5,
      rewardCoins: 85,
      rewardXp: 80
    },
    {
      id: 'daily_timetrial_1',
      title: 'Selesaikan 1 Time Trial',
      icon: '⏱️',
      metric: 'timeTrials',
      target: 1,
      rewardCoins: 100,
      rewardXp: 95
    },
    {
      id: 'daily_rival_1',
      title: 'Kalahkan 1 Rival Boss',
      icon: '⚔️',
      metric: 'rivals',
      target: 1,
      rewardCoins: 130,
      rewardXp: 120
    }
  ];

  const ACHIEVEMENTS = [
    {
      id: 'ach_first_win',
      title: 'Kemenangan Pertama',
      desc: 'Menangkan 1 balapan di mode apa saja.',
      icon: '🥇',
      rewardCoins: 80,
      rewardXp: 70,
      getProgress: (p) => Math.min(1, p.totalWins || 0),
      target: 1
    },
    {
      id: 'ach_veteran_5',
      title: 'Pembalap Berpengalaman',
      desc: 'Selesaikan total 5 balapan.',
      icon: '🏁',
      rewardCoins: 120,
      rewardXp: 110,
      getProgress: (p) => Math.min(5, p.totalRaces || 0),
      target: 5
    },
    {
      id: 'ach_battle_15',
      title: 'Ahli Battle Racing',
      desc: 'Gunakan power-up sebanyak 15 kali.',
      icon: '⚡',
      rewardCoins: 140,
      rewardXp: 130,
      getProgress: (p) => Math.min(15, p.stats?.totalPowerupsUsed || 0),
      target: 15
    },
    {
      id: 'ach_explorer_3',
      title: 'Penjelajah Jalan Rahasia',
      desc: 'Temukan jalan rahasia (shortcut) 3 kali.',
      icon: '✨',
      rewardCoins: 150,
      rewardXp: 140,
      getProgress: (p) => Math.min(3, p.stats?.totalShortcutsFound || 0),
      target: 3
    },
    {
      id: 'ach_rival_slayer',
      title: 'Penakluk Rival',
      desc: 'Kalahkan minimal 3 Rival Boss berbeda.',
      icon: '⚔️',
      rewardCoins: 220,
      rewardXp: 200,
      getProgress: (p) => Math.min(3, Object.values(p.defeatedRivals || {}).filter((r) => r?.defeated).length),
      target: 3
    },
    {
      id: 'ach_garage_collector',
      title: 'Kolektor Garasi',
      desc: 'Miliki minimal 4 kendaraan kart terbuka.',
      icon: '🏎️',
      rewardCoins: 180,
      rewardXp: 160,
      getProgress: (p) => Math.min(4, (p.unlockedKarts || []).length),
      target: 4
    },
    {
      id: 'ach_time_master',
      title: 'Raja Time Trial',
      desc: 'Selesaikan 2 balapan Time Trial.',
      icon: '⏱️',
      rewardCoins: 150,
      rewardXp: 140,
      getProgress: (p) => Math.min(2, p.stats?.totalTimeTrials || 0),
      target: 2
    },
    {
      id: 'ach_cup_champ',
      title: 'Juara Kejuaraan',
      desc: 'Selesaikan minimal 1 Championship Cup.',
      icon: '🏆',
      rewardCoins: 240,
      rewardXp: 220,
      getProgress: (p) => Math.min(1, Object.values(p.championship?.completedCups || {}).filter((c) => c?.cleared).length),
      target: 1
    }
  ];

  function getTodayDateKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function ensureProgressionState(progress) {
    if (!progress.stats || typeof progress.stats !== 'object') {
      progress.stats = {
        totalPowerupsUsed: 0,
        totalCoinsCollected: 0,
        totalTimeTrials: 0,
        totalShortcutsFound: 0
      };
    }
    if (!Array.isArray(progress.claimedAchievements)) {
      progress.claimedAchievements = [];
    }
    const today = getTodayDateKey();
    if (!progress.daily || progress.daily.date !== today || typeof progress.daily.counters !== 'object') {
      progress.daily = {
        date: today,
        counters: { wins: 0, coins: 0, powerups: 0, timeTrials: 0, rivals: 0 },
        claimedIds: []
      };
    }
    if (!Array.isArray(progress.daily.claimedIds)) {
      progress.daily.claimedIds = [];
    }
    return progress;
  }

  function recordProgressionMetrics(progress, delta = {}) {
    ensureProgressionState(progress);
    const s = progress.stats;
    const d = progress.daily.counters;

    if (delta.wins) d.wins += delta.wins;
    if (delta.coins) {
      s.totalCoinsCollected = (s.totalCoinsCollected || 0) + delta.coins;
      d.coins += delta.coins;
    }
    if (delta.powerups) {
      s.totalPowerupsUsed = (s.totalPowerupsUsed || 0) + delta.powerups;
      d.powerups += delta.powerups;
    }
    if (delta.timeTrials) {
      s.totalTimeTrials = (s.totalTimeTrials || 0) + delta.timeTrials;
      d.timeTrials += delta.timeTrials;
    }
    if (delta.rivals) {
      d.rivals += delta.rivals;
    }
    if (delta.shortcuts) {
      s.totalShortcutsFound = (s.totalShortcutsFound || 0) + delta.shortcuts;
    }
  }

  function claimDailyMission(progress, missionId) {
    ensureProgressionState(progress);
    const tpl = DAILY_MISSION_TEMPLATES.find((m) => m.id === missionId);
    if (!tpl) return null;
    // Strict anti-double-claim guard
    if (progress.daily.claimedIds.includes(missionId)) return null;

    const current = progress.daily.counters[tpl.metric] || 0;
    if (current < tpl.target) return null;

    progress.daily.claimedIds.push(missionId);
    progress.coins += tpl.rewardCoins;
    const xpRes = FKR.addXpToProgress ? FKR.addXpToProgress(progress, tpl.rewardXp) : { leveledUp: false, level: progress.level || 1 };
    if (xpRes.leveledUp) {
      progress.coins += 50; // Level-up bonus coins!
    }
    return {
      title: tpl.title,
      rewardCoins: tpl.rewardCoins + (xpRes.leveledUp ? 50 : 0),
      rewardXp: tpl.rewardXp,
      leveledUp: xpRes.leveledUp,
      newLevel: xpRes.level
    };
  }

  function claimAchievement(progress, achId) {
    ensureProgressionState(progress);
    const ach = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!ach) return null;
    // Strict anti-double-claim guard
    if (progress.claimedAchievements.includes(achId)) return null;

    const val = ach.getProgress(progress);
    if (val < ach.target) return null;

    progress.claimedAchievements.push(achId);
    progress.coins += ach.rewardCoins;
    const xpRes = FKR.addXpToProgress ? FKR.addXpToProgress(progress, ach.rewardXp) : { leveledUp: false, level: progress.level || 1 };
    if (xpRes.leveledUp) {
      progress.coins += 50;
    }
    return {
      title: ach.title,
      rewardCoins: ach.rewardCoins + (xpRes.leveledUp ? 50 : 0),
      rewardXp: ach.rewardXp,
      leveledUp: xpRes.leveledUp,
      newLevel: xpRes.level
    };
  }

  function countUnclaimedRewards(progress) {
    ensureProgressionState(progress);
    let count = 0;
    for (const m of DAILY_MISSION_TEMPLATES) {
      if (!progress.daily.claimedIds.includes(m.id) && (progress.daily.counters[m.metric] || 0) >= m.target) {
        count += 1;
      }
    }
    for (const a of ACHIEVEMENTS) {
      if (!progress.claimedAchievements.includes(a.id) && a.getProgress(progress) >= a.target) {
        count += 1;
      }
    }
    return count;
  }

  /**
   * Evaluates clear unlock requirements for locked vehicles in Garage.
   */
  function checkKartUnlockRequirement(kart, progress) {
    if (!kart) return { eligible: true, text: '' };
    const req = kart.unlockReq;
    if (!req) return { eligible: true, text: 'Siap dibeli dengan koin' };

    const lvl = progress.level || 1;
    const races = progress.totalRaces || 0;
    const defeatedMap = progress.defeatedRivals || {};
    const defeatedCount = Object.values(defeatedMap).filter((r) => r?.defeated).length;
    const completedCups = progress.championship?.completedCups || {};

    if (req.type === 'races') {
      const ok = races >= req.minRaces || lvl >= 2;
      return { eligible: ok, text: `Syarat: Selesaikan ${req.minRaces} balapan` };
    }
    if (req.type === 'level_or_rival') {
      const ok = lvl >= req.minLevel || Boolean(defeatedMap[req.rivalId]?.defeated);
      return { eligible: ok, text: `Syarat: Level ${req.minLevel} atau Kalahkan ${req.rivalName}` };
    }
    if (req.type === 'level_or_cup') {
      const ok = lvl >= req.minLevel || Boolean(completedCups[req.cupId]?.cleared);
      return { eligible: ok, text: `Syarat: Level ${req.minLevel} atau Selesaikan ${req.cupName}` };
    }
    if (req.type === 'level_or_rivals') {
      const ok = lvl >= req.minLevel || defeatedCount >= req.minRivals;
      return { eligible: ok, text: `Syarat: Level ${req.minLevel} atau Kalahkan ${req.minRivals} Rival` };
    }
    return { eligible: true, text: 'Siap dibeli dengan koin' };
  }

  Object.assign(FKR, {
    DAILY_MISSION_TEMPLATES,
    ACHIEVEMENTS,
    getTodayDateKey,
    ensureProgressionState,
    recordProgressionMetrics,
    claimDailyMission,
    claimAchievement,
    countUnclaimedRewards,
    checkKartUnlockRequirement
  });
})();
