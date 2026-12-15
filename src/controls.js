// Frontier Kart Racing - Unified Desktop Keyboard & Android Multi-Touch Controls
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});

  class ControlsManager {
  constructor(onPauseToggle, onUsePowerup = null) {
    this.onPauseToggle = onPauseToggle;
    this.onUsePowerup = onUsePowerup;

    this.keys = {
      up: false,
      down: false,
      left: false,
      right: false,
      drift: false
    };

    // Track active pointer IDs per touch button so simultaneous multi-touch works cleanly
    this.touchPointers = {
      up: new Set(),
      down: new Set(),
      left: new Set(),
      right: new Set(),
      drift: new Set()
    };

    this.touchButtons = {};
    this._boundKeyDown = this._handleKeyDown.bind(this);
    this._boundKeyUp = this._handleKeyUp.bind(this);
    this._boundBlur = this.resetAll.bind(this);

    window.addEventListener('keydown', this._boundKeyDown, { passive: false });
    window.addEventListener('keyup', this._boundKeyUp);
    window.addEventListener('blur', this._boundBlur);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetAll();
    });
  }

  bindTouchControls(elements) {
    const mapping = [
      ['up', elements.gas],
      ['down', elements.brake],
      ['left', elements.left],
      ['right', elements.right],
      ['drift', elements.drift]
    ];

    for (const [action, el] of mapping) {
      if (!el) continue;
      this.touchButtons[action] = el;

      const onDown = (e) => {
        e.preventDefault();
        const id = e.pointerId ?? 'mouse';
        this.touchPointers[action].add(id);
        try {
          if (e.pointerId !== undefined && el.setPointerCapture) {
            el.setPointerCapture(e.pointerId);
          }
        } catch {
          // Ignore pointer capture errors
        }
        el.classList.add('active');
      };

      const onUp = (e) => {
        e.preventDefault();
        const id = e.pointerId ?? 'mouse';
        this.touchPointers[action].delete(id);
        if (this.touchPointers[action].size === 0) {
          el.classList.remove('active');
        }
      };

      el.addEventListener('pointerdown', onDown, { passive: false });
      el.addEventListener('pointerup', onUp, { passive: false });
      el.addEventListener('pointercancel', onUp, { passive: false });
      el.addEventListener('lostpointercapture', onUp);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // Dedicated Android Touch Power-Up button (triggers immediately on tap)
    if (elements.powerup) {
      const pBtn = elements.powerup;
      pBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        pBtn.classList.add('active');
        this.onUsePowerup?.();
      }, { passive: false });
      const clearActive = (e) => {
        e.preventDefault();
        pBtn.classList.remove('active');
      };
      pBtn.addEventListener('pointerup', clearActive, { passive: false });
      pBtn.addEventListener('pointercancel', clearActive, { passive: false });
      pBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  _handleKeyDown(e) {
    const code = e.code;
    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat && this.onPauseToggle) {
        this.onPauseToggle();
      }
      return;
    }

    if (code === 'KeyE' || code === 'KeyQ') {
      if (!e.repeat && this.onUsePowerup) {
        this.onUsePowerup();
      }
      e.preventDefault();
      return;
    }

    let handled = true;
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.keys.up = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keys.down = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = true;
        break;
      case 'Space':
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keys.drift = true;
        break;
      default:
        handled = false;
    }

    if (handled && document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault();
    }
  }

  _handleKeyUp(e) {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.keys.up = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keys.down = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = false;
        break;
      case 'Space':
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keys.drift = false;
        break;
    }
  }

  resetAll() {
    for (const key of Object.keys(this.keys)) {
      this.keys[key] = false;
    }
    for (const action of Object.keys(this.touchPointers)) {
      this.touchPointers[action].clear();
      this.touchButtons[action]?.classList.remove('active');
    }
  }

  isTouchDevice() {
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches
    );
  }

  getInput() {
    const up = this.keys.up || this.touchPointers.up.size > 0;
    const down = this.keys.down || this.touchPointers.down.size > 0;
    const left = this.keys.left || this.touchPointers.left.size > 0;
    const right = this.keys.right || this.touchPointers.right.size > 0;
    const drift = this.keys.drift || this.touchPointers.drift.size > 0;

    let steer = 0;
    if (left) steer -= 1;
    if (right) steer += 1;

    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer, // -1 = left, +1 = right
      drift
    };
  }
}

  FKR.ControlsManager = ControlsManager;
})();
