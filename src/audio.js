// Frontier Kart Racing - Procedural Web Audio Sound Engine (Zero external audio assets)
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});

  class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.musicEnabled = true;
    this.volume = 0.65;

    // Continuous engine nodes
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.engineRunning = false;

    // Drift noise nodes
    this.driftGain = null;
    this.driftFilter = null;

    // Procedural upbeat menu music loop
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmWantPlaying = false;
  }

  setConfig(enabled, volume, musicEnabled = undefined) {
    this.enabled = Boolean(enabled);
    if (musicEnabled !== undefined) {
      this.musicEnabled = Boolean(musicEnabled);
    }
    this.volume = Math.max(0, Math.min(1, Number(volume) || 0));
    if (this.masterGain && this.ctx) {
      const target = this.enabled ? this.volume : 0;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
    if (!this.enabled) {
      this.stopEngine();
      this._pauseBgmLoop();
    } else if (!this.musicEnabled) {
      this._pauseBgmLoop();
    } else if (this.bgmWantPlaying && !this.engineRunning) {
      this._ensureBgmLoop();
    }
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? this.volume : 0;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => {
          if (this.bgmWantPlaying && this.enabled && this.musicEnabled && !this.engineRunning) {
            this._ensureBgmLoop();
          }
        }).catch(() => {});
      } else if (this.bgmWantPlaying && this.enabled && this.musicEnabled && !this.engineRunning) {
        this._ensureBgmLoop();
      }
    } catch {
      // Audio unavailable
    }
  }

  startMenuMusic() {
    this.bgmWantPlaying = true;
    if (!this.enabled || !this.musicEnabled || this.engineRunning) return;
    if (this.ctx && this.ctx.state === 'running') {
      this._ensureBgmLoop();
    }
  }

  stopMenuMusic() {
    this.bgmWantPlaying = false;
    this._pauseBgmLoop();
  }

  _pauseBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _ensureBgmLoop() {
    if (this.bgmTimer || !this.ctx || !this.enabled || !this.musicEnabled || this.engineRunning) return;
    // Cheerful arcade tropical synth groove (16-step pattern, ~136 BPM)
    const leadMelody = [
      523.25, 0, 659.25, 783.99, 0, 659.25, 880.0, 783.99,
      698.46, 0, 659.25, 587.33, 659.25, 0, 523.25, 392.0,
      523.25, 0, 659.25, 783.99, 1046.5, 0, 880.0, 783.99,
      698.46, 783.99, 659.25, 587.33, 523.25, 0, 392.0, 0
    ];
    const bassLine = [
      130.81, 0, 130.81, 0, 196.0, 0, 196.0, 0,
      174.61, 0, 174.61, 0, 146.83, 0, 196.0, 0,
      130.81, 0, 130.81, 0, 220.0, 0, 196.0, 0,
      174.61, 0, 196.0, 0, 130.81, 0, 130.81, 0
    ];

    this.bgmTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.enabled || !this.musicEnabled || this.engineRunning) {
        return;
      }
      const idx = this.bgmStep % leadMelody.length;
      const lead = leadMelody[idx];
      const bass = bassLine[idx];
      if (lead > 0) {
        this._playTone(lead, 0.16, 'triangle', 0.055);
      }
      if (bass > 0) {
        this._playTone(bass, 0.19, 'sine', 0.06);
      }
      this.bgmStep = (this.bgmStep + 1) % leadMelody.length;
    }, 220);
  }

  startEngine() {
    this._pauseBgmLoop();
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || this.engineRunning) return;

    try {
      const now = this.ctx.currentTime;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setValueAtTime(220, now);

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(0.001, now);
      this.engineGain.gain.linearRampToValueAtTime(0.11, now + 0.25);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setValueAtTime(58, now);

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.setValueAtTime(29, now);

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start(now);
      this.engineSubOsc.start(now);

      // Drift tire noise generator
      const bufferSize = this.ctx.sampleRate * 1.5;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.driftSource = this.ctx.createBufferSource();
      this.driftSource.buffer = noiseBuffer;
      this.driftSource.loop = true;

      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.setValueAtTime(1400, now);
      this.driftFilter.Q.setValueAtTime(2.5, now);

      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.setValueAtTime(0.0001, now);

      this.driftSource.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.masterGain);
      this.driftSource.start(now);

      this.engineRunning = true;
    } catch {
      this.engineRunning = false;
    }
  }

  updateEngine(speedRatio, isDrifting, isBoosting) {
    if (!this.engineRunning || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1.4, speedRatio));
    const baseFreq = 56 + clamped * 118 + (isBoosting ? 24 : 0);

    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(220 + clamped * 680 + (isBoosting ? 350 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.085 + Math.min(0.06, clamped * 0.05), now, 0.06);

    if (this.driftGain) {
      const targetDrift = isDrifting && clamped > 0.2 ? 0.08 : 0.0001;
      this.driftGain.gain.setTargetAtTime(targetDrift, now, 0.06);
    }
  }

  stopEngine() {
    if (!this.engineRunning) return;
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.driftSource?.stop();
      this.engineOsc?.disconnect();
      this.engineSubOsc?.disconnect();
      this.driftSource?.disconnect();
      this.engineFilter?.disconnect();
      this.engineGain?.disconnect();
      this.driftFilter?.disconnect();
      this.driftGain?.disconnect();
    } catch {
      // Ignore cleanup errors
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.driftSource = null;
    this.engineRunning = false;
  }

  _playTone(freq, duration, type = 'sine', gainVal = 0.2, freqEnd = null, delay = 0) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    try {
      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
      }

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainVal, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  playClick() {
    this._playTone(580, 0.055, 'triangle', 0.13, 820);
  }

  playCancel() {
    this._playTone(340, 0.09, 'triangle', 0.12, 220);
  }

  playReward() {
    // Sparkling mission / achievement reward chime
    this._playTone(587.33, 0.09, 'triangle', 0.20, null, 0);
    this._playTone(739.99, 0.09, 'triangle', 0.20, null, 0.075);
    this._playTone(880.0, 0.10, 'triangle', 0.22, null, 0.15);
    this._playTone(1174.66, 0.30, 'sine', 0.24, 1318.5, 0.225);
  }

  playLevelUp() {
    // Triumphant Driver Level-Up fanfare
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    seq.forEach((f, idx) => {
      this._playTone(f, idx === seq.length - 1 ? 0.42 : 0.11, 'triangle', 0.24, null, idx * 0.085);
    });
  }

  playCountdown(isGo) {
    if (isGo) {
      this._playTone(880, 0.35, 'triangle', 0.26, 1174);
      this._playTone(440, 0.35, 'sawtooth', 0.12, 587);
    } else {
      this._playTone(440, 0.18, 'triangle', 0.22, 420);
    }
  }

  playBoost() {
    this._playTone(240, 0.28, 'sawtooth', 0.15, 780);
    this._playTone(480, 0.24, 'triangle', 0.14, 1080, 0.04);
  }

  playBump() {
    // Cartoon springy "bonk-boing!" kart collision sound
    this._playTone(160, 0.11, 'square', 0.13, 62, 0);
    this._playTone(290, 0.13, 'sine', 0.15, 420, 0.03);
  }

  playLap(isFinalLap) {
    if (isFinalLap) {
      this._playTone(587, 0.12, 'triangle', 0.2, null, 0);
      this._playTone(740, 0.12, 'triangle', 0.2, null, 0.1);
      this._playTone(880, 0.12, 'triangle', 0.2, null, 0.2);
      this._playTone(1174, 0.32, 'triangle', 0.24, null, 0.3);
    } else {
      this._playTone(523, 0.11, 'triangle', 0.18, null, 0);
      this._playTone(659, 0.11, 'triangle', 0.18, null, 0.1);
      this._playTone(784, 0.22, 'triangle', 0.2, null, 0.2);
    }
  }

  playFinish(position) {
    const notes = position === 1
      ? [523.25, 659.25, 783.99, 1046.5, 880.0, 1046.5, 1318.5]
      : (position <= 3
        ? [493.88, 659.25, 783.99, 987.77]
        : [440, 523.25, 587.33, 659.25]);
    notes.forEach((n, i) => {
      this._playTone(n, i === notes.length - 1 ? 0.50 : 0.13, 'triangle', 0.23, null, i * 0.105);
      if (position === 1 && i === notes.length - 1) {
        this._playTone(n * 0.5, 0.50, 'sine', 0.16, null, i * 0.105);
      }
    });
  }

  playItemPickup() {
    this._playTone(587, 0.08, 'triangle', 0.19, 784, 0);
    this._playTone(880, 0.14, 'triangle', 0.21, 1174, 0.07);
  }

  playCoin() {
    this._playTone(988, 0.07, 'sine', 0.16, 1318, 0);
    this._playTone(1318, 0.11, 'triangle', 0.14, null, 0.05);
  }

  playShield() {
    this._playTone(360, 0.24, 'sine', 0.18, 720, 0);
    this._playTone(540, 0.24, 'triangle', 0.12, 920, 0.06);
  }

  playShieldPop() {
    this._playTone(620, 0.12, 'sine', 0.22, 180, 0);
  }

  playFoamLaunch() {
    this._playTone(320, 0.16, 'triangle', 0.18, 680, 0);
  }

  playFoamHit() {
    this._playTone(260, 0.18, 'sawtooth', 0.16, 120, 0);
  }

  playBananaSlip() {
    this._playTone(820, 0.28, 'sine', 0.20, 220, 0);
    this._playTone(300, 0.18, 'triangle', 0.15, 520, 0.22);
  }

  playPaintSplash() {
    this._playTone(220, 0.12, 'square', 0.14, 90, 0);
    this._playTone(460, 0.15, 'triangle', 0.16, 180, 0.04);
  }

  playMagnet() {
    this._playTone(440, 0.18, 'sine', 0.16, 660, 0);
    this._playTone(660, 0.22, 'sine', 0.16, 880, 0.1);
  }

  playPurchase() {
    this._playTone(523, 0.10, 'triangle', 0.2, null, 0);
    this._playTone(659, 0.10, 'triangle', 0.2, null, 0.09);
    this._playTone(784, 0.10, 'triangle', 0.2, null, 0.18);
    this._playTone(1046, 0.28, 'triangle', 0.24, null, 0.27);
  }

  playSecretFound() {
    // Magical ascending arcade shortcut discovery chime!
    this._playTone(659, 0.09, 'triangle', 0.22, null, 0);
    this._playTone(784, 0.09, 'triangle', 0.22, null, 0.08);
    this._playTone(988, 0.09, 'triangle', 0.24, null, 0.16);
    this._playTone(1318, 0.32, 'sine', 0.26, 1568, 0.24);
  }

  playTrackEvent() {
    this._playTone(220, 0.35, 'sine', 0.16, 440, 0);
    this._playTone(330, 0.35, 'triangle', 0.14, 520, 0.08);
  }

  playObstacleBump() {
    // Cartoon bouncy impact on dynamic hazards / boulders
    this._playTone(195, 0.15, 'sawtooth', 0.18, 68, 0);
    this._playTone(340, 0.14, 'sine', 0.16, 150, 0.04);
    this._playTone(250, 0.10, 'triangle', 0.13, 390, 0.09);
  }
}

  FKR.SoundEngine = SoundEngine;
})();
