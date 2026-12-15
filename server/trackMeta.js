'use strict';

// Shared Track & Game Metadata Loader for Frontier Kart Racing Server
// Evaluates src/config.js cleanly in a pure Node VM (zero DOM / Three.js dependency)
// so server-authoritative checkpoint, speed, item-box & kart rules ALWAYS match the client 100%!

const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadGameConfig() {
  const configPath = path.join(__dirname, '..', 'src', 'config.js');
  const code = fs.readFileSync(configPath, 'utf8');
  const sandbox = {
    window: {},
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    },
    console
  };
  vm.runInNewContext(code, sandbox, { filename: 'src/config.js' });
  return sandbox.window.FKR || {};
}

// Pure-JS Centripetal Catmull-Rom closed loop sampler matching Three.js CatmullRomCurve3(pts, true, 'centripetal', 0.5)
function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const evalAxis = (a, b, c, d) =>
    0.5 * (
      (2 * b) +
      (-a + c) * t +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3
    );
  return {
    x: evalAxis(p0[0], p1[0], p2[0], p3[0]),
    y: evalAxis(p0[1], p1[1], p2[1], p3[1]),
    z: evalAxis(p0[2], p1[2], p2[2], p3[2])
  };
}

function buildTrackSamples(controlPoints, sampleCount = 240) {
  const n = controlPoints.length;
  // Dense oversampling first for arc-length parameterization
  const denseCount = n * 24;
  const dense = [];
  const cumLen = [0];
  for (let i = 0; i < denseCount; i++) {
    const u = (i / denseCount) * n;
    const seg = Math.floor(u) % n;
    const lt = u - Math.floor(u);
    const p0 = controlPoints[(seg - 1 + n) % n];
    const p1 = controlPoints[seg];
    const p2 = controlPoints[(seg + 1) % n];
    const p3 = controlPoints[(seg + 2) % n];
    const pt = catmullRomPoint(p0, p1, p2, p3, lt);
    dense.push(pt);
    if (i > 0) {
      const prev = dense[i - 1];
      const d = Math.hypot(pt.x - prev.x, pt.y - prev.y, pt.z - prev.z);
      cumLen.push(cumLen[i - 1] + d);
    }
  }
  const closeDist = Math.hypot(
    dense[0].x - dense[denseCount - 1].x,
    dense[0].y - dense[denseCount - 1].y,
    dense[0].z - dense[denseCount - 1].z
  );
  const totalLength = cumLen[denseCount - 1] + closeDist;

  // Resample uniformly by arc length
  const samples = [];
  let cursor = 0;
  for (let s = 0; s < sampleCount; s++) {
    const targetLen = (s / sampleCount) * totalLength;
    while (cursor < denseCount - 2 && cumLen[cursor + 1] < targetLen) cursor++;
    const segStart = cumLen[cursor];
    const segEnd = cursor < denseCount - 1 ? cumLen[cursor + 1] : totalLength;
    const frac = segEnd > segStart ? (targetLen - segStart) / (segEnd - segStart) : 0;
    const a = dense[cursor];
    const b = dense[(cursor + 1) % denseCount];
    samples.push({
      index: s,
      fraction: s / sampleCount,
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
      z: a.z + (b.z - a.z) * frac,
      tx: 0,
      tz: -1,
      rx: 1,
      rz: 0
    });
  }

  // Compute flat forward tangent & right vector per sample
  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 1 + sampleCount) % sampleCount];
    const next = samples[(i + 1) % sampleCount];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    // right = tangent x UP(0,1,0) => (-tz, 0, tx)
    samples[i].tx = tx;
    samples[i].tz = tz;
    samples[i].rx = -tz;
    samples[i].rz = tx;
  }

  return { samples, totalLength };
}

class TrackMetaRegistry {
  constructor() {
    this.fkr = loadGameConfig();
    this.tracksById = new Map();
    this.kartsById = new Map();
    this.powerups = this.fkr.POWERUPS || {};
    this.powerupIds = this.fkr.POWERUP_IDS || ['turbo', 'shield', 'paint', 'foam', 'banana', 'magnet'];
    this.validTimes = ['morning', 'noon', 'sunset', 'night'];

    for (const k of this.fkr.KARTS || []) {
      this.kartsById.set(k.id, k);
    }

    for (const t of this.fkr.TRACKS || []) {
      const { samples, totalLength } = buildTrackSamples(t.controlPoints, 240);
      this.tracksById.set(t.id, {
        id: t.id,
        name: t.name,
        theme: t.theme,
        roadWidth: t.roadWidth || 16.5,
        barrierOffset: t.barrierOffset || 10.5,
        itemBoxFractions: t.itemBoxFractions || [0.12, 0.35, 0.60, 0.84],
        samples,
        totalLength
      });
    }
  }

  getTrack(trackId) {
    return this.tracksById.get(trackId) || this.tracksById.values().next().value;
  }

  getKart(kartId) {
    return this.kartsById.get(kartId) || this.kartsById.values().next().value;
  }

  getStartGridSlot(trackId, slotIndex, totalPlayers = 6) {
    const tr = this.getTrack(trackId);
    const N = tr.samples.length;
    const row = Math.floor(slotIndex / 2);
    const col = slotIndex % 2;
    // Compact 6.2m row spacing when 5-6 players so Row 3 sits cleanly on flat start straight!
    const rowGap = totalPlayers > 4 ? 6.2 : 7.8;
    const leadOffset = totalPlayers > 4 ? 7.0 : 8.5;
    const metersBack = row * rowGap + leadOffset;
    const samplesBack = Math.round(metersBack / (tr.totalLength / N));
    const idx = ((N - samplesBack) % N + N) % N;
    const s = tr.samples[idx];
    const lat = col === 0 ? -3.4 : 3.4;
    return {
      x: s.x + s.rx * lat,
      y: s.y + 0.12,
      z: s.z + s.rz * lat,
      yaw: Math.atan2(-s.tx, -s.tz),
      trackIndex: idx
    };
  }

  buildItemBoxes(trackId, battleMode) {
    const tr = this.getTrack(trackId);
    const fracs = [...tr.itemBoxFractions];
    if (battleMode) fracs.push(0.20, 0.42, 0.78);
    const halfRoad = tr.roadWidth * 0.5;
    const laneOffsets = battleMode
      ? [-halfRoad * 0.55, 0, halfRoad * 0.55]
      : [-halfRoad * 0.44, halfRoad * 0.44];

    const boxes = [];
    let id = 0;
    const N = tr.samples.length;
    for (const frac of fracs) {
      const s = tr.samples[Math.floor((((frac % 1) + 1) % 1) * N) % N];
      for (const lat of laneOffsets) {
        boxes.push({
          id: id++,
          x: s.x + s.rx * lat,
          y: s.y + 1.35,
          z: s.z + s.rz * lat,
          active: true,
          respawnTimer: 0
        });
      }
    }
    return boxes;
  }

  queryProgress(trackId, x, y, z, hintIndex = -1) {
    const tr = this.getTrack(trackId);
    const samples = tr.samples;
    const N = samples.length;
    let bestIdx = 0;
    let bestSq = Infinity;

    const scanFull = () => {
      for (let i = 0; i < N; i++) {
        const s = samples[i];
        const dx = x - s.x;
        const dy = y - s.y;
        const dz = z - s.z;
        const dSq = dx * dx + dz * dz + dy * dy * 0.5;
        if (dSq < bestSq) {
          bestSq = dSq;
          bestIdx = i;
        }
      }
    };

    if (hintIndex >= 0 && hintIndex < N) {
      for (let off = -24; off <= 24; off++) {
        const idx = (hintIndex + off + N) % N;
        const s = samples[idx];
        const dx = x - s.x;
        const dy = y - s.y;
        const dz = z - s.z;
        const dSq = dx * dx + dz * dz + dy * dy * 0.5;
        if (dSq < bestSq) {
          bestSq = dSq;
          bestIdx = idx;
        }
      }
      if (bestSq > 1600) {
        bestSq = Infinity;
        scanFull();
      }
    } else {
      scanFull();
    }

    const s = samples[bestIdx];
    return {
      index: bestIdx,
      progress: bestIdx / N,
      sample: s,
      dist2D: Math.hypot(x - s.x, z - s.z)
    };
  }
}

module.exports = { TrackMetaRegistry };
