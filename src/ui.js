// Frontier Kart Racing - Complete UI: 6-Button Menu, 8-Kart Garage w/ Unlock, 6-Track Select, Battle HUD & Coins
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});
  const {
    KARTS,
    TRACKS,
    PAINT_SWATCHES,
    KART_SKINS,
    POWERUPS,
    KART_UPGRADE_COSTS,
    KART_UPGRADE_TYPES,
    getKartUpgrades,
    getUpgradedKartStats,
    getXpForNextLevel,
    getTrackById,
    getKartById,
    getRivalById,
    getRivalForCup,
    getRivalDefeatSummary,
    DAILY_MISSION_TEMPLATES,
    ACHIEVEMENTS,
    ensureProgressionState,
    countUnclaimedRewards,
    checkKartUnlockRequirement,
    CHAMPIONSHIP_CUPS,
    getCupById,
    isCupUnlocked,
    getCareerSummary
  } = FKR;

  function formatTime(sec) {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '--:--.--';
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const cs = Math.floor((clamped * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function ordinalSuffix(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

class UIManager {
  constructor(callbacks) {
    this.cb = callbacks;

    this.screens = {
      menu: document.getElementById('screen-menu'),
      career: document.getElementById('screen-career'),
      missions: document.getElementById('screen-missions'),
      garage: document.getElementById('screen-garage'),
      tracks: document.getElementById('screen-tracks'),
      settings: document.getElementById('screen-settings'),
      about: document.getElementById('screen-about'),
      mpHub: document.getElementById('screen-mp-hub'),
      mpLobby: document.getElementById('screen-mp-lobby'),
      hud: document.getElementById('hud-layer'),
      pause: document.getElementById('overlay-pause'),
      results: document.getElementById('overlay-results'),
      cupComplete: document.getElementById('overlay-cup-complete'),
      rivalIntro: document.getElementById('overlay-rival-intro'),
      confirmReset: document.getElementById('overlay-confirm-reset')
    };

    this.hud = {
      speedValue: document.getElementById('hud-speed-value'),
      speedBar: document.getElementById('hud-speed-bar'),
      boostBadge: document.getElementById('hud-boost-badge'),
      posValue: document.getElementById('hud-pos-value'),
      posTotal: document.getElementById('hud-pos-total'),
      lapValue: document.getElementById('hud-lap-value'),
      timeValue: document.getElementById('hud-time-value'),
      coinsValue: document.getElementById('hud-coins-value'),
      modeBadge: document.getElementById('hud-mode-badge'),
      mpPing: document.getElementById('hud-mp-ping'),
      mpReconnect: document.getElementById('hud-mp-reconnect'),
      powerupSlot: document.getElementById('hud-powerup-slot'),
      powerupIcon: document.getElementById('hud-powerup-icon'),
      powerupName: document.getElementById('hud-powerup-name'),
      statusPills: document.getElementById('hud-status-pills'),
      battleToast: document.getElementById('hud-battle-toast'),
      paintOverlay: document.getElementById('hud-paint-overlay'),
      countdown: document.getElementById('hud-countdown'),
      lapBanner: document.getElementById('hud-lap-banner'),
      wrongWay: document.getElementById('hud-wrong-way'),
      minimap: document.getElementById('hud-minimap'),
      touchLayer: document.getElementById('touch-controls'),
      touchPowerupBtn: document.getElementById('btn-touch-powerup'),
      touchPowerupIcon: document.getElementById('touch-powerup-icon')
    };

    this.minimapCtx = this.hud.minimap ? this.hud.minimap.getContext('2d') : null;
    this.minimapBounds = null;
    this.minimapPoints = [];

    this.menuKartLabel = document.getElementById('menu-current-kart');
    this.menuTrackLabel = document.getElementById('menu-current-track');

    this._lastSpeed = -1;
    this._lastPos = -1;
    this._lastLapText = '';
    this._lastCoins = -1;
    this._lastPowerupId = '__init__';
    this._lastStatusKey = '';
    this._lapBannerTimer = null;
    this._toastTimer = null;

    this._bindButtons();
  }

  getTouchButtonElements() {
    return {
      gas: document.getElementById('btn-touch-gas'),
      brake: document.getElementById('btn-touch-brake'),
      left: document.getElementById('btn-touch-left'),
      right: document.getElementById('btn-touch-right'),
      drift: document.getElementById('btn-touch-drift'),
      powerup: document.getElementById('btn-touch-powerup')
    };
  }

  _bindButtons() {
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', () => {
          this.cb.onClickSound?.();
          fn();
        });
      }
    };

    // Main Menu (Career + Multiplayer + 6 arcade buttons)
    bind('btn-career', () => this.cb.onOpenCareer?.());
    bind('btn-play', () => this.cb.onStartRace(false));
    bind('btn-battle', () => this.cb.onStartRace(true));
    bind('btn-multiplayer', () => this.cb.onOpenMultiplayer?.());
    bind('btn-garage', () => this.cb.onOpenGarage());
    bind('btn-tracks', () => this.cb.onOpenTracks());
    bind('btn-missions', () => this.cb.onOpenMissions?.());
    bind('btn-timetrial', () => this.cb.onStartTimeTrial?.());
    bind('btn-settings', () => this.cb.onOpenSettings());
    bind('btn-about', () => this.cb.onOpenAbout());
    bind('btn-missions-back', () => this.cb.onReturnMenu());

    // Career & Championship navigation
    bind('btn-career-back', () => this.cb.onReturnMenu());
    bind('btn-career-garage', () => this.cb.onOpenGarage());
    bind('btn-career-resume', () => this.cb.onResumeChampionship?.());
    bind('btn-career-abandon', () => this.cb.onAbandonChampionship?.());
    bind('btn-start-cup', () => this.cb.onStartSelectedCup?.());
    bind('btn-start-boss', () => this.cb.onOpenBossIntro?.());

    // Rival Introduction modal buttons
    bind('btn-rival-go', () => this.cb.onConfirmRivalIntro?.());
    bind('btn-rival-cancel', () => this.cb.onCancelRivalIntro?.());

    // Championship Victory screen buttons
    bind('btn-cup-next', () => this.cb.onStartNextUnlockedCup?.());
    bind('btn-cup-retry', () => this.cb.onRetryCurrentCup?.());
    bind('btn-cup-map', () => this.cb.onOpenCareer?.());
    bind('btn-cup-menu', () => this.cb.onReturnMenu());

    // Navigation Back & Quick Start
    bind('btn-garage-back', () => this.cb.onReturnMenu());
    bind('btn-garage-race', () => this.cb.onStartRace(false));
    bind('btn-garage-rot-left', () => this.cb.onRotateGarage?.(-0.65));
    bind('btn-garage-rot-right', () => this.cb.onRotateGarage?.(0.65));

    bind('btn-tracks-back', () => this.cb.onReturnMenu());
    bind('btn-tracks-race', () => this.cb.onStartRace(false));
    bind('btn-settings-back', () => this.cb.onReturnMenu());
    bind('btn-about-back', () => this.cb.onReturnMenu());

    // HUD Powerup click shortcut (desktop mouse optional)
    const pSlot = document.getElementById('hud-powerup-slot');
    if (pSlot) {
      pSlot.addEventListener('click', () => this.cb.onUsePowerup?.());
    }

    // HUD & Pause
    bind('btn-pause', () => this.cb.onPauseToggle());
    bind('btn-resume', () => this.cb.onPauseToggle());
    bind('btn-restart-pause', () => this.cb.onRestartRace());
    bind('btn-menu-pause', () => this.cb.onReturnMenu());

    // Results
    bind('btn-next-career', () => this.cb.onNextCareerEvent?.());
    bind('btn-race-again', () => this.cb.onRestartRace());
    bind('btn-results-menu', () => this.cb.onReturnMenu());

    // Settings Fullscreen toggle (supports Electron Desktop API & standard Web Fullscreen API)
    bind('btn-toggle-fullscreen', () => {
      if (window.FKR_DESKTOP?.toggleFullscreen) {
        window.FKR_DESKTOP.toggleFullscreen();
      } else if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    // Settings Reset Progress with Confirmation Modal
    bind('btn-reset-progress', () => this.setResetConfirmVisible(true));
    bind('btn-reset-cancel', () => {
      this.cb.onCancelSound?.();
      this.setResetConfirmVisible(false);
    });
    bind('btn-reset-confirm', () => {
      this.setResetConfirmVisible(false);
      this.cb.onConfirmResetProgress?.();
    });
  }

  showScreen(name) {
    this.clearConfetti();
    for (const [key, el] of Object.entries(this.screens)) {
      if (!el) continue;
      if (key === 'pause' || key === 'results' || key === 'cupComplete' || key === 'rivalIntro' || key === 'confirmReset') {
        el.classList.add('hidden');
      } else {
        el.classList.toggle('hidden', key !== name);
      }
    }
  }

  setPauseVisible(visible) {
    this.screens.pause?.classList.toggle('hidden', !visible);
  }

  setResetConfirmVisible(visible) {
    this.screens.confirmReset?.classList.toggle('hidden', !visible);
  }

  launchConfetti(count = 44) {
    const layer = document.getElementById('confetti-layer');
    if (!layer) return;
    layer.innerHTML = '';
    layer.classList.remove('hidden');
    const colors = ['#ffe047', '#ff5a36', '#00f5d4', '#38bdf8', '#a855f7', '#4ade80', '#f472b6'];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = `${(Math.random() * 98 + 1).toFixed(1)}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.width = `${Math.round(7 + Math.random() * 6)}px`;
      piece.style.height = `${Math.round(11 + Math.random() * 9)}px`;
      piece.style.setProperty('--dur', `${(2.2 + Math.random() * 1.5).toFixed(2)}s`);
      piece.style.setProperty('--delay', `${(Math.random() * 0.75).toFixed(2)}s`);
      piece.style.setProperty('--drift-x', `${Math.round((Math.random() - 0.5) * 140)}px`);
      piece.style.setProperty('--spin', `${Math.round(360 + Math.random() * 540)}deg`);
      frag.appendChild(piece);
    }
    layer.appendChild(frag);
    clearTimeout(this._confettiTimer);
    this._confettiTimer = setTimeout(() => this.clearConfetti(), 4600);
  }

  clearConfetti() {
    clearTimeout(this._confettiTimer);
    const layer = document.getElementById('confetti-layer');
    if (layer) {
      layer.classList.add('hidden');
      layer.innerHTML = '';
    }
  }

  _renderPodium(containerId, entries, isCup = false) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!Array.isArray(entries) || entries.length < 2) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }

    // Visual order: [2nd, 1st, 3rd] (or [2nd, 1st] in 1v1 Boss Race)
    const order = entries.length >= 3 ? [1, 0, 2] : [1, 0];
    const medals = ['🥇', '🥈', '🥉'];
    el.innerHTML = '';
    for (const idx of order) {
      const item = entries[idx];
      if (!item) continue;
      const rank = idx + 1;
      const subText = isCup
        ? `${item.points} pts`
        : (item.finished ? formatTime(item.finishTime) : item.kartName);
      const slot = document.createElement('div');
      slot.className = `podium-slot podium-pos-${rank}`;
      slot.innerHTML = `
        <div class="podium-medal">${medals[idx] || '🏅'}</div>
        <div class="podium-driver${item.isPlayer ? ' is-player' : ''}">${item.name}${item.isPlayer ? ' ★' : ''}</div>
        <div class="podium-sub">${subText}</div>
        <div class="podium-pillar">${ordinalSuffix(rank)}</div>
      `;
      el.appendChild(slot);
    }
    el.classList.remove('hidden');
  }

  updateCoinsDisplay(coins) {
    for (const id of ['menu-coins', 'career-coins', 'missions-coins', 'garage-coins', 'tracks-coins']) {
      const el = document.getElementById(id);
      if (el) el.textContent = String(coins);
    }
  }

  updateMenuSummary(kart, track, progress, timeOfDay = 'noon') {
    if (this.menuKartLabel) this.menuKartLabel.textContent = `${kart.name} (${kart.category})`;
    if (this.menuTrackLabel) this.menuTrackLabel.textContent = track.name;
    const timeEl = document.getElementById('menu-current-time');
    if (timeEl) {
      const todCfg = FKR.TIME_OF_DAY_PRESETS?.[timeOfDay] || FKR.TIME_OF_DAY_PRESETS?.noon;
      timeEl.textContent = todCfg ? `${todCfg.icon} ${todCfg.name}` : '☀️ Siang Hari';
    }
    if (progress) {
      this.updateCoinsDisplay(progress.coins);
      const lvlEl = document.getElementById('menu-level-pill');
      if (lvlEl) {
        lvlEl.textContent = `⭐ LV.${progress.level || 1} • ${progress.xp || 0} XP`;
      }
      const mBadge = document.getElementById('missions-badge');
      if (mBadge && countUnclaimedRewards) {
        const ready = countUnclaimedRewards(progress);
        mBadge.textContent = String(ready);
        mBadge.classList.toggle('hidden', ready <= 0);
      }
      const badge = document.getElementById('menu-career-badge');
      if (badge && getCareerSummary) {
        const sum = getCareerSummary(progress);
        const activeRun = progress.championship?.activeRun;
        if (activeRun) {
          const runCup = getCupById(activeRun.cupId);
          badge.textContent = `▶ Lanjutkan ${runCup ? runCup.cupName : 'Kejuaraan'} (${activeRun.currentRaceIndex + 1}/${runCup ? runCup.races.length : 3})`;
        } else if (sum.isWorldChampion) {
          badge.textContent = `👑 WORLD CHAMPION • ${sum.clearedCups}/${sum.totalCups} Cup`;
        } else {
          const curCup = CHAMPIONSHIP_CUPS[sum.unlockedCupIndex] || CHAMPIONSHIP_CUPS[0];
          badge.textContent = `${curCup.cupName} • ${sum.clearedCups}/${sum.totalCups} Cup`;
        }
      }
    }
  }

  renderCareerMap(progress, selectedCupIndex) {
    const rail = document.getElementById('career-region-rail');
    const eventList = document.getElementById('career-event-list');
    const xpPill = document.getElementById('career-xp-pill');
    const rivalsCountEl = document.getElementById('career-rivals-count');
    const resumeBanner = document.getElementById('career-resume-banner');
    const startCupBtn = document.getElementById('btn-start-cup');
    const startBossBtn = document.getElementById('btn-start-boss');
    if (!rail || !eventList || !CHAMPIONSHIP_CUPS) return;

    this.updateCoinsDisplay(progress.coins);
    if (xpPill) {
      const lvl = progress.level || 1;
      const nextXp = getXpForNextLevel(lvl);
      xpPill.textContent = `⭐ LV.${lvl} • ${progress.xp || 0}/${nextXp} XP`;
    }
    if (rivalsCountEl && getRivalDefeatSummary) {
      const rs = getRivalDefeatSummary(progress);
      rivalsCountEl.textContent = `${rs.defeatedCount}/${rs.totalRivals}`;
    }

    const activeRun = progress.championship?.activeRun;
    if (resumeBanner) {
      const runCup = activeRun ? getCupById(activeRun.cupId) : null;
      if (activeRun && runCup && activeRun.currentRaceIndex < runCup.races.length) {
        resumeBanner.classList.remove('hidden');
        const pIdx = activeRun.standings.findIndex((s) => s.isPlayer);
        const pEntry = activeRun.standings[pIdx];
        document.getElementById('career-resume-title').textContent =
          `${runCup.fullTitle} (Balapan ${activeRun.currentRaceIndex + 1} / ${runCup.races.length})`;
        document.getElementById('career-resume-meta').textContent =
          `Peringkat Klasemen: ${ordinalSuffix((pIdx >= 0 ? pIdx : 3) + 1)} • ${pEntry?.points ?? 0} Poin`;
      } else {
        resumeBanner.classList.add('hidden');
      }
    }

    const activeIdx = Math.max(0, Math.min(CHAMPIONSHIP_CUPS.length - 1, selectedCupIndex));
    rail.innerHTML = '';

    CHAMPIONSHIP_CUPS.forEach((cup, idx) => {
      const unlocked = isCupUnlocked(idx, progress);
      const rec = progress.championship?.completedCups?.[cup.id];
      const isRunning = activeRun && activeRun.cupId === cup.id;

      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'region-node' + (idx === activeIdx ? ' active' : '') + (!unlocked ? ' locked' : '');

      let statusText = '🔒 Terkunci';
      if (unlocked) {
        if (isRunning) statusText = `▶ Race ${activeRun.currentRaceIndex + 1}/${cup.races.length}`;
        else if (rec?.cleared) statusText = `${rec.trophy} Best ${ordinalSuffix(rec.bestRank)}`;
        else statusText = '▶ Terbuka';
      }

      node.innerHTML = `
        <span class="region-node-icon">${cup.biomeIcon}</span>
        <span class="region-node-num">WILAYAH ${idx + 1}</span>
        <strong>${cup.cupName}</strong>
        <span class="region-node-stars">${statusText}</span>
      `;
      node.addEventListener('click', () => {
        if (!unlocked) return;
        this.cb.onClickSound?.();
        this.cb.onSelectCareerRegion?.(idx);
      });
      rail.appendChild(node);
    });

    const activeCup = CHAMPIONSHIP_CUPS[activeIdx];
    const cupUnlocked = isCupUnlocked(activeIdx, progress);
    const isThisCupRunning = Boolean(activeRun && activeRun.cupId === activeCup.id && activeRun.currentRaceIndex < activeCup.races.length);
    const cupRival = getRivalForCup ? getRivalForCup(activeCup.id) : null;
    const rivalRec = cupRival ? progress.defeatedRivals?.[cupRival.id] : null;

    document.getElementById('career-region-diff').textContent = activeCup.difficultyLabel;
    document.getElementById('career-region-title').textContent = activeCup.fullTitle;
    document.getElementById('career-region-summary').textContent = activeCup.summary;
    document.getElementById('career-cup-requirement').textContent = `Syarat lulus: ${activeCup.requirementText}`;
    document.getElementById('career-region-boss').textContent = cupRival
      ? `${cupRival.icon} ${cupRival.name} ${rivalRec?.defeated ? '(✓ Kalah)' : ''}`
      : `👑 ${activeCup.bossName}`;
    document.getElementById('career-cup-reward-preview').textContent =
      `🪙 +${activeCup.rewards.first.coins} Koin • ⭐ +${activeCup.rewards.first.xp} XP`;

    if (startBossBtn && cupRival) {
      if (!cupUnlocked) {
        startBossBtn.textContent = `🔒 BOSS: ${cupRival.name.toUpperCase()}`;
        startBossBtn.disabled = true;
      } else {
        startBossBtn.textContent = rivalRec?.defeated
          ? `⚔️ REMATCH BOSS: ${cupRival.name.toUpperCase()}`
          : `⚔️ BOSS RACE VS ${cupRival.name.toUpperCase()}`;
        startBossBtn.disabled = false;
      }
    }

    eventList.innerHTML = '';
    activeCup.races.forEach((r, rIdx) => {
      const trackCfg = getTrackById(r.trackId);
      const modeLabel = r.mode === 'boss' ? 'Boss Finale' : (r.mode === 'battle' ? 'Combat Battle' : 'Hybrid Race');
      const doneRec = isThisCupRunning ? activeRun.raceHistory?.[rIdx] : null;
      const isNext = isThisCupRunning && activeRun.currentRaceIndex === rIdx;

      const card = document.createElement('div');
      card.className = 'career-event-card' + (r.mode === 'boss' ? ' boss-card' : '');
      const statusBadge = doneRec
        ? `✓ ${ordinalSuffix(doneRec.playerRank)} (+${doneRec.pointsEarned} pts)`
        : (isNext ? '▶ BERIKUTNYA' : `${r.laps} Lap`);

      card.innerHTML = `
        <div class="event-top-row">
          <span class="event-mode-pill ${r.mode}">${modeLabel}</span>
          <span class="event-stars">${statusBadge}</span>
        </div>
        <h4>${r.name}</h4>
        <p class="event-objective">Lintasan: <strong>${trackCfg.name}</strong> (${trackCfg.subtitle})</p>
      `;
      eventList.appendChild(card);
    });

    if (startCupBtn) {
      if (!cupUnlocked) {
        startCupBtn.textContent = '🔒 SELESAIKAN KEJUARAAN SEBELUMNYA';
        startCupBtn.disabled = true;
      } else if (isThisCupRunning) {
        startCupBtn.textContent = `▶ LANJUTKAN ${activeCup.cupName.toUpperCase()} (RACE ${activeRun.currentRaceIndex + 1}/${activeCup.races.length})`;
        startCupBtn.disabled = false;
      } else {
        startCupBtn.textContent = `🏁 MULAI ${activeCup.cupName.toUpperCase()} (${activeCup.races.length} BALAPAN)`;
        startCupBtn.disabled = false;
      }
    }
  }

  renderGarage(settings, progress, previewKartId) {
    const listEl = document.getElementById('garage-kart-list');
    const paintEl = document.getElementById('garage-paint-list');
    const actionBtn = document.getElementById('btn-garage-action');
    const feedbackEl = document.getElementById('garage-feedback');
    if (!listEl || !paintEl) return;

    this.updateCoinsDisplay(progress.coins);
    const activePreviewId = previewKartId || settings.selectedKartId;
    const previewKart = KARTS.find((k) => k.id === activePreviewId) || KARTS[0];
    const isUnlocked = progress.unlockedKarts.includes(previewKart.id);
    const isEquipped = settings.selectedKartId === previewKart.id;

    listEl.innerHTML = '';
    for (const kart of KARTS) {
      const unlocked = progress.unlockedKarts.includes(kart.id);
      const equipped = settings.selectedKartId === kart.id;
      const previewed = kart.id === activePreviewId;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'kart-card' + (previewed ? ' selected' : '') + (!unlocked ? ' locked' : '');
      const colorHex = '#' + kart.primaryColor.toString(16).padStart(6, '0');
      const statusBadge = equipped
        ? '<span class="card-tag tag-equipped">AKTIF</span>'
        : (unlocked
          ? '<span class="card-tag tag-open">✓</span>'
          : `<span class="card-tag tag-lock">🔒 ${kart.price}</span>`);

      card.innerHTML = `
        <span class="kart-dot" style="background:${colorHex}"></span>
        <div class="kart-card-info">
          <strong>${kart.name}</strong>
          <small>${kart.category}</small>
        </div>
        ${statusBadge}
      `;
      card.addEventListener('click', () => {
        this.cb.onClickSound?.();
        if (feedbackEl) feedbackEl.textContent = '';
        this.cb.onPreviewKart(kart.id);
      });
      listEl.appendChild(card);
    }

    // Paint swatches
    paintEl.innerHTML = '';
    PAINT_SWATCHES.forEach((swatch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'paint-swatch' + (idx === settings.selectedPaintIndex ? ' selected' : '');
      btn.title = swatch.name;
      btn.style.background = swatch.hex === null
        ? 'linear-gradient(135deg, #ff5a36 0%, #ffbe0b 50%, #00b8d9 100%)'
        : '#' + swatch.hex.toString(16).padStart(6, '0');
      btn.addEventListener('click', () => {
        this.cb.onClickSound?.();
        this.cb.onSelectPaint(idx);
      });
      paintEl.appendChild(btn);
    });

    // Kart details & 5 real stat bars (reflecting Garage Upgrades + Before -> After preview!)
    const upgrades = getKartUpgrades(progress, previewKart.id);
    const effectiveStats = getUpgradedKartStats(previewKart, upgrades);

    document.getElementById('garage-kart-name').textContent = previewKart.name;
    document.getElementById('garage-kart-category').textContent = previewKart.category;
    document.getElementById('garage-kart-driver').textContent = `Pembalap: ${previewKart.driver}`;
    document.getElementById('garage-kart-tagline').textContent = previewKart.tagline;

    const renderStatBars = (previewUpgradeKey = null) => {
      const nextUp = previewUpgradeKey
        ? { ...upgrades, [previewUpgradeKey]: Math.min(3, (upgrades[previewUpgradeKey] || 0) + 1) }
        : upgrades;
      const afterStats = getUpgradedKartStats(previewKart, nextUp);

      const pairs = [
        ['speed', 'stat-speed', 'stat-val-speed'],
        ['accel', 'stat-accel', 'stat-val-accel'],
        ['handling', 'stat-handling', 'stat-val-handling'],
        ['drift', 'stat-drift', 'stat-val-drift'],
        ['durability', 'stat-durability', 'stat-val-durability']
      ];
      for (const [field, barId, valId] of pairs) {
        const cur = effectiveStats[field];
        const nxt = afterStats[field];
        const barEl = document.getElementById(barId);
        const valEl = document.getElementById(valId);
        if (barEl) barEl.style.width = `${nxt}%`;
        if (valEl) {
          valEl.innerHTML = nxt > cur
            ? `${cur} <span class="gain">→${nxt}</span>`
            : `${cur}`;
        }
      }
    };
    renderStatBars(null);

    // Clear Unlock Requirement banner for locked vehicles
    const reqEl = document.getElementById('garage-unlock-req');
    const reqStatus = checkKartUnlockRequirement ? checkKartUnlockRequirement(previewKart, progress) : { eligible: true, text: '' };
    if (reqEl) {
      if (!isUnlocked && reqStatus.text) {
        reqEl.textContent = `${reqStatus.eligible ? '✓' : '🔒'} ${reqStatus.text}`;
        reqEl.classList.remove('hidden');
      } else {
        reqEl.classList.add('hidden');
      }
    }

    // Render 5 Kart Upgrades (Mesin, Turbo, Ban, Handling, Durability — Lv.1 -> Lv.4)
    const upgradeEl = document.getElementById('garage-upgrade-list');
    if (upgradeEl && KART_UPGRADE_TYPES) {
      upgradeEl.innerHTML = '';
      for (const ut of KART_UPGRADE_TYPES) {
        const lvl = upgrades[ut.key] || 0; // 0=Lv.1, 1=Lv.2, 2=Lv.3, 3=Lv.4 (MAX)
        const isMax = lvl >= KART_UPGRADE_COSTS.length;
        const cost = isMax ? 0 : KART_UPGRADE_COSTS[lvl];
        const canBuy = isUnlocked && !isMax && progress.coins >= cost;
        const curStat = effectiveStats[ut.statField];
        const nextStat = Math.min(100, curStat + ut.statGain);

        const row = document.createElement('div');
        row.className = 'upgrade-row';
        row.innerHTML = `
          <div class="upgrade-head">
            <span>${ut.icon} ${ut.label} <small>Lv.${lvl + 1}</small></span>
            <div class="upgrade-pips">
              <span class="up-pip filled"></span>
              <span class="up-pip ${lvl >= 1 ? 'filled' : ''}"></span>
              <span class="up-pip ${lvl >= 2 ? 'filled' : ''}"></span>
              <span class="up-pip ${lvl >= 3 ? 'filled' : ''}"></span>
            </div>
          </div>
          <button type="button" class="upgrade-btn" ${(!isUnlocked || isMax) ? 'disabled' : ''}>
            ${!isUnlocked ? 'Buka Kart' : (isMax ? '✓ MAX LV.4' : `${curStat}→${nextStat} (${cost} 🪙)`)}
          </button>
        `;
        const uBtn = row.querySelector('.upgrade-btn');
        if (uBtn && isUnlocked && !isMax) {
          if (!canBuy) uBtn.style.opacity = '0.72';
          uBtn.addEventListener('mouseenter', () => renderStatBars(ut.key));
          uBtn.addEventListener('mouseleave', () => renderStatBars(null));
          uBtn.addEventListener('focus', () => renderStatBars(ut.key));
          uBtn.addEventListener('blur', () => renderStatBars(null));
          uBtn.addEventListener('click', () => {
            const ok = this.cb.onUpgradeKart?.(previewKart.id, ut.key);
            if (!ok && feedbackEl) {
              feedbackEl.textContent = `Koin belum cukup untuk upgrade ${ut.label} (butuh ${cost} 🪙).`;
            } else if (feedbackEl) {
              feedbackEl.textContent = `⚡ ${ut.label} ${previewKart.name} naik ke Lv.${lvl + 2}!`;
            }
          });
        }
        upgradeEl.appendChild(row);
      }
    }

    // Render 5 Body Skins (Classic, Tropical, Grand Prix, Blaze Flame, Neon Carbon)
    const skinEl = document.getElementById('garage-skin-list');
    if (skinEl && KART_SKINS) {
      skinEl.innerHTML = '';
      const unlockedSkins = progress.unlockedSkins || ['classic'];
      for (const sk of KART_SKINS) {
        const owned = unlockedSkins.includes(sk.id);
        const equipped = (settings.selectedSkinId || 'classic') === sk.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'skin-btn' + (equipped ? ' selected' : '');
        btn.innerHTML = `<span>${sk.badge} ${sk.name}</span><span>${equipped ? '✓' : (owned ? 'Pakai' : `🔒 ${sk.price}`)}</span>`;
        btn.addEventListener('click', () => {
          this.cb.onClickSound?.();
          if (owned) {
            this.cb.onSelectSkin?.(sk.id);
          } else {
            const ok = this.cb.onBuySkin?.(sk.id);
            if (!ok && feedbackEl) {
              feedbackEl.textContent = `Koin belum cukup untuk skin ${sk.name} (butuh ${sk.price} 🪙).`;
            } else if (feedbackEl) {
              feedbackEl.textContent = `🎨 Skin ${sk.name} berhasil dibeli & dipasang!`;
            }
          }
        });
        skinEl.appendChild(btn);
      }
    }

    // Select / Buy button with clear unlock eligibility check
    if (actionBtn) {
      if (isEquipped) {
        actionBtn.textContent = '✓ SEDANG DIGUNAKAN';
        actionBtn.className = 'arcade-btn btn-small btn-slate garage-action-btn';
        actionBtn.disabled = true;
      } else if (isUnlocked) {
        actionBtn.textContent = '✓ PILIH KART INI';
        actionBtn.className = 'arcade-btn btn-small btn-cyan garage-action-btn';
        actionBtn.disabled = false;
        actionBtn.onclick = () => {
          this.cb.onClickSound?.();
          this.cb.onSelectKart(previewKart.id);
        };
      } else if (!reqStatus.eligible) {
        actionBtn.textContent = `🔒 TERKUNCI (${previewKart.price} KOIN)`;
        actionBtn.className = 'arcade-btn btn-small btn-slate garage-action-btn';
        actionBtn.disabled = true;
      } else {
        const canAfford = progress.coins >= previewKart.price;
        actionBtn.textContent = `🔓 BELI KART (${previewKart.price} KOIN)`;
        actionBtn.className = `arcade-btn btn-small ${canAfford ? 'btn-amber' : 'btn-slate'} garage-action-btn`;
        actionBtn.disabled = false;
        actionBtn.onclick = () => {
          const ok = this.cb.onBuyKart(previewKart.id);
          if (!ok && feedbackEl) {
            feedbackEl.textContent = `Koin belum cukup! Butuh ${Math.max(0, previewKart.price - progress.coins)} koin lagi.`;
          } else if (feedbackEl) {
            feedbackEl.textContent = `🎉 ${previewKart.name} berhasil dibuka & dipilih!`;
          }
        };
      }
    }

    // Sync Garage Quick Time-of-Day Lighting Preview Pills (Morning, Noon, Sunset, Night)
    const activeTod = settings.selectedTimeOfDay || 'noon';
    document.querySelectorAll('#garage-tod-pills .garage-tod-pill').forEach((btn) => {
      const todId = btn.dataset.tod;
      btn.classList.toggle('active', todId === activeTod);
      btn.onclick = () => {
        this.cb.onClickSound?.();
        this.cb.onSelectTimeOfDay?.(todId);
      };
    });
  }

  renderMissions(progress) {
    if (!ensureProgressionState) return;
    ensureProgressionState(progress);
    this.updateCoinsDisplay(progress.coins);

    const lvl = progress.level || 1;
    const xp = progress.xp || 0;
    const nextXp = getXpForNextLevel(lvl);
    const rankTitles = ['Rookie Racer', 'Beach Sprinter', 'Jungle Drifter', 'Canyon Ace', 'Alpine Master', 'Frontier Legend'];
    const title = rankTitles[Math.min(rankTitles.length - 1, lvl - 1)];

    document.getElementById('profile-level-title').textContent = `LEVEL ${lvl} — ${title.toUpperCase()}`;
    document.getElementById('profile-xp-text').textContent = `${xp} / ${nextXp} XP`;
    document.getElementById('profile-xp-bar').style.width = `${Math.min(100, Math.round((xp / nextXp) * 100))}%`;

    const rivalsDefeated = Object.values(progress.defeatedRivals || {}).filter((r) => r?.defeated).length;
    document.getElementById('pstat-races').textContent = String(progress.totalRaces || 0);
    document.getElementById('pstat-wins').textContent = String(progress.totalWins || 0);
    document.getElementById('pstat-powerups').textContent = String(progress.stats?.totalPowerupsUsed || 0);
    document.getElementById('pstat-coins').textContent = String(progress.stats?.totalCoinsCollected || 0);
    document.getElementById('pstat-rivals').textContent = `${rivalsDefeated} / 5`;
    document.getElementById('pstat-timetrials').textContent = String(progress.stats?.totalTimeTrials || 0);

    // Daily Missions
    document.getElementById('daily-date-label').textContent = `Reset: ${progress.daily.date}`;
    const dailyList = document.getElementById('daily-mission-list');
    dailyList.innerHTML = '';

    for (const m of DAILY_MISSION_TEMPLATES) {
      const cur = Math.min(m.target, progress.daily.counters[m.metric] || 0);
      const claimed = progress.daily.claimedIds.includes(m.id);
      const ready = !claimed && cur >= m.target;
      const pct = Math.min(100, Math.round((cur / m.target) * 100));

      const item = document.createElement('div');
      item.className = 'mission-item' + (ready ? ' ready' : '') + (claimed ? ' claimed' : '');
      item.innerHTML = `
        <div class="mission-main">
          <div class="mission-title">${m.icon} ${m.title}</div>
          <div class="mission-bar-wrap">
            <div class="stat-track"><div class="stat-fill fill-lime" style="width:${pct}%"></div></div>
            <small>${cur}/${m.target}</small>
          </div>
        </div>
        <div class="mission-reward-col">
          <span class="mission-reward-tag">+${m.rewardCoins} 🪙 • +${m.rewardXp} XP</span>
          <button type="button" class="arcade-btn btn-small ${ready ? 'btn-lime' : 'btn-slate'}" ${ready ? '' : 'disabled'}>
            ${claimed ? '✓ DIKLAIM' : (ready ? '🎁 KLAIM' : 'PROGRES')}
          </button>
        </div>
      `;
      const btn = item.querySelector('button');
      if (ready && btn) {
        btn.addEventListener('click', () => {
          this.cb.onClaimDaily?.(m.id);
        });
      }
      dailyList.appendChild(item);
    }

    // Achievements
    const achList = document.getElementById('achievement-list');
    achList.innerHTML = '';
    const claimedCount = (progress.claimedAchievements || []).length;
    document.getElementById('ach-count-label').textContent = `${claimedCount} / ${ACHIEVEMENTS.length}`;

    for (const a of ACHIEVEMENTS) {
      const cur = a.getProgress(progress);
      const claimed = progress.claimedAchievements.includes(a.id);
      const ready = !claimed && cur >= a.target;
      const pct = Math.min(100, Math.round((cur / a.target) * 100));

      const item = document.createElement('div');
      item.className = 'mission-item' + (ready ? ' ready' : '') + (claimed ? ' claimed' : '');
      item.innerHTML = `
        <div class="mission-main">
          <div class="mission-title">${a.icon} ${a.title}</div>
          <div class="mission-desc">${a.desc}</div>
          <div class="mission-bar-wrap">
            <div class="stat-track"><div class="stat-fill fill-amber" style="width:${pct}%"></div></div>
            <small>${cur}/${a.target}</small>
          </div>
        </div>
        <div class="mission-reward-col">
          <span class="mission-reward-tag">+${a.rewardCoins} 🪙 • +${a.rewardXp} XP</span>
          <button type="button" class="arcade-btn btn-small ${ready ? 'btn-amber' : 'btn-slate'}" ${ready ? '' : 'disabled'}>
            ${claimed ? '✓ SELESAI' : (ready ? '🏅 KLAIM' : 'TERKUNCI')}
          </button>
        </div>
      `;
      const btn = item.querySelector('button');
      if (ready && btn) {
        btn.addEventListener('click', () => {
          this.cb.onClaimAchievement?.(a.id);
        });
      }
      achList.appendChild(item);
    }
  }

  renderTrackSelection(settings, progress) {
    const grid = document.getElementById('track-card-grid');
    if (!grid) return;
    this.updateCoinsDisplay(progress.coins);

    // 1. Render SELECT TIME OF DAY 4-Card Strip (Morning, Noon, Sunset, Night)
    const activeTod = settings.selectedTimeOfDay || 'noon';
    const todGrid = document.getElementById('tod-card-grid');
    const todBadge = document.getElementById('tod-active-badge');
    const todPresets = FKR.TIME_OF_DAY_PRESETS || {};
    const todOrder = FKR.TIME_OF_DAY_IDS || ['morning', 'noon', 'sunset', 'night'];
    if (todBadge && todPresets[activeTod]) {
      todBadge.textContent = `${todPresets[activeTod].icon} ${todPresets[activeTod].name}`;
    }
    if (todGrid) {
      todGrid.innerHTML = '';
      for (const todId of todOrder) {
        const tp = todPresets[todId];
        if (!tp) continue;
        const isSelected = todId === activeTod;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `tod-card tod-${todId}` + (isSelected ? ' selected' : '');
        card.setAttribute('data-tod-card', todId);

        const swatchesHtml = (tp.swatches || [])
          .map((col) => `<span class="tod-swatch" style="background:${col}"></span>`)
          .join('');

        // Miniature 2D sky/celestial/landscape preview art unique to each time of day!
        const artExtras = todId === 'night'
          ? '<span class="tod-stars"></span><span class="tod-moon"></span><span class="tod-lamps"></span>'
          : (todId === 'sunset'
            ? '<span class="tod-sun tod-sun-low"></span><span class="tod-cloud tod-c1"></span>'
            : (todId === 'morning'
              ? '<span class="tod-sun tod-sun-rise"></span><span class="tod-mist"></span>'
              : '<span class="tod-sun tod-sun-high"></span><span class="tod-cloud tod-c1"></span><span class="tod-cloud tod-c2"></span>'));

        card.innerHTML = `
          <div class="tod-preview-art" style="background:${tp.previewGradient}">
            ${artExtras}
            <span class="tod-hill"></span>
            ${isSelected ? '<span class="tod-check">✓ AKTIF</span>' : ''}
          </div>
          <div class="tod-card-body">
            <div class="tod-title-row">
              <strong>${tp.icon} ${tp.name}</strong>
              <span class="tod-swatches">${swatchesHtml}</span>
            </div>
            <p>${tp.description}</p>
          </div>
        `;
        card.addEventListener('click', () => {
          this.cb.onClickSound?.();
          this.cb.onSelectTimeOfDay?.(todId);
        });
        todGrid.appendChild(card);
      }
    }

    // 2. Render Track Cards with sky banner dynamically matching selected Time of Day + Biome!
    grid.innerHTML = '';

    const themeIcons = {
      beach: '🌴 Pantai',
      jungle: '🌿 Hutan',
      desert: '🏜️ Gurun',
      snow: '❄️ Salju',
      volcano: '🌋 Vulkanik',
      skyfall: '🎢 Sky Coaster'
    };

    for (const track of TRACKS) {
      const unlocked = progress.unlockedTracks.includes(track.id);
      const selected = track.id === settings.selectedTrackId;
      const canAfford = progress.coins >= track.price;

      const card = document.createElement('div');
      card.className = 'track-card' + (selected ? ' selected' : '') + (!unlocked ? ' locked' : '');

      const resolvedTod = typeof FKR.resolveTimeOfDayProfile === 'function'
        ? FKR.resolveTimeOfDayProfile(activeTod, track)
        : null;
      const skyTop = '#' + ((resolvedTod ? resolvedTod.skyTop : track.skyTopColor) >>> 0).toString(16).padStart(6, '0');
      const skyBot = '#' + ((resolvedTod ? resolvedTod.skyHorizon : track.skyBottomColor) >>> 0).toString(16).padStart(6, '0');

      const btnLabel = selected
        ? '✓ TERPILIH'
        : (unlocked ? 'SELECT TRACK' : `🔓 BUKA (${track.price} KOIN)`);
      const btnClass = selected
        ? 'btn-cyan'
        : (unlocked ? 'btn-primary' : (canAfford ? 'btn-amber' : 'btn-slate'));

      const bestTimeStr = progress.bestTimes?.[track.id]
        ? `🏆 Rekor: ${formatTime(progress.bestTimes[track.id])}`
        : `⚡ ${track.boostPadFractions.length} Boost`;

      card.innerHTML = `
        <div class="track-banner" style="background: linear-gradient(135deg, ${skyTop}, ${skyBot})">
          <canvas class="track-preview-canvas" width="220" height="115"></canvas>
          <span class="track-theme-badge">${themeIcons[track.theme] || '🏁 Sirkuit'}</span>
          <span class="track-diff-badge">${track.difficulty}</span>
          ${!unlocked ? `<div class="track-lock-overlay">🔒 ${track.price} KOIN</div>` : ''}
        </div>
        <div class="track-card-body">
          <h3>${track.name}</h3>
          <div class="track-subtitle">${track.subtitle}</div>
          <p>${track.description}</p>
          <div class="track-meta">
            <span>🏁 ${settings.laps} Lap</span>
            <span>${bestTimeStr}</span>
          </div>
          <button type="button" class="arcade-btn btn-small ${btnClass} track-select-btn">${btnLabel}</button>
        </div>
      `;

      this._drawStaticTrackPreview(card.querySelector('.track-preview-canvas'), track.controlPoints);

      const btn = card.querySelector('.track-select-btn');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cb.onClickSound?.();
        if (unlocked) {
          this.cb.onSelectTrack(track.id);
        } else {
          const ok = this.cb.onBuyTrack(track.id);
          if (!ok) {
            btn.textContent = `Koin kurang (${track.price - progress.coins})`;
            setTimeout(() => this.renderTrackSelection(settings, progress), 1400);
          }
        }
      });

      card.addEventListener('click', () => {
        if (unlocked) {
          this.cb.onClickSound?.();
          this.cb.onSelectTrack(track.id);
        }
      });

      grid.appendChild(card);
    }
  }

  _drawStaticTrackPreview(canvas, controlPoints) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, , z] of controlPoints) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    const pad = 18;
    const scale = Math.min((w - pad * 2) / Math.max(1, maxX - minX), (h - pad * 2) / Math.max(1, maxZ - minZ));
    const offX = (w - (maxX - minX) * scale) * 0.5;
    const offY = (h - (maxZ - minZ) * scale) * 0.5;
    const mapPt = ([x, , z]) => [offX + (x - minX) * scale, offY + (z - minZ) * scale];

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    controlPoints.forEach((pt, idx) => {
      const [px, py] = mapPt(pt);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    const [sx, sy] = mapPt(controlPoints[0]);
    ctx.fillStyle = '#ff5a36';
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  renderSettings(settings) {
    const syncGroup = (groupAttr, currentVal, onChange) => {
      document.querySelectorAll(`[data-setting="${groupAttr}"]`).forEach((btn) => {
        const val = btn.dataset.value;
        btn.classList.toggle('active', String(currentVal) === String(val));
        btn.onclick = () => {
          this.cb.onClickSound?.();
          onChange(val);
        };
      });
    };

    syncGroup('quality', settings.quality, (v) => this.cb.onUpdateSetting('quality', v));
    syncGroup('renderScale', settings.renderScale || 'auto', (v) => this.cb.onUpdateSetting('renderScale', v));
    syncGroup('laps', settings.laps, (v) => this.cb.onUpdateSetting('laps', Number(v)));
    syncGroup('difficulty', settings.difficulty, (v) => this.cb.onUpdateSetting('difficulty', v));
    syncGroup('touchControls', settings.touchControls, (v) => this.cb.onUpdateSetting('touchControls', v));

    const motionBlurToggle = document.getElementById('setting-motionblur-toggle');
    if (motionBlurToggle) {
      motionBlurToggle.checked = settings.motionBlur !== false;
      motionBlurToggle.onchange = () => {
        this.cb.onUpdateSetting('motionBlur', motionBlurToggle.checked);
        this.cb.onClickSound?.();
      };
    }

    const soundToggle = document.getElementById('setting-sound-toggle');
    if (soundToggle) {
      soundToggle.checked = Boolean(settings.soundEnabled);
      soundToggle.onchange = () => {
        this.cb.onUpdateSetting('soundEnabled', soundToggle.checked);
        this.cb.onClickSound?.();
      };
    }

    const musicToggle = document.getElementById('setting-music-toggle');
    if (musicToggle) {
      musicToggle.checked = settings.musicEnabled !== false;
      musicToggle.onchange = () => {
        this.cb.onUpdateSetting('musicEnabled', musicToggle.checked);
        this.cb.onClickSound?.();
      };
    }

    const volSlider = document.getElementById('setting-volume-slider');
    const volText = document.getElementById('setting-volume-value');
    if (volSlider) {
      volSlider.value = Math.round(settings.volume * 100);
      if (volText) volText.textContent = `${volSlider.value}%`;
      volSlider.oninput = () => {
        if (volText) volText.textContent = `${volSlider.value}%`;
        this.cb.onUpdateSetting('volume', Number(volSlider.value) / 100);
      };
    }
  }

  updateTouchControlsVisibility(mode, isTouchDevice) {
    if (!this.hud.touchLayer) return;
    const show = mode === 'always' || (mode === 'auto' && isTouchDevice);
    this.hud.touchLayer.classList.toggle('hidden', !show);
  }

  setRaceModeBadge(badgeText) {
    if (!this.hud.modeBadge) return;
    if (!badgeText) {
      this.hud.modeBadge.classList.add('hidden');
      return;
    }
    this.hud.modeBadge.textContent = badgeText;
    this.hud.modeBadge.classList.remove('hidden');
  }

  prepareMinimap(track) {
    if (!track || !this.hud.minimap) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of track.samples) {
      if (s.pos.x < minX) minX = s.pos.x;
      if (s.pos.x > maxX) maxX = s.pos.x;
      if (s.pos.z < minZ) minZ = s.pos.z;
      if (s.pos.z > maxZ) maxZ = s.pos.z;
    }

    const w = this.hud.minimap.width;
    const h = this.hud.minimap.height;
    const pad = 16;
    const scale = Math.min((w - pad * 2) / Math.max(1, maxX - minX), (h - pad * 2) / Math.max(1, maxZ - minZ));
    const offX = (w - (maxX - minX) * scale) * 0.5;
    const offY = (h - (maxZ - minZ) * scale) * 0.5;

    this.minimapBounds = { minX, minZ, scale, offX, offY };
    this.minimapPoints = track.samples
      .filter((_, i) => i % 3 === 0)
      .map((s) => [offX + (s.pos.x - minX) * scale, offY + (s.pos.z - minZ) * scale]);
    this.minimapShortcutPoints = (track.shortcutSamples || [])
      .map((s) => [offX + (s.pos.x - minX) * scale, offY + (s.pos.z - minZ) * scale]);
    this.minimapAltPoints = (track.altRouteSamples || [])
      .map((s) => [offX + (s.pos.x - minX) * scale, offY + (s.pos.z - minZ) * scale]);
  }

  showRivalIntro(rival, contextLabel, progress, isBossDuel = true) {
    const overlay = this.screens.rivalIntro;
    if (!overlay || !rival) return;

    const kartCfg = getKartById ? getKartById(rival.kartId) : null;
    const trackCfg = getTrackById ? getTrackById(rival.trackId) : null;
    const rec = progress?.defeatedRivals?.[rival.id];
    const defeated = Boolean(rec?.defeated);
    const rCoins = defeated ? rival.rewards.repeatWinCoins : rival.rewards.firstWinCoins;
    const rXp = defeated ? rival.rewards.repeatWinXp : rival.rewards.firstWinXp;

    document.getElementById('rival-intro-badge').textContent = contextLabel || '⚔️ BOSS RACE CHALLENGE (1v1)';
    document.getElementById('rival-intro-icon').textContent = rival.icon;
    const nameEl = document.getElementById('rival-intro-name');
    nameEl.textContent = rival.name.toUpperCase();
    nameEl.style.color = rival.color || '#fde047';

    document.getElementById('rival-intro-title').textContent =
      `${rival.title} • ${kartCfg ? kartCfg.name : rival.kartId}${trackCfg ? ` • ${trackCfg.name}` : ''}`;
    document.getElementById('rival-intro-quote').textContent = rival.quote;
    document.getElementById('rival-intro-specialty').textContent = rival.specialty;

    const setBar = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.style.width = `${val}%`;
    };
    setBar('rival-stat-speed', rival.stats.speed);
    setBar('rival-stat-accel', rival.stats.accel);
    setBar('rival-stat-handling', rival.stats.handling);
    setBar('rival-stat-drift', rival.stats.drift);
    setBar('rival-stat-durability', rival.stats.durability);

    document.getElementById('rival-intro-reward').innerHTML = `<strong>+${rCoins} 🪙 • +${rXp} XP</strong>`;
    document.getElementById('rival-intro-status').textContent = defeated
      ? `✓ DIKALAHKAN (${rec.wins}x)`
      : '⚔️ BELUM KALAH';
    document.getElementById('btn-rival-go').textContent = isBossDuel
      ? `🏁 MULAI BOSS RACE VS ${rival.name.toUpperCase()}!`
      : `🏁 MULAI BALAPAN!`;

    overlay.classList.remove('hidden');
  }

  hideRivalIntro() {
    this.screens.rivalIntro?.classList.add('hidden');
  }

  updateHUD(player, allVehicles, totalLaps, raceTime, activeTrackEvent = null) {
    const posTotalEl = document.getElementById('hud-pos-total');
    if (posTotalEl) {
      const expected = `/ ${allVehicles.length}`;
      if (posTotalEl.textContent !== expected) posTotalEl.textContent = expected;
    }
    const kmh = player.getSpeedKmh();
    if (kmh !== this._lastSpeed) {
      this._lastSpeed = kmh;
      this.hud.speedValue.textContent = String(kmh);
      const pct = Math.min(100, Math.round((kmh / 195) * 100));
      this.hud.speedBar.style.width = `${pct}%`;
    }

    if (this.hud.boostBadge) {
      if (player.boostTimer > 0) {
        this.hud.boostBadge.textContent = 'TURBO BOOST!';
        this.hud.boostBadge.className = 'hud-boost-badge boost';
      } else if (player.isDrifting) {
        this.hud.boostBadge.textContent = player.driftCharge >= 0.62 ? 'DRIFT READY!' : 'DRIFTING...';
        this.hud.boostBadge.className = 'hud-boost-badge drift';
      } else if (player.foamSlowTimer > 0) {
        this.hud.boostBadge.textContent = 'TERKENA BUSA!';
        this.hud.boostBadge.className = 'hud-boost-badge foam';
      } else if (player.spinTimer > 0) {
        this.hud.boostBadge.textContent = 'TERPELESET PISANG!';
        this.hud.boostBadge.className = 'hud-boost-badge hazard';
      } else {
        this.hud.boostBadge.className = 'hud-boost-badge hidden';
      }
    }

    if (player.positionRank !== this._lastPos) {
      this._lastPos = player.positionRank;
      this.hud.posValue.textContent = ordinalSuffix(player.positionRank);
      this.hud.posValue.dataset.rank = String(player.positionRank);
    }

    const shownLap = Math.min(player.lap, totalLaps);
    const lapText = `${shownLap} / ${totalLaps}`;
    if (lapText !== this._lastLapText) {
      this._lastLapText = lapText;
      this.hud.lapValue.textContent = lapText;
    }

    if (player.coinsCollected !== this._lastCoins && this.hud.coinsValue) {
      this._lastCoins = player.coinsCollected;
      this.hud.coinsValue.textContent = String(player.coinsCollected);
    }

    // Power-up HUD slot + Android touch powerup icon sync
    const pId = player.heldPowerup || '';
    if (pId !== this._lastPowerupId) {
      this._lastPowerupId = pId;
      const def = pId ? POWERUPS[pId] : null;
      if (this.hud.powerupSlot) {
        this.hud.powerupSlot.classList.toggle('has-item', Boolean(def));
        this.hud.powerupSlot.style.borderColor = def ? def.color : 'rgba(255,255,255,0.22)';
      }
      if (this.hud.powerupIcon) {
        this.hud.powerupIcon.textContent = def ? (def.badgeIcon || def.icon) : '—';
      }
      if (this.hud.powerupName) {
        this.hud.powerupName.textContent = def ? def.name : 'KOSONG';
      }
      if (this.hud.touchPowerupBtn) {
        this.hud.touchPowerupBtn.classList.toggle('has-item', Boolean(def));
        this.hud.touchPowerupBtn.style.borderColor = def ? def.color : 'rgba(255,255,255,0.4)';
      }
      if (this.hud.touchPowerupIcon) {
        this.hud.touchPowerupIcon.textContent = def ? (def.badgeIcon || def.icon) : '⚡';
      }
    }

    // Active buffs/status pills (+ Regional Dynamic Track Event pill!)
    const pills = [];
    if (player.shieldTimer > 0) pills.push(`<span class="status-pill pill-shield">🫧 Shield ${Math.ceil(player.shieldTimer)}s</span>`);
    if (player.magnetTimer > 0) pills.push(`<span class="status-pill pill-magnet">🧲 Magnet ${Math.ceil(player.magnetTimer)}s</span>`);
    if (player.inShortcut) pills.push('<span class="status-pill pill-shield">✨ Shortcut</span>');
    else if (player.inAltRoute) pills.push('<span class="status-pill pill-magnet">🪙 Jalur Bonus</span>');
    if (activeTrackEvent) pills.push(`<span class="status-pill pill-ice">${activeTrackEvent.label.split('—')[0].trim()}</span>`);
    else if (player.surfaceGrip < 0.85) pills.push('<span class="status-pill pill-ice">❄️ Licin</span>');
    const statusKey = pills.join('|');
    if (statusKey !== this._lastStatusKey && this.hud.statusPills) {
      this._lastStatusKey = statusKey;
      this.hud.statusPills.innerHTML = pills.join('');
    }

    // Cartoon Paint Splash overlay on player screen
    if (this.hud.paintOverlay) {
      const showPaint = player.paintTimer > 0;
      this.hud.paintOverlay.classList.toggle('hidden', !showPaint);
      if (showPaint) {
        const opacity = Math.min(1, player.paintTimer / 0.85);
        this.hud.paintOverlay.style.opacity = String(opacity);
      }
    }

    this.hud.timeValue.textContent = formatTime(raceTime);
    this.hud.wrongWay?.classList.toggle('hidden', !player.wrongWay);

    this._renderMinimap(allVehicles);
  }

  _renderMinimap(allVehicles) {
    if (!this.minimapCtx || !this.minimapBounds) return;
    const ctx = this.minimapCtx;
    const w = this.hud.minimap.width;
    const h = this.hud.minimap.height;

    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    this.minimapPoints.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();

    // Alternate route (dashed gold) & Hidden Shortcut (dashed cyan) on minimap
    const drawDashedRoute = (pts, color) => {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      pts.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.stroke();
      ctx.restore();
    };
    drawDashedRoute(this.minimapAltPoints, 'rgba(255, 209, 102, 0.85)');
    drawDashedRoute(this.minimapShortcutPoints, 'rgba(0, 245, 212, 0.85)');

    if (this.minimapPoints.length > 0) {
      const [sx, sy] = this.minimapPoints[0];
      ctx.fillStyle = '#ffe66d';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
    }

    const { minX, minZ, scale, offX, offY } = this.minimapBounds;
    for (const v of allVehicles) {
      if (v.isPlayer) continue;
      const vx = offX + (v.position.x - minX) * scale;
      const vy = offY + (v.position.z - minZ) * scale;
      if (v.isBoss) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(vx, vy, 7.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = v.minimapColor;
      ctx.beginPath();
      ctx.arc(vx, vy, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const player = allVehicles.find((v) => v.isPlayer);
    if (player) {
      const px = offX + (player.position.x - minX) * scale;
      const py = offY + (player.position.z - minZ) * scale;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(px, py, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  showCountdown(text) {
    const el = this.hud.countdown;
    if (!el) return;
    if (!text) {
      el.classList.add('hidden');
      return;
    }
    el.textContent = text;
    el.classList.remove('hidden', 'pop', 'go');
    void el.offsetWidth;
    el.classList.add('pop');
    if (text === 'GO!') el.classList.add('go');
  }

  showLapBanner(text) {
    const el = this.hud.lapBanner;
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(this._lapBannerTimer);
    this._lapBannerTimer = setTimeout(() => el.classList.add('hidden'), 1800);
  }

  showBattleToast(message) {
    const el = this.hud.battleToast;
    if (!el || !message) return;
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 2000);
  }

  updatePingBadge(rttMs, visible) {
    const el = this.hud.mpPing;
    if (!el) return;
    el.classList.toggle('hidden', !visible);
    if (!visible) return;
    el.textContent = `📶 ${Math.round(rttMs)} ms`;
    el.classList.remove('warn', 'bad');
    if (rttMs >= 160) el.classList.add('bad');
    else if (rttMs >= 85) el.classList.add('warn');
  }

  setReconnectBanner(text, visible) {
    const el = this.hud.mpReconnect;
    if (!el) return;
    if (text) el.textContent = text;
    el.classList.toggle('hidden', !visible);
  }

  showResults(player, standings, trackName, coinBreakdown, totalCoins, cupRaceOutcome = null, bossOutcome = null) {
    const overlay = this.screens.results;
    if (!overlay) return;

    this.hud.paintOverlay?.classList.add('hidden');
    this.screens.cupComplete?.classList.add('hidden');
    this.screens.rivalIntro?.classList.add('hidden');

    const posEl = document.getElementById('results-position');
    const titleEl = document.getElementById('results-title');
    const timeEl = document.getElementById('results-total-time');
    const bestLapEl = document.getElementById('results-best-lap');
    const trackEl = document.getElementById('results-track-name');
    const tableBody = document.getElementById('results-standings-body');
    const rewardEl = document.getElementById('results-coin-reward');
    const totalCoinsEl = document.getElementById('results-total-coins');
    const careerBanner = document.getElementById('results-career-banner');
    const careerStatus = document.getElementById('results-career-status');
    const careerSub = document.getElementById('results-career-stars');
    const cupStandingsWrap = document.querySelector('.cup-standings-wrap');
    const cupStandingsBody = document.getElementById('results-cup-standings-body');
    const nextBtn = document.getElementById('btn-next-career');
    const raceAgainBtn = document.getElementById('btn-race-again');

    const titles = {
      1: 'JUARA 1! LUAR BIASA!',
      2: 'PODIUM 2! KEREN!',
      3: 'PODIUM 3! MANTAP!',
      4: 'BALAPAN SELESAI!'
    };

    posEl.textContent = ordinalSuffix(player.positionRank);
    posEl.dataset.rank = String(player.positionRank);
    titleEl.textContent = bossOutcome
      ? (bossOutcome.playerWon ? `👑 BOSS ${bossOutcome.rival.name.toUpperCase()} DIKALAHKAN!` : `⚔️ KALAH DARI ${bossOutcome.rival.name.toUpperCase()}!`)
      : (coinBreakdown?.isTimeTrial
        ? '⏱️ TIME TRIAL SELESAI!'
        : (titles[player.positionRank] || 'BALAPAN SELESAI!'));
    timeEl.textContent = formatTime(player.finishTime);
    bestLapEl.textContent = formatTime(player.bestLapTime);
    trackEl.textContent = trackName;

    if (careerBanner) {
      if (cupRaceOutcome) {
        careerBanner.classList.remove('hidden', 'failed');
        if (cupStandingsWrap) cupStandingsWrap.classList.remove('hidden');
        careerStatus.textContent = `🏆 +${cupRaceOutcome.playerPointsEarned} POIN KEJUARAAN! (Race ${cupRaceOutcome.completedRaceNumber}/${cupRaceOutcome.totalRaces})`;
        careerSub.textContent = `Total Poin: ${cupRaceOutcome.playerTotalPoints} Poin • Peringkat Klasemen: ${ordinalSuffix(cupRaceOutcome.playerCupRank)}`;

        if (cupStandingsBody) {
          cupStandingsBody.innerHTML = '';
          cupRaceOutcome.standings.forEach((s, idx) => {
            const tr = document.createElement('tr');
            if (s.isPlayer) tr.className = 'player-row';
            tr.innerHTML = `
              <td><strong>${ordinalSuffix(idx + 1)}</strong></td>
              <td>${s.name}${s.isPlayer ? ' <span class="you-tag">KAMU</span>' : ''}</td>
              <td>+${s.lastPoints}</td>
              <td><strong>${s.points} pts</strong></td>
            `;
            cupStandingsBody.appendChild(tr);
          });
        }
      } else if (bossOutcome) {
        careerBanner.classList.remove('hidden');
        careerBanner.classList.toggle('failed', !bossOutcome.playerWon);
        if (cupStandingsWrap) cupStandingsWrap.classList.add('hidden');
        careerStatus.textContent = bossOutcome.playerWon
          ? `${bossOutcome.rival.icon} ${bossOutcome.isFirstDefeat ? 'Kemenangan Pertama atas ' : 'Berhasil Mengalahkan '}${bossOutcome.rival.name}!`
          : `${bossOutcome.rival.icon} ${bossOutcome.rival.name} menang kali ini — upgrade kart & coba lagi!`;
        const lvlTxt = bossOutcome.leveledUp ? ` • LEVEL UP! LV.${bossOutcome.newLevel}` : '';
        careerSub.textContent = bossOutcome.playerWon
          ? `Hadiah Boss: +${bossOutcome.rewardCoins} 🪙 • +${bossOutcome.rewardXp} XP${lvlTxt}`
          : 'Kalahkan Boss Rival untuk meraih hadiah koin & XP khusus!';
      } else {
        careerBanner.classList.add('hidden');
      }
    }

    if (nextBtn) {
      if (cupRaceOutcome) {
        nextBtn.classList.remove('hidden');
        nextBtn.textContent = cupRaceOutcome.isCupComplete
          ? '🏆 LIHAT HASIL KEJUARAAN'
          : `▶ BALAPAN BERIKUTNYA (${cupRaceOutcome.completedRaceNumber + 1}/${cupRaceOutcome.totalRaces})`;
      } else {
        nextBtn.classList.add('hidden');
      }
    }

    if (raceAgainBtn) {
      raceAgainBtn.classList.toggle('hidden', Boolean(cupRaceOutcome));
      raceAgainBtn.textContent = '🔄 RACE AGAIN';
    }

    if (rewardEl && coinBreakdown) {
      const parts = [coinBreakdown.isTimeTrial ? `Time Trial +${coinBreakdown.positionCoins}` : `Posisi +${coinBreakdown.positionCoins}`];
      if (coinBreakdown.trackCoins > 0) parts.push(`Lintasan +${coinBreakdown.trackCoins}`);
      if (coinBreakdown.battleBonus > 0) parts.push(`Battle +${coinBreakdown.battleBonus}`);
      const xpTxt = coinBreakdown.raceXp ? ` • +${coinBreakdown.raceXp} XP` : '';
      const lvlTxt = coinBreakdown.leveledUp ? ` • 🎉 LEVEL UP LV.${coinBreakdown.newLevel} (+50 🪙)` : '';
      rewardEl.innerHTML = `<strong>+${coinBreakdown.totalEarned} 🪙${xpTxt}${lvlTxt}</strong> <small>(${parts.join(' • ')})</small>`;
    }
    if (totalCoinsEl) {
      totalCoinsEl.textContent = `${totalCoins} 🪙`;
    }

    tableBody.innerHTML = '';
    standings.forEach((entry, idx) => {
      const tr = document.createElement('tr');
      if (entry.isPlayer) tr.className = 'player-row';
      const timeDisplay = entry.finished
        ? formatTime(entry.finishTime)
        : `Lap ${Math.min(entry.lap, entry.totalLaps)}/${entry.totalLaps}`;
      tr.innerHTML = `
        <td><strong>${ordinalSuffix(idx + 1)}</strong></td>
        <td>${entry.name}${entry.isPlayer ? ' <span class="you-tag">KAMU</span>' : ''}</td>
        <td>${entry.kartName}</td>
        <td class="mono">${timeDisplay}</td>
      `;
      tableBody.appendChild(tr);
    });

    // Animated Podium & Celebration Confetti
    this._renderPodium('results-podium', standings, false);
    const shouldCelebrate = bossOutcome ? bossOutcome.playerWon : (player.positionRank <= 3);
    if (shouldCelebrate) {
      this.launchConfetti(player.positionRank === 1 ? 52 : 30);
    } else {
      this.clearConfetti();
    }

    overlay.classList.remove('hidden');
  }

  showChampionshipVictory(cupResult, progress) {
    this.screens.results?.classList.add('hidden');
    const overlay = this.screens.cupComplete;
    if (!overlay || !cupResult) return;

    const trophyEl = document.getElementById('cup-complete-trophy');
    const rankEl = document.getElementById('cup-complete-rank');
    const titleEl = document.getElementById('cup-complete-title');
    const statusEl = document.getElementById('cup-complete-status');
    const unlockEl = document.getElementById('cup-complete-unlock');
    const rewardsEl = document.getElementById('cup-complete-rewards');
    const totalsEl = document.getElementById('cup-complete-totals');
    const bodyEl = document.getElementById('cup-complete-standings-body');
    const nextCupBtn = document.getElementById('btn-cup-next');

    const rankLabels = {
      1: cupResult.isWorldChampion ? 'WORLD CHAMPION!' : 'JUARA 1!',
      2: 'PERINGKAT 2!',
      3: 'PERINGKAT 3!',
      4: 'PERINGKAT 4'
    };

    trophyEl.textContent = cupResult.trophy;
    rankEl.textContent = rankLabels[cupResult.finalRank] || `PERINGKAT ${cupResult.finalRank}`;
    rankEl.dataset.rank = String(cupResult.finalRank);
    titleEl.textContent = cupResult.cup.fullTitle;
    statusEl.textContent = cupResult.cleared
      ? `Selamat! Kamu mengumpulkan ${cupResult.playerPoints} poin dan menyelesaikan kejuaraan!`
      : `Kamu meraih ${cupResult.playerPoints} poin. Syarat lulus: ${cupResult.cup.requirementText}.`;

    if (cupResult.newlyUnlockedCup) {
      unlockEl.textContent = `🎉 WILAYAH BARU TERBUKA: ${cupResult.newlyUnlockedCup.fullTitle}!`;
      unlockEl.classList.remove('hidden');
    } else if (cupResult.isWorldChampion) {
      unlockEl.textContent = '👑 SELAMAT! KAMU MENJADI JUARA DUNIA FRONTIER KART RACING!';
      unlockEl.classList.remove('hidden');
    } else {
      unlockEl.classList.add('hidden');
    }

    const lvlTag = cupResult.leveledUp ? ` <span class="you-tag">LEVEL UP! LV.${cupResult.newLevel}</span>` : '';
    rewardsEl.innerHTML = `<strong>+${cupResult.rewardCoins} 🪙 • +${cupResult.rewardXp} XP</strong>${lvlTag}`;
    totalsEl.textContent = `LV.${progress.level || 1} • ${progress.coins} 🪙`;

    bodyEl.innerHTML = '';
    cupResult.finalStandings.forEach((s, idx) => {
      const tr = document.createElement('tr');
      if (s.isPlayer) tr.className = 'player-row';
      tr.innerHTML = `
        <td><strong>${ordinalSuffix(idx + 1)}</strong></td>
        <td>${s.name}${s.isPlayer ? ' <span class="you-tag">KAMU</span>' : ''}</td>
        <td>${s.kartName}</td>
        <td>${s.wins}</td>
        <td><strong>${s.points} pts</strong></td>
      `;
      bodyEl.appendChild(tr);
    });

    const nextIdx = cupResult.cup.index + 1;
    const canAdvanceNextCup = nextIdx < CHAMPIONSHIP_CUPS.length && isCupUnlocked(nextIdx, progress);
    if (nextCupBtn) {
      nextCupBtn.classList.toggle('hidden', !canAdvanceNextCup);
      if (canAdvanceNextCup) {
        nextCupBtn.textContent = `▶ ${CHAMPIONSHIP_CUPS[nextIdx].cupName.toUpperCase()}`;
      }
    }

    // Animated Championship Podium & Victory Confetti
    this._renderPodium('cup-podium', cupResult.finalStandings, true);
    if (cupResult.cleared || cupResult.finalRank <= 3) {
      this.launchConfetti(cupResult.finalRank === 1 ? 64 : 36);
    } else {
      this.clearConfetti();
    }

    overlay.classList.remove('hidden');
  }
}

  FKR.formatTime = formatTime;
  FKR.ordinalSuffix = ordinalSuffix;
  FKR.UIManager = UIManager;
})();
