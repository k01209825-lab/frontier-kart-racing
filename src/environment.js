(function () {
  'use strict';

  const FKR = (window.FKR = window.FKR || {});
  const UP = new THREE.Vector3(0, 1, 0);

  // Three.js ColorManagement (legacyMode = false) converts hex sRGB -> Linear automatically; avoid double-conversion!
  function toRichColor(hex) {
    return new THREE.Color(hex);
  }

  // Deterministic PRNG for repeatable, organic non-grid placement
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

  // Merge an array of BufferGeometries (positions + normals) into 1 draw-call geometry
  function mergeGeos(geometries) {
    let totalVerts = 0;
    const prepared = geometries.map((raw) => {
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (!g.attributes.normal) g.computeVertexNormals();
      totalVerts += g.attributes.position.count;
      return g;
    });

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    let offset = 0;

    for (const g of prepared) {
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      positions.set(p, offset * 3);
      normals.set(n, offset * 3);
      offset += g.attributes.position.count;
      if (g !== geometries[prepared.indexOf(g)]) g.dispose();
    }
    for (const raw of geometries) raw.dispose();

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.computeBoundingSphere();
    return merged;
  }

  // Helper to collect hundreds of transforms and emit a single frustum-culled THREE.InstancedMesh
  class InstancedBatch {
    constructor(geometry, material, castShadow = false, receiveShadow = false) {
      this.geometry = geometry;
      this.material = material;
      this.castShadow = castShadow;
      this.receiveShadow = receiveShadow;
      this.items = [];
    }

    add(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, colorHex = null) {
      this.items.push({ x, y, z, rx, ry, rz, sx, sy, sz, colorHex });
    }

    addQuat(pos, quat, scale, colorHex = null) {
      this.items.push({
        pos: pos.clone(),
        quat: quat.clone(),
        sx: scale.x,
        sy: scale.y,
        sz: scale.z,
        colorHex
      });
    }

    build(parentGroup) {
      const count = this.items.length;
      if (count === 0) {
        this.geometry.dispose();
        this.material.dispose();
        return null;
      }

      const mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
      mesh.castShadow = this.castShadow;
      mesh.receiveShadow = this.receiveShadow;

      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      let hasColor = false;

      for (let i = 0; i < count; i++) {
        const it = this.items[i];
        if (it.pos) {
          dummy.position.copy(it.pos);
          dummy.quaternion.copy(it.quat);
        } else {
          dummy.position.set(it.x, it.y, it.z);
          dummy.rotation.set(it.rx, it.ry, it.rz);
        }
        dummy.scale.set(it.sx, it.sy, it.sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        if (it.colorHex !== null && it.colorHex !== undefined) {
          col.setHex(it.colorHex);
          mesh.setColorAt(i, col);
          hasColor = true;
        }

        const px = dummy.position.x;
        const py = dummy.position.y;
        const pz = dummy.position.z;
        const pad = Math.max(it.sx, it.sy, it.sz) * 8;
        if (px - pad < minX) minX = px - pad;
        if (py - pad < minY) minY = py - pad;
        if (pz - pad < minZ) minZ = pz - pad;
        if (px + pad > maxX) maxX = px + pad;
        if (py + pad > maxY) maxY = py + pad;
        if (pz + pad > maxZ) maxZ = pz + pad;
      }

      mesh.instanceMatrix.needsUpdate = true;
      if (hasColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

      // Proper world-encompassing bounding sphere so frustumCulled=true works accurately
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const r = Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + 20;
      this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), r);
      mesh.frustumCulled = true;

      parentGroup.add(mesh);
      return mesh;
    }
  }

  // ---- Reusable Sculpted 3D Cartoon Asset Geometries ----

  function createCurvedPalmTrunkGeo() {
    const parts = [];
    let cx = 0, cy = 0;
    for (let i = 0; i < 5; i++) {
      const h = 2.0;
      const g = new THREE.CylinderGeometry(0.42 - i * 0.055, 0.50 - i * 0.055, h, 7);
      const tilt = 0.075 * (i + 1);
      g.rotateZ(-tilt);
      g.translate(cx + Math.sin(tilt) * h * 0.5, cy + Math.cos(tilt) * h * 0.5, 0);
      parts.push(g);
      cx += Math.sin(tilt) * h * 0.9;
      cy += Math.cos(tilt) * h * 0.9;
    }
    // 3 coconuts tucked under crown
    for (let c = 0; c < 3; c++) {
      const a = (c / 3) * Math.PI * 2;
      const coco = new THREE.SphereGeometry(0.36, 6, 5);
      coco.translate(cx + Math.cos(a) * 0.45, cy - 0.25, Math.sin(a) * 0.45);
      parts.push(coco);
    }
    return { geo: mergeGeos(parts), crownOffset: new THREE.Vector3(cx, cy, 0) };
  }

  function createPalmCrownGeo(crownOffset) {
    const parts = [];
    const frondCount = 7;
    for (let f = 0; f < frondCount; f++) {
      const angle = (f / frondCount) * Math.PI * 2;
      // Inner rising frond segment
      const seg1 = new THREE.BoxGeometry(1.15, 0.14, 2.5);
      seg1.rotateX(-0.22);
      seg1.translate(0, 0.32, 1.15);
      seg1.rotateY(angle);
      seg1.translate(crownOffset.x, crownOffset.y, crownOffset.z);
      parts.push(seg1);

      // Outer drooping frond tip
      const seg2 = new THREE.BoxGeometry(0.82, 0.11, 2.3);
      seg2.rotateX(0.45);
      seg2.translate(0, -0.05, 3.15);
      seg2.rotateY(angle);
      seg2.translate(crownOffset.x, crownOffset.y, crownOffset.z);
      parts.push(seg2);
    }
    // Top center frond tuft
    const tuft = new THREE.ConeGeometry(0.75, 1.2, 6);
    tuft.translate(crownOffset.x, crownOffset.y + 0.55, crownOffset.z);
    parts.push(tuft);
    return mergeGeos(parts);
  }

  function createBroadleafTrunkGeo() {
    const parts = [];
    const main = new THREE.CylinderGeometry(0.42, 0.82, 5.2, 7);
    main.translate(0, 2.6, 0);
    parts.push(main);

    // 2 organic forked branches
    const b1 = new THREE.CylinderGeometry(0.18, 0.34, 2.4, 5);
    b1.rotateZ(0.58);
    b1.translate(-0.85, 4.4, 0.25);
    parts.push(b1);

    const b2 = new THREE.CylinderGeometry(0.18, 0.32, 2.2, 5);
    b2.rotateZ(-0.52);
    b2.rotateY(0.7);
    b2.translate(0.75, 4.2, -0.35);
    parts.push(b2);

    return mergeGeos(parts);
  }

  function createBroadleafCrownGeo() {
    const parts = [];
    const specs = [
      [0, 6.2, 0, 2.8, 2.1, 2.8],
      [-1.7, 5.4, 0.5, 2.0, 1.6, 2.0],
      [1.65, 5.3, -0.5, 2.1, 1.65, 2.0],
      [0.2, 7.6, -0.2, 1.9, 1.45, 1.9]
    ];
    for (const [x, y, z, sx, sy, sz] of specs) {
      const lobe = new THREE.DodecahedronGeometry(1.0, 0);
      lobe.scale(sx, sy, sz);
      lobe.translate(x, y, z);
      parts.push(lobe);
    }
    return mergeGeos(parts);
  }

  function createPineTrunkGeo() {
    const g = new THREE.CylinderGeometry(0.35, 0.62, 2.8, 6);
    g.translate(0, 1.4, 0);
    return g;
  }

  function createPineFoliageGeo() {
    const parts = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.ConeGeometry(2.9 - i * 0.65, 3.6 - i * 0.35, 7);
      c.translate(0, 3.6 + i * 2.25, 0);
      parts.push(c);
    }
    return mergeGeos(parts);
  }

  function createPineSnowCapGeo() {
    const parts = [];
    for (let i = 0; i < 3; i++) {
      const r = (2.9 - i * 0.65) * 0.6;
      const h = (3.6 - i * 0.35) * 0.45;
      const c = new THREE.ConeGeometry(r, h, 7);
      c.translate(0, 3.6 + i * 2.25 + (3.6 - i * 0.35) * 0.28, 0);
      parts.push(c);
    }
    return mergeGeos(parts);
  }

  function createCactusGeo() {
    const parts = [];
    const body = new THREE.CylinderGeometry(0.46, 0.54, 4.6, 7);
    body.translate(0, 2.3, 0);
    parts.push(body);

    const topCap = new THREE.SphereGeometry(0.46, 7, 5);
    topCap.translate(0, 4.6, 0);
    parts.push(topCap);

    for (const s of [-1, 1]) {
      const yOff = s > 0 ? 2.5 : 2.0;
      const armH = new THREE.CylinderGeometry(0.28, 0.30, 1.35, 6);
      armH.rotateZ(Math.PI / 2);
      armH.translate(s * 0.85, yOff, 0);
      parts.push(armH);

      const armV = new THREE.CylinderGeometry(0.28, 0.28, 1.65, 6);
      armV.translate(s * 1.42, yOff + 0.72, 0);
      parts.push(armV);

      const armCap = new THREE.SphereGeometry(0.28, 6, 4);
      armCap.translate(s * 1.42, yOff + 1.54, 0);
      parts.push(armCap);
    }
    return mergeGeos(parts);
  }

  function createBushClusterGeo() {
    const parts = [];
    const specs = [
      [0, 0.72, 0, 1.25, 0.92, 1.25],
      [0.85, 0.52, 0.35, 0.85, 0.68, 0.85],
      [-0.78, 0.55, -0.3, 0.92, 0.72, 0.9]
    ];
    for (const [x, y, z, sx, sy, sz] of specs) {
      const b = new THREE.DodecahedronGeometry(1.0, 0);
      b.scale(sx, sy, sz);
      b.translate(x, y, z);
      parts.push(b);
    }
    return mergeGeos(parts);
  }

  function createGrassTuftGeo() {
    const parts = [];
    const blades = [
      [-0.35, 0.0, 0.25, 0.32],
      [0.0, 0.05, 0.0, 0.05],
      [0.36, -0.05, -0.28, -0.34],
      [0.12, 0.34, 0.22, 0.18],
      [-0.22, -0.30, -0.18, -0.24]
    ];
    for (const [x, z, tiltX, tiltZ] of blades) {
      const b = new THREE.ConeGeometry(0.18, 1.15, 4);
      b.translate(0, 0.55, 0);
      b.rotateX(tiltX);
      b.rotateZ(tiltZ);
      b.translate(x, 0, z);
      parts.push(b);
    }
    return mergeGeos(parts);
  }

  function createFlowerBlossomGeo() {
    const parts = [];
    // 3 cute cartoon blossoms in a natural little cluster
    const clusters = [
      [0, 0.65, 0, 0.32],
      [0.42, 0.52, 0.28, 0.26],
      [-0.38, 0.56, -0.22, 0.27]
    ];
    for (const [x, y, z, r] of clusters) {
      const head = new THREE.DodecahedronGeometry(r, 0);
      head.scale(1.15, 0.62, 1.15);
      head.translate(x, y, z);
      parts.push(head);
    }
    return mergeGeos(parts);
  }

  function createTropicalFernGeo() {
    const parts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = new THREE.BoxGeometry(0.55, 0.08, 2.0);
      leaf.rotateX(-0.34);
      leaf.translate(0, 0.45, 0.95);
      leaf.rotateY(a);
      parts.push(leaf);
    }
    return mergeGeos(parts);
  }

  function createLampPostGeo() {
    const parts = [];
    const pole = new THREE.CylinderGeometry(0.13, 0.22, 6.8, 6);
    pole.translate(0, 3.4, 0);
    parts.push(pole);

    const base = new THREE.CylinderGeometry(0.36, 0.42, 0.65, 6);
    base.translate(0, 0.32, 0);
    parts.push(base);

    const arm = new THREE.BoxGeometry(0.18, 0.18, 2.1);
    arm.translate(0, 6.7, 0.95);
    parts.push(arm);

    const hood = new THREE.ConeGeometry(0.52, 0.36, 6);
    hood.translate(0, 6.62, 1.85);
    parts.push(hood);

    return mergeGeos(parts);
  }

  function createLampBulbGeo() {
    const g = new THREE.SphereGeometry(0.34, 7, 6);
    g.translate(0, 6.32, 1.85);
    return g;
  }

  function createFlagPoleGeo() {
    const parts = [];
    const pole = new THREE.CylinderGeometry(0.08, 0.12, 6.4, 6);
    pole.translate(0, 3.2, 0);
    parts.push(pole);
    const finial = new THREE.SphereGeometry(0.22, 6, 5);
    finial.translate(0, 6.45, 0);
    parts.push(finial);
    return mergeGeos(parts);
  }

  function createFlagClothGeo() {
    // Tapered fluttering racing pennant attached to top of flagpole
    const g = new THREE.BoxGeometry(0.08, 1.55, 2.45);
    g.translate(0, 5.45, 1.25);
    return g;
  }

  function createTireStackGeo() {
    const parts = [];
    for (let i = 0; i < 3; i++) {
      const t = new THREE.CylinderGeometry(0.68, 0.68, 0.44, 10);
      t.translate(0, 0.22 + i * 0.44, 0);
      parts.push(t);
    }
    return mergeGeos(parts);
  }

  // ---- Crisp Procedural Textures for Billboards & Directional Chevron Signs ----

  function createChevronTexture(turnRight, theme, anisotropy) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    const bg = theme === 'snow' ? '#0284c7' : (theme === 'volcano' ? '#dc2626' : '#facc15');
    const arrowCol = (theme === 'snow' || theme === 'volcano') ? '#ffffff' : '#111827';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);

    // Bold border frame
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 244, 116);

    // Three crisp high-visibility arcade chevron arrows
    ctx.fillStyle = arrowCol;
    const dir = turnRight ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      const cx = 56 + k * 72;
      ctx.beginPath();
      if (dir > 0) {
        ctx.moveTo(cx - 24, 24);
        ctx.lineTo(cx + 8, 24);
        ctx.lineTo(cx + 30, 64);
        ctx.lineTo(cx + 8, 104);
        ctx.lineTo(cx - 24, 104);
        ctx.lineTo(cx - 2, 64);
      } else {
        ctx.moveTo(cx + 24, 24);
        ctx.lineTo(cx - 8, 24);
        ctx.lineTo(cx - 30, 64);
        ctx.lineTo(cx - 8, 104);
        ctx.lineTo(cx + 24, 104);
        ctx.lineTo(cx + 2, 64);
      }
      ctx.closePath();
      ctx.fill();
    }

    return FKR.configureSharpTexture(new THREE.CanvasTexture(canvas), anisotropy);
  }

  function createBillboardTexture(spec, anisotropy) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Vibrant gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, spec.bgA);
    grad.addColorStop(1, spec.bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Dynamic arcade diagonal speed stripes
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = -1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 110, 0);
      ctx.lineTo(i * 110 + 46, 0);
      ctx.lineTo(i * 110 - 24, 256);
      ctx.lineTo(i * 110 - 70, 256);
      ctx.closePath();
      ctx.fill();
    }

    // Checkered racing trim top & bottom
    const sq = 18;
    for (let x = 0; x < 512; x += sq) {
      const even = Math.floor(x / sq) % 2 === 0;
      ctx.fillStyle = even ? '#ffffff' : '#111827';
      ctx.fillRect(x, 0, sq, 16);
      ctx.fillStyle = even ? '#111827' : '#ffffff';
      ctx.fillRect(x, 240, sq, 16);
    }

    // Accent badge circle on left
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(82, 128, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 50px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.icon, 82, 130);

    // Main brand title with bold outline
    ctx.textAlign = 'left';
    ctx.font = '900 54px Impact, Arial Black, sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(spec.title, 154, 108);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(spec.title, 154, 108);

    // Tagline pill
    ctx.fillStyle = spec.accent;
    ctx.fillRect(154, 148, 326, 48);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 24px Arial Black, sans-serif';
    ctx.fillText(spec.subtitle, 168, 174);

    return FKR.configureSharpTexture(new THREE.CanvasTexture(canvas), anisotropy);
  }

  // ---- Biome Visual Profiles ----

  const BIOME_PROFILES = {
    beach: {
      bermTop: 0x57cc59,
      bermSide: 0xd9a05b,
      terraceRock: 0xc99c63,
      terraceCap: 0x4ec95b,
      treeMode: 'tropical',
      leafColors: [0x2ec44d, 0x38d955, 0x16a34a, 0x52d645, 0x22c55e],
      canopyColors: [0x1ea846, 0x34c759, 0x65d63e, 0x15803d, 0x4ade80],
      bushColors: [0x22c55e, 0x16a34a, 0x4ade80, 0x38b000],
      grassColors: [0x4ade80, 0x22c55e, 0x84cc16, 0x38b000],
      flowerColors: [0xff4d6d, 0xffd166, 0xff7b00, 0xffffff, 0xc77dff, 0xff6b9d],
      rockColors: [0xa89f91, 0xc2b29b, 0x8c877e, 0xb8a388],
      flagColors: [0xff5a36, 0x00d4ff, 0xffd166, 0x38d955, 0xff4d9d],
      lampBulb: 0xffe89c,
      lampPole: 0x334155,
      awningA: 0xff5a36,
      awningB: 0xffffff,
      biomeBillboard: { title: 'SUNSET BAY', subtitle: 'TROPICAL GP RESORT', bgA: '#0284c7', bgB: '#06b6d4', accent: '#ffd166', icon: '☀' },
      vistaType: 'beach'
    },
    jungle: {
      bermTop: 0x2d8a47,
      bermSide: 0x5c4b3b,
      terraceRock: 0x4b5848,
      terraceCap: 0x247a3f,
      treeMode: 'jungle',
      leafColors: [0x15803d, 0x1b7a3d, 0x22c55e, 0x166534],
      canopyColors: [0x14532d, 0x166534, 0x1b8a42, 0x2ea84f, 0x4d9e36],
      bushColors: [0x15803d, 0x166534, 0x228b22, 0x3a9d23],
      grassColors: [0x228b22, 0x2d9b4f, 0x4ea832, 0x15803d],
      flowerColors: [0xff4d6d, 0xffbe0b, 0xff7b00, 0xe879f9, 0x38bdf8],
      rockColors: [0x5c6760, 0x6b7280, 0x4b5563, 0x526b54],
      flagColors: [0xffe66d, 0x22c55e, 0xff7b00, 0x38bdf8],
      lampBulb: 0xffbe0b,
      lampPole: 0x5c3d28,
      awningA: 0x16a34a,
      awningB: 0xffe66d,
      biomeBillboard: { title: 'JUNGLE RUSH', subtitle: 'WILD CANOPY CUP', bgA: '#14532d', bgB: '#16a34a', accent: '#facc15', icon: '🌴' },
      vistaType: 'jungle'
    },
    desert: {
      bermTop: 0xd99b52,
      bermSide: 0xb55d32,
      terraceRock: 0xb55d32,
      terraceCap: 0xd98a45,
      treeMode: 'desert',
      leafColors: [0x3b8c47, 0x4d9950, 0x2f7a3c],
      canopyColors: [0x6b8e23, 0x557a2e, 0x809c35],
      bushColors: [0x6b8e23, 0x8b9b3e, 0x9b8c3b, 0x5c7a29],
      grassColors: [0xc2a83e, 0x9b9e38, 0xb59438, 0x7c8c35],
      flowerColors: [0xff7b00, 0xffd166, 0xff4d6d, 0xfef08a],
      rockColors: [0xc96535, 0xb8522a, 0xd98245, 0xa84824],
      flagColors: [0xff7b00, 0xffd166, 0xe63946, 0x00b8d9],
      lampBulb: 0xffd166,
      lampPole: 0x7c2d12,
      awningA: 0xe76f51,
      awningB: 0xfefae0,
      biomeBillboard: { title: 'CANYON GP', subtitle: 'DESERT NITRO TOUR', bgA: '#9a3412', bgB: '#ea580c', accent: '#fde047', icon: '⚡' },
      vistaType: 'desert'
    },
    snow: {
      bermTop: 0xf1f5f9,
      bermSide: 0x93c5fd,
      terraceRock: 0x64748b,
      terraceCap: 0xf8fafc,
      treeMode: 'snow',
      leafColors: [0x16533e, 0x1e6045, 0x134e4a, 0x1f6e52],
      canopyColors: [0x16533e, 0x1e6045, 0x0f766e],
      bushColors: [0x1e6045, 0x3b8269, 0xdbeafe, 0x60a5fa],
      grassColors: [0xcfe8ff, 0x93c5fd, 0x38bdf8, 0xe0f2fe],
      flowerColors: [0x38bdf8, 0x93c5fd, 0xffffff, 0xc084fc, 0x67e8f9],
      rockColors: [0x64748b, 0x94a3b8, 0x7dd3fc, 0xbae6fd],
      flagColors: [0x0ea5e9, 0xffffff, 0xff4d6d, 0xffd166],
      lampBulb: 0xbae6fd,
      lampPole: 0x0369a1,
      awningA: 0x0284c7,
      awningB: 0xffffff,
      biomeBillboard: { title: 'FROST PEAK', subtitle: 'ALPINE ICE CLASSIC', bgA: '#1d4ed8', bgB: '#0ea5e9', accent: '#bae6fd', icon: '❄' },
      vistaType: 'snow'
    },
    volcano: {
      bermTop: 0x3b2f38,
      bermSide: 0x241d26,
      terraceRock: 0x2d2430,
      terraceCap: 0x4a2929,
      treeMode: 'volcano',
      leafColors: [0xff5400, 0xff7b00, 0xdc2626, 0xfacc15],
      canopyColors: [0x3b282b, 0x4a2525, 0x2e2329],
      bushColors: [0x4a2c2a, 0x5c3329, 0x7c2d12, 0x3b262a],
      grassColors: [0x7c2d12, 0x9a3412, 0x57342b, 0xc2410c],
      flowerColors: [0xff5400, 0xff9f1c, 0xffe047, 0xff2a2a],
      rockColors: [0x2a232e, 0x3b3140, 0x1f1924, 0x4a2b2b],
      flagColors: [0xff5400, 0xffe047, 0xdc2626, 0xffffff],
      lampBulb: 0xff7b00,
      lampPole: 0x1f1a24,
      awningA: 0xdc2626,
      awningB: 0xfacc15,
      biomeBillboard: { title: 'MAGMA CUP', subtitle: 'VOLCANIC OVERDRIVE', bgA: '#7f1d1d', bgB: '#ea580c', accent: '#fde047', icon: '🔥' },
      vistaType: 'volcano'
    },
    skyfall: {
      bermTop: 0x38b057,
      bermSide: 0x5c6873,
      terraceRock: 0x4b5563,
      terraceCap: 0x2d8a4e,
      treeMode: 'skyfall',
      leafColors: [0x22c55e, 0x16a34a, 0x38d955, 0x10b981],
      canopyColors: [0x15803d, 0x22c55e, 0x34d399, 0x2d9b4f],
      bushColors: [0x22c55e, 0x10b981, 0x4ade80, 0x16a34a],
      grassColors: [0x4ade80, 0x22c55e, 0x34d399, 0x84cc16],
      flowerColors: [0x38bdf8, 0xffd166, 0xff4d9d, 0xffffff, 0xc084fc],
      rockColors: [0x64748b, 0x52606d, 0x717d8a, 0x4b5563],
      flagColors: [0x00d4ff, 0xff5a36, 0xffd166, 0x38d955],
      lampBulb: 0xe0f2fe,
      lampPole: 0x475569,
      awningA: 0x0ea5e9,
      awningB: 0xffd166,
      biomeBillboard: { title: 'SKYFALL GP', subtitle: 'EXTREME SKY CIRCUIT', bgA: '#0369a1', bgB: '#06b6d4', accent: '#ffd166', icon: '★' },
      vistaType: 'skyfall'
    }
  };

  const SHARED_BILLBOARDS = [
    { title: 'FRONTIER GP', subtitle: 'OFFICIAL ARCADE CUP', bgA: '#1d4ed8', bgB: '#0284c7', accent: '#ffd166', icon: '🏁' },
    { title: 'TURBO JUICE', subtitle: 'MAX BOOST ENERGY!', bgA: '#ea580c', bgB: '#f59e0b', accent: '#fef08a', icon: '⚡' },
    { title: 'APEX TIRES', subtitle: 'ULTRA DRIFT GRIP', bgA: '#111827', bgB: '#374151', accent: '#ff5a36', icon: '◎' },
    { title: 'NITRO COLA', subtitle: 'FEEL THE SPEED!', bgA: '#be123c', bgB: '#ef4444', accent: '#fde047', icon: '★' },
    { title: 'DRIFT KING', subtitle: 'PRO KART TUNING', bgA: '#6d28d9', bgB: '#a855f7', accent: '#38bdf8', icon: '♛' }
  ];

  class TrackEnvironment {
    constructor(raceTrack) {
      this.track = raceTrack;
      this.config = raceTrack.config;
      this.theme = raceTrack.theme || 'beach';
      this.profile = BIOME_PROFILES[this.theme] || BIOME_PROFILES.beach;
      this.quality = raceTrack.quality;
      this.anisotropy = raceTrack.anisotropy;
      this.group = new THREE.Group();
      this.group.name = 'ImmersiveTrackEnvironment';

      // Deterministic PRNG per track
      let seed = 8821;
      for (let i = 0; i < this.config.id.length; i++) {
        seed += this.config.id.charCodeAt(i) * (i + 31);
      }
      this.rand = mulberry32(seed);

      // Animated elements updated cleanly in update(dt)
      this.spectatorHeadsMesh = null;
      this.spectatorBaseData = [];
      this.flagClothMesh = null;
      this.flagBaseData = [];
      this.rotatingBeacons = [];
      this.extraWaterfallTexs = [];
      this.animTime = 0;

      // Scratch objects for zero-GC animation updates
      this._dummy = new THREE.Object3D();

      this._buildAllLayers();
      this.track.group.add(this.group);
    }

    _inProtectedZone(frac, pad = 0.0) {
      const br = this.config.bridgeRange;
      if (br && frac >= br[0] - pad && frac <= br[1] + pad) return 'bridge';
      for (const tr of this.config.tunnelRanges || []) {
        if (frac >= tr.startFrac - pad && frac <= tr.endFrac + pad) return 'tunnel';
      }
      for (const jz of this.track.resolvedJumpZones || this.config.jumpZones || []) {
        if (frac >= jz.rampStart - pad && frac <= jz.landFrac + pad) return 'jump';
      }
      return null;
    }

    _nearBranchOpening(frac, side) {
      const sc = this.config.shortcut;
      if (sc && side === sc.side && frac >= sc.startFrac - 0.025 && frac <= sc.endFrac + 0.025) return true;
      const ar = this.config.altRoute;
      if (ar && side === ar.side && frac >= ar.startFrac - 0.025 && frac <= ar.endFrac + 0.025) return true;
      return false;
    }

    _isSafeSpot(x, z, minClear, ownIdx = -1, ownY = 0) {
      const minSq = minClear * minClear;
      const samples = this.track.samples;
      const N = samples.length;

      for (let i = 0; i < N; i += 2) {
        if (ownIdx >= 0) {
          const idxDiff = Math.min(Math.abs(i - ownIdx), N - Math.abs(i - ownIdx));
          if (idxDiff <= 4) continue;
        }
        const p = samples[i].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        if (dx * dx + dz * dz < minSq) return false;
      }

      // Never overlap shortcuts or alternate routes (extra margin for wide hillside terrace bases)
      const routeMinSq = 13.5 * 13.5;
      for (const s of this.track.shortcutSamples) {
        const dx = x - s.pos.x;
        const dz = z - s.pos.z;
        if (dx * dx + dz * dz < routeMinSq) return false;
      }
      for (const s of this.track.altRouteSamples) {
        const dx = x - s.pos.x;
        const dz = z - s.pos.z;
        if (dx * dx + dz * dz < routeMinSq) return false;
      }
      return true;
    }

    _pick(arr) {
      return arr[Math.floor(this.rand() * arr.length)];
    }

    _buildAllLayers() {
      const decorScale = Math.max(0.5, this.quality.decorScale || 1.0);

      // 1. Sculpted roadside verdant shoulder embankment so Layer 1 props NEVER float on 3D roller coasters!
      this._buildRoadsideEmbankments();

      // 2. Start/Finish Paddock: Grandstands with cheering cartoon spectators, Pit Garages, Control Tower, Tire Walls & Festive Bunting
      this._buildStartFinishPaddock();

      // 3. Layer 1 + Layer 2 Instanced Vegetation, Rocks, Streetlights, Flags & Turn Chevrons
      this._buildTracksideVegetationAndCircuitProps(decorScale);

      // 4. Fictional Sponsor Billboards & Biome Circuit Buildings along Layer 2
      this._buildBillboardsAndBuildings(decorScale);

      // 5. Layer 3 Natural Environment & Panoramic Biome Vistas (Mountains, Waterfalls, Boats, Lighthouse, Caldera, Icebergs)
      this._buildLayer3BiomeVistas(decorScale);
    }

    // Continuous sloped roadside terrace ribbon just outside the guardrails on non-bridge/jump/tunnel segments (1 draw call!)
    _buildRoadsideEmbankments() {
      const samples = this.track.samples;
      const N = samples.length;
      const roadHalf = this.config.roadWidth * 0.5;
      const innerStart = roadHalf + 1.35;
      const shelfOut = roadHalf + 7.2;
      const skirtOut = roadHalf + 11.4;
      const skirtDrop = this.config.isExtreme3D ? 11.5 : 3.2;

      const topPos = [];
      const topIdx = [];
      const sidePos = [];
      const sideIdx = [];
      let topVert = 0;
      let sideVert = 0;

      for (const side of [-1, 1]) {
        for (let i = 0; i < N; i++) {
          const s0 = samples[i];
          const s1 = samples[(i + 1) % N];
          if (this._inProtectedZone(s0.fraction, 0.008) || this._inProtectedZone(s1.fraction, 0.008)) continue;
          if (this._nearBranchOpening(s0.fraction, side) || this._nearBranchOpening(s1.fraction, side)) continue;

          const sr0 = s0.surfaceRight || s0.right;
          const sn0 = s0.surfaceNormal || UP;
          const sr1 = s1.surfaceRight || s1.right;
          const sn1 = s1.surfaceNormal || UP;

          const a0 = s0.pos.clone().addScaledVector(sr0, side * innerStart).addScaledVector(sn0, -0.06);
          const b0 = s0.pos.clone().addScaledVector(sr0, side * shelfOut).addScaledVector(sn0, -0.55);
          const c0 = s0.pos.clone().addScaledVector(sr0, side * skirtOut);
          c0.y = Math.min(b0.y - 2.2, Math.max(-4.5, b0.y - skirtDrop));

          const a1 = s1.pos.clone().addScaledVector(sr1, side * innerStart).addScaledVector(sn1, -0.06);
          const b1 = s1.pos.clone().addScaledVector(sr1, side * shelfOut).addScaledVector(sn1, -0.55);
          const c1 = s1.pos.clone().addScaledVector(sr1, side * skirtOut);
          c1.y = Math.min(b1.y - 2.2, Math.max(-4.5, b1.y - skirtDrop));

          // Top grass/sand/snow shelf
          topPos.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, a1.x, a1.y, a1.z, b1.x, b1.y, b1.z);
          if (side > 0) {
            topIdx.push(topVert, topVert + 2, topVert + 1, topVert + 1, topVert + 2, topVert + 3);
          } else {
            topIdx.push(topVert, topVert + 1, topVert + 2, topVert + 1, topVert + 3, topVert + 2);
          }
          topVert += 4;

          // Sloped earth/cliff embankment skirt
          sidePos.push(b0.x, b0.y, b0.z, c0.x, c0.y, c0.z, b1.x, b1.y, b1.z, c1.x, c1.y, c1.z);
          if (side > 0) {
            sideIdx.push(sideVert, sideVert + 2, sideVert + 1, sideVert + 1, sideVert + 2, sideVert + 3);
          } else {
            sideIdx.push(sideVert, sideVert + 1, sideVert + 2, sideVert + 1, sideVert + 3, sideVert + 2);
          }
          sideVert += 4;
        }
      }

      if (topIdx.length > 0) {
        const gTop = new THREE.BufferGeometry();
        gTop.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
        gTop.setIndex(topIdx);
        gTop.computeVertexNormals();
        const mTop = new THREE.Mesh(
          gTop,
          new THREE.MeshLambertMaterial({ color: toRichColor(this.profile.bermTop), side: THREE.DoubleSide })
        );
        mTop.receiveShadow = this.quality.shadows;
        this.group.add(mTop);
      }

      if (sideIdx.length > 0) {
        const gSide = new THREE.BufferGeometry();
        gSide.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
        gSide.setIndex(sideIdx);
        gSide.computeVertexNormals();
        const mSide = new THREE.Mesh(
          gSide,
          new THREE.MeshPhongMaterial({ color: toRichColor(this.profile.bermSide), flatShading: true, side: THREE.DoubleSide })
        );
        this.group.add(mSide);
      }
    }

    // Tiered Arcade Spectator Grandstand + Terrace Pad + Spectators registered into InstancedBatch
    _createGrandstand(pos, yaw, length, spectatorBodyBatch, spectatorHeadBatch) {
      const stand = new THREE.Group();
      stand.position.copy(pos);
      stand.rotation.y = yaw;

      // Grounding concrete foundation plinth extending downward so it NEVER floats on elevated 3D tracks!
      const plinthH = Math.max(4.5, pos.y + 5.5);
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(length + 2.4, plinthH, 10.6),
        new THREE.MeshLambertMaterial({ color: 0x475569 })
      );
      plinth.position.set(0, -plinthH * 0.5 + 0.3, 0);
      stand.add(plinth);

      // 4 stepped concrete bleacher tiers
      const tierMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
      const seatColors = [this.profile.awningA, 0x1e293b, this.profile.awningA, 0x0ea5e9];
      for (let t = 0; t < 4; t++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(length, 1.05, 1.9), tierMat);
        step.position.set(0, 0.8 + t * 1.15, -2.8 + t * 1.85);
        stand.add(step);

        const bench = new THREE.Mesh(
          new THREE.BoxGeometry(length - 0.6, 0.25, 0.72),
          new THREE.MeshLambertMaterial({ color: seatColors[t % seatColors.length] })
        );
        bench.position.set(0, 1.42 + t * 1.15, -2.7 + t * 1.85);
        stand.add(bench);
      }

      // Back wall & support pillars
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(length + 0.4, 7.6, 0.5),
        new THREE.MeshLambertMaterial({ color: 0x334155 })
      );
      wall.position.set(0, 4.1, 4.1);
      stand.add(wall);

      const postMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      const postCount = 4;
      for (let p = 0; p < postCount; p++) {
        const px = -length * 0.45 + (p / (postCount - 1)) * length * 0.9;
        const rearP = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.8, 6), postMat);
        rearP.position.set(px, 4.6, 3.8);
        const frontP = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 7.6, 6), postMat);
        frontP.position.set(px, 4.0, -3.6);
        stand.add(rearP, frontP);
      }

      // Vibrant striped stadium canopy roof
      const stripeCount = 6;
      const stripeW = (length + 1.4) / stripeCount;
      const matA = new THREE.MeshLambertMaterial({ color: toRichColor(this.profile.awningA) });
      const matB = new THREE.MeshLambertMaterial({ color: toRichColor(this.profile.awningB) });
      for (let s = 0; s < stripeCount; s++) {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(stripeW + 0.02, 0.32, 9.2), s % 2 === 0 ? matA : matB);
        roof.position.set(-(length + 1.4) * 0.5 + stripeW * (s + 0.5), 8.5, 0.3);
        roof.rotation.x = 0.14;
        stand.add(roof);
      }

      // Populate colorful cartoon 3D spectators along the 4 bleacher rows!
      const shirtPalette = [0xff4d6d, 0x00d4ff, 0xffd166, 0x38d955, 0xa855f7, 0xff7b00, 0xffffff, 0xec4899];
      const skinPalette = [0xffd2a6, 0xf1b588, 0xc68642, 0x8d5524, 0xffe0bd];
      stand.updateMatrixWorld(true);
      const localP = new THREE.Vector3();
      const worldP = new THREE.Vector3();

      for (let t = 0; t < 4; t++) {
        const cols = Math.floor(length / 1.45);
        for (let c = 0; c < cols; c++) {
          if (this.rand() > 0.78) continue; // Natural spacing
          const lx = -(length * 0.45) + (c / Math.max(1, cols - 1)) * (length * 0.9) + (this.rand() - 0.5) * 0.25;
          const ly = 1.95 + t * 1.15;
          const lz = -2.65 + t * 1.85;
          localP.set(lx, ly, lz);
          worldP.copy(localP).applyMatrix4(stand.matrixWorld);

          const scaleVar = 0.88 + this.rand() * 0.28;
          const shirtCol = this._pick(shirtPalette);
          const headCol = this.rand() > 0.35 ? this._pick(skinPalette) : this._pick(shirtPalette); // Some wear colorful racing caps!

          spectatorBodyBatch.add(worldP.x, worldP.y, worldP.z, 0, yaw, 0, scaleVar, scaleVar, scaleVar, shirtCol);
          spectatorHeadBatch.add(worldP.x, worldP.y + 0.68 * scaleVar, worldP.z, 0, yaw, 0, scaleVar, scaleVar, scaleVar, headCol);
          this.spectatorBaseData.push({
            x: worldP.x,
            y: worldP.y + 0.68 * scaleVar,
            z: worldP.z,
            yaw,
            s: scaleVar,
            phase: c * 0.42 + t * 0.9 + this.rand() * 1.5
          });
        }
      }

      this.group.add(stand);
    }

    _createPitGarageAndControlTower(pos, yaw) {
      const pad = new THREE.Group();
      pad.position.copy(pos);
      pad.rotation.y = yaw;

      // Grounding foundation pad
      const plinthH = Math.max(4.5, pos.y + 5.5);
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(24, plinthH, 10),
        new THREE.MeshLambertMaterial({ color: 0x475569 })
      );
      plinth.position.set(0, -plinthH * 0.5 + 0.3, 0);
      pad.add(plinth);

      // 3-Bay Pit Garage building
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(16, 4.8, 7.2),
        new THREE.MeshLambertMaterial({ color: 0xf1f5f9 })
      );
      body.position.set(-2.5, 2.6, 0.5);
      pad.add(body);

      const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(16.6, 0.7, 7.8),
        new THREE.MeshLambertMaterial({ color: this.profile.awningA })
      );
      roofTrim.position.set(-2.5, 5.25, 0.5);
      pad.add(roofTrim);

      // 3 Dark garage bay doors + colorful striped awnings
      const doorMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      const awningMat = new THREE.MeshLambertMaterial({ color: this.profile.awningB });
      for (let b = 0; b < 3; b++) {
        const bx = -7.2 + b * 4.7;
        const door = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 0.25), doorMat);
        door.position.set(bx, 1.8, -3.12);
        const awn = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.25, 1.8), b % 2 === 0 ? roofTrim.material : awningMat);
        awn.position.set(bx, 3.8, -3.8);
        awn.rotation.x = 0.28;
        pad.add(door, awn);
      }

      // Race Control & Timing Tower on right end
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 11.2, 5.4),
        new THREE.MeshLambertMaterial({ color: 0xe2e8f0 })
      );
      tower.position.set(8.2, 5.8, 0.4);
      pad.add(tower);

      const glassBand = new THREE.Mesh(
        new THREE.BoxGeometry(5.45, 2.3, 5.65),
        new THREE.MeshPhongMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.35, shininess: 110 })
      );
      glassBand.position.set(8.2, 9.2, 0.4);
      pad.add(glassBand);

      const towerCap = new THREE.Mesh(
        new THREE.BoxGeometry(6.0, 0.8, 6.2),
        new THREE.MeshLambertMaterial({ color: this.profile.awningA })
      );
      towerCap.position.set(8.2, 11.6, 0.4);
      pad.add(towerCap);

      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.14, 3.6, 6),
        new THREE.MeshLambertMaterial({ color: 0xf8fafc })
      );
      antenna.position.set(8.2, 13.6, 0.4);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xff3b30 })
      );
      beacon.position.set(8.2, 15.5, 0.4);
      pad.add(antenna, beacon);

      this.group.add(pad);
    }

    _buildStartFinishPaddock() {
      const roadHalf = this.config.roadWidth * 0.5;
      const specBodyGeo = new THREE.CylinderGeometry(0.24, 0.32, 0.85, 6);
      const specHeadGeo = new THREE.SphereGeometry(0.29, 7, 6);
      const specBodyBatch = new InstancedBatch(specBodyGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }));
      const specHeadBatch = new InstancedBatch(specHeadGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }));

      // 1. Primary Start/Finish Grandstand (Right side right past start line, bleachers & spectators facing road!)
      const gs1Sample = this.track.getSampleAtFraction(0.018);
      const gs1Pos = gs1Sample.pos.clone().addScaledVector(gs1Sample.right, roadHalf + 11.2);
      if (this._isSafeSpot(gs1Pos.x, gs1Pos.z, roadHalf + 6.5, gs1Sample.index, gs1Pos.y)) {
        const yaw = Math.atan2(gs1Sample.right.x, gs1Sample.right.z);
        this._createGrandstand(gs1Pos, yaw, 22, specBodyBatch, specHeadBatch);
      }

      // 2. Pit Garage & Race Control Tower on opposite Left side of Start/Finish straight (bays facing road!)
      const pitSample = this.track.getSampleAtFraction(0.015);
      const pitPos = pitSample.pos.clone().addScaledVector(pitSample.right, -(roadHalf + 11.2));
      if (this._isSafeSpot(pitPos.x, pitPos.z, roadHalf + 6.5, pitSample.index, pitPos.y)) {
        const yaw = Math.atan2(-pitSample.right.x, -pitSample.right.z);
        this._createPitGarageAndControlTower(pitPos, yaw);
      }

      // 3. Second Spectator Grandstand at a scenic mid-track showcase stretch (if clear of bridge/jump/tunnel)
      for (const candFrac of [0.49, 0.54, 0.22, 0.72]) {
        if (this._inProtectedZone(candFrac, 0.04)) continue;
        const s = this.track.getSampleAtFraction(candFrac);
        const side = s.curvature >= 0 ? -1 : 1; // Outside of curve for best vista!
        if (this._nearBranchOpening(candFrac, side)) continue;
        const pos = s.pos.clone().addScaledVector(s.right, side * (roadHalf + 11.8));
        if (this._isSafeSpot(pos.x, pos.z, roadHalf + 7.2, s.index, pos.y)) {
          const yaw = Math.atan2(side * s.right.x, side * s.right.z);
          this._createGrandstand(pos, yaw, 18, specBodyBatch, specHeadBatch);
          break;
        }
      }

      // Build animated cartoon spectators (2 draw calls total for ALL grandstands!)
      specBodyBatch.build(this.group);
      this.spectatorHeadsMesh = specHeadBatch.build(this.group);

      // 4. Red/White Tire-Wall Stacks framing Start/Finish straight!
      const tireGeo = createTireStackGeo();
      const tireBatch = new InstancedBatch(tireGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }));
      for (const f of [0.975, 0.985, 0.994, 0.008, 0.018, 0.028, 0.038]) {
        if (this._inProtectedZone(f, 0.01)) continue;
        const s = this.track.getSampleAtFraction(f);
        const sr = s.surfaceRight || s.right;
        for (const side of [-1, 1]) {
          const p = s.pos.clone().addScaledVector(sr, side * (roadHalf + 2.35));
          const col = Math.round(f * 200) % 2 === 0 ? 0xef4444 : 0xf8fafc;
          tireBatch.add(p.x, p.y - 0.05, p.z, 0, 0, 0, 1, 1, 1, col);
        }
      }
      tireBatch.build(this.group);

      // 5. Festive Overhead Bunting Garland spanning just past Start/Finish!
      for (const bf of [0.032, 0.968]) {
        if (this._inProtectedZone(bf, 0.015)) continue;
        const s = this.track.getSampleAtFraction(bf);
        const sr = s.surfaceRight || s.right;
        const spanW = this.config.roadWidth + 4.4;
        const bunting = new THREE.Group();
        bunting.position.copy(s.pos);
        bunting.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

        const poleMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
        for (const side of [-1, 1]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 9.2, 6), poleMat);
          pole.position.set(side * (spanW * 0.5), 4.6, 0);
          bunting.add(pole);
        }

        const wire = new THREE.Mesh(
          new THREE.BoxGeometry(spanW, 0.1, 0.1),
          new THREE.MeshLambertMaterial({ color: 0x1e293b })
        );
        wire.position.set(0, 8.6, 0);
        bunting.add(wire);

        const flagCount = 11;
        const triGeo = new THREE.ConeGeometry(0.55, 1.15, 3);
        triGeo.rotateX(Math.PI);
        for (let k = 0; k < flagCount; k++) {
          const u = (k + 0.5) / flagCount;
          const fx = (u - 0.5) * (spanW - 1.4);
          const sag = Math.sin(u * Math.PI) * 0.85;
          const tri = new THREE.Mesh(
            triGeo,
            new THREE.MeshLambertMaterial({ color: this.profile.flagColors[k % this.profile.flagColors.length] })
          );
          tri.position.set(fx, 8.15 - sag, 0);
          bunting.add(tri);
        }
        this.group.add(bunting);
      }
    }

    // Core 3-Layer Trackside Instanced Vegetation, Rocks, Lamps, Flags & Directional Turn Chevrons!
    _buildTracksideVegetationAndCircuitProps(decorScale) {
      const samples = this.track.samples;
      const N = samples.length;
      const roadHalf = this.config.roadWidth * 0.5;
      const isExtreme = Boolean(this.config.isExtreme3D);
      const shadows = Boolean(this.quality.shadows);

      // Prepare InstancedBatches (ALL vegetation + props in ~18 draw calls!)
      const palmParts = createCurvedPalmTrunkGeo();
      const palmTrunkBatch = new InstancedBatch(palmParts.geo, new THREE.MeshLambertMaterial({ color: toRichColor(0x8d5524) }), shadows);
      const palmCrownBatch = new InstancedBatch(createPalmCrownGeo(palmParts.crownOffset), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), shadows);

      const broadTrunkBatch = new InstancedBatch(createBroadleafTrunkGeo(), new THREE.MeshLambertMaterial({ color: toRichColor(0x5c3a1e) }), shadows);
      const broadCrownBatch = new InstancedBatch(createBroadleafCrownGeo(), new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 14 }), shadows);

      const pineTrunkBatch = new InstancedBatch(createPineTrunkGeo(), new THREE.MeshLambertMaterial({ color: toRichColor(0x52311a) }), shadows);
      const pineLeafBatch = new InstancedBatch(createPineFoliageGeo(), new THREE.MeshLambertMaterial({ color: 0xffffff }), shadows);
      const pineSnowBatch = new InstancedBatch(createPineSnowCapGeo(), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));

      const cactusBatch = new InstancedBatch(createCactusGeo(), new THREE.MeshLambertMaterial({ color: 0xffffff }), shadows);
      const isNightEnv = Boolean(this.track.timeProfile?.isNight);
      const isSunsetEnv = this.track.timeProfile?.id === 'sunset';
      const volcanoCrystalBatch = new InstancedBatch(
        new THREE.ConeGeometry(0.95, 4.6, 5),
        new THREE.MeshPhongMaterial({ color: 0xffffff, emissive: 0xff4500, emissiveIntensity: isNightEnv ? 1.25 : 0.50, flatShading: true })
      );

      const bushBatch = new InstancedBatch(createBushClusterGeo(), new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 10 }));
      const grassBatch = new InstancedBatch(createGrassTuftGeo(), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      const flowerBatch = new InstancedBatch(createFlowerBlossomGeo(), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      const fernBatch = new InstancedBatch(createTropicalFernGeo(), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
      const rockBatch = new InstancedBatch(new THREE.DodecahedronGeometry(1.0, 0), new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 12 }));

      // Grounding rocky hillside terraces for Layer 2 trees on elevated 3D tracks!
      const terraceRockGeo = new THREE.CylinderGeometry(3.8, 6.8, 1.0, 7);
      terraceRockGeo.translate(0, -0.5, 0);
      const terraceRockBatch = new InstancedBatch(terraceRockGeo, new THREE.MeshPhongMaterial({ color: toRichColor(this.profile.terraceRock), flatShading: true }));
      const terraceCapGeo = new THREE.CylinderGeometry(4.0, 4.3, 1.2, 7);
      terraceCapGeo.translate(0, 0.25, 0);
      const terraceCapBatch = new InstancedBatch(terraceCapGeo, new THREE.MeshLambertMaterial({ color: toRichColor(this.profile.terraceCap) }));

      // Circuit Infrastructure InstancedBatches (with Night/Sunset Glowing Streetlamp Halos & Road Light Pools!)
      const lampPoleBatch = new InstancedBatch(createLampPostGeo(), new THREE.MeshLambertMaterial({ color: toRichColor(this.profile.lampPole) }));
      const lampBulbBatch = new InstancedBatch(createLampBulbGeo(), new THREE.MeshBasicMaterial({ color: this.profile.lampBulb }));
      const lampHaloGeo = new THREE.SphereGeometry(isNightEnv ? 1.55 : 1.05, 8, 6);
      lampHaloGeo.translate(0, 6.32, 1.85);
      const lampHaloBatch = new InstancedBatch(
        lampHaloGeo,
        new THREE.MeshBasicMaterial({
          color: this.profile.lampBulb,
          transparent: true,
          opacity: isNightEnv ? 0.34 : 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const lampPoolGeo = new THREE.CircleGeometry(isNightEnv ? 6.2 : 4.2, 12);
      lampPoolGeo.rotateX(-Math.PI / 2);
      lampPoolGeo.translate(0, 0.14, 2.6);
      const lampPoolBatch = new InstancedBatch(
        lampPoolGeo,
        new THREE.MeshBasicMaterial({
          color: this.profile.lampBulb,
          transparent: true,
          opacity: isNightEnv ? 0.22 : 0.08,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const flagPoleBatch = new InstancedBatch(createFlagPoleGeo(), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
      const flagClothBatch = new InstancedBatch(createFlagClothGeo(), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }));

      // Directional Turn Chevron InstancedBatches (Left & Right textures)
      const chevronPostGeo = new THREE.CylinderGeometry(0.11, 0.13, 2.7, 5);
      chevronPostGeo.translate(0, 1.35, 0);
      const chevronPostBatch = new InstancedBatch(chevronPostGeo, new THREE.MeshLambertMaterial({ color: 0x334155 }));
      const chevronBoardGeo = new THREE.BoxGeometry(2.8, 1.45, 0.16);
      const chevronRightMat = new THREE.MeshBasicMaterial({ map: createChevronTexture(true, this.theme, this.anisotropy) });
      const chevronLeftMat = new THREE.MeshBasicMaterial({ map: createChevronTexture(false, this.theme, this.anisotropy) });
      const chevronRightBatch = new InstancedBatch(chevronBoardGeo, chevronRightMat);
      const chevronLeftBatch = new InstancedBatch(chevronBoardGeo, chevronLeftMat);

      const spawnTreeAt = (x, y, z, scale) => {
        const yaw = this.rand() * Math.PI * 2;
        const leanX = (this.rand() - 0.5) * 0.12;
        const leanZ = (this.rand() - 0.5) * 0.12;
        const mode = this.profile.treeMode;

        if (mode === 'tropical') {
          if (this.rand() < 0.62) {
            palmTrunkBatch.add(x, y, z, leanX, yaw, leanZ, scale, scale * (0.9 + this.rand() * 0.32), scale);
            palmCrownBatch.add(x, y, z, leanX, yaw, leanZ, scale, scale * (0.9 + this.rand() * 0.32), scale, this._pick(this.profile.leafColors));
          } else {
            const s = scale * (0.8 + this.rand() * 0.42);
            broadTrunkBatch.add(x, y, z, leanX * 0.5, yaw, leanZ * 0.5, s, s, s);
            broadCrownBatch.add(x, y, z, leanX * 0.5, yaw, leanZ * 0.5, s, s, s, this._pick(this.profile.canopyColors));
          }
        } else if (mode === 'jungle') {
          const r = this.rand();
          if (r < 0.66) {
            const s = scale * (0.85 + this.rand() * 0.55);
            broadTrunkBatch.add(x, y, z, leanX * 0.5, yaw, leanZ * 0.5, s, s * (0.95 + this.rand() * 0.3), s);
            broadCrownBatch.add(x, y, z, leanX * 0.5, yaw, leanZ * 0.5, s, s * (0.95 + this.rand() * 0.3), s, this._pick(this.profile.canopyColors));
          } else {
            const s = scale * (0.9 + this.rand() * 0.35);
            palmTrunkBatch.add(x, y, z, leanX, yaw, leanZ, s, s, s);
            palmCrownBatch.add(x, y, z, leanX, yaw, leanZ, s, s, s, this._pick(this.profile.leafColors));
          }
        } else if (mode === 'desert') {
          if (this.rand() < 0.72) {
            const s = scale * (0.85 + this.rand() * 0.55);
            cactusBatch.add(x, y, z, leanX * 0.3, yaw, leanZ * 0.3, s, s, s, this._pick(this.profile.leafColors));
          } else {
            // Desert oasis scrub / dry tree
            const s = scale * (0.65 + this.rand() * 0.32);
            broadTrunkBatch.add(x, y, z, leanX, yaw, leanZ, s, s * 0.75, s);
            broadCrownBatch.add(x, y, z, leanX, yaw, leanZ, s, s * 0.6, s, this._pick(this.profile.canopyColors));
          }
        } else if (mode === 'snow') {
          const s = scale * (0.82 + this.rand() * 0.55);
          pineTrunkBatch.add(x, y, z, leanX * 0.3, yaw, leanZ * 0.3, s, s, s);
          pineLeafBatch.add(x, y, z, leanX * 0.3, yaw, leanZ * 0.3, s, s, s, this._pick(this.profile.leafColors));
          pineSnowBatch.add(x, y, z, leanX * 0.3, yaw, leanZ * 0.3, s, s, s);
        } else if (mode === 'volcano') {
          if (this.rand() < 0.55) {
            const s = scale * (0.85 + this.rand() * 0.65);
            volcanoCrystalBatch.add(x, y + 2.1 * s, z, leanX * 1.4, yaw, leanZ * 1.4, s, s, s, this._pick(this.profile.leafColors));
          } else {
            const s = scale * (0.78 + this.rand() * 0.42);
            broadTrunkBatch.add(x, y, z, leanX, yaw, leanZ, s, s * 0.9, s);
            broadCrownBatch.add(x, y, z, leanX, yaw, leanZ, s * 0.85, s * 0.65, s * 0.85, this._pick(this.profile.canopyColors));
          }
        } else {
          // Skyfall: lush mix of tropical palms, broadleaf & alpine evergreens!
          const r = this.rand();
          if (r < 0.42) {
            palmTrunkBatch.add(x, y, z, leanX, yaw, leanZ, scale, scale, scale);
            palmCrownBatch.add(x, y, z, leanX, yaw, leanZ, scale, scale, scale, this._pick(this.profile.leafColors));
          } else if (r < 0.76) {
            const s = scale * (0.85 + this.rand() * 0.45);
            broadTrunkBatch.add(x, y, z, leanX * 0.4, yaw, leanZ * 0.4, s, s, s);
            broadCrownBatch.add(x, y, z, leanX * 0.4, yaw, leanZ * 0.4, s, s, s, this._pick(this.profile.canopyColors));
          } else {
            const s = scale * (0.8 + this.rand() * 0.45);
            pineTrunkBatch.add(x, y, z, leanX * 0.3, yaw, leanZ * 0.3, s, s, s);
            pineLeafBatch.add(x, y, z, leanX * 0.3, yaw, leanZ * 0.3, s, s, s, this._pick(this.profile.leafColors));
          }
        }
      };

      // ---- LAYER 1: Dense Roadside Grass, Colorful Flowers, Bushes, Small Rocks, Lamps, Flags & Chevrons ----
      const l1Step = decorScale < 0.75 ? 2 : 1;
      for (let i = 0; i < N; i += l1Step) {
        const s = samples[i];
        const sr = s.surfaceRight || s.right;
        const sn = s.surfaceNormal || UP;
        const zone = this._inProtectedZone(s.fraction, 0.006);
        const roadYaw = Math.atan2(-s.tangent.x, -s.tangent.z);

        // On bridges: mount stylish streetlights & fluttering racing flags directly on bridge side rails!
        if (zone === 'bridge') {
          if (i % 7 === 0) {
            for (const side of [-1, 1]) {
              const p = s.pos.clone().addScaledVector(sr, side * (roadHalf + 1.45));
              const facingIn = Math.atan2(-side * s.right.x, -side * s.right.z);
              lampPoleBatch.add(p.x, p.y - 0.1, p.z, 0, facingIn, 0, 0.92, 0.92, 0.92);
              lampBulbBatch.add(p.x, p.y - 0.1, p.z, 0, facingIn, 0, 0.92, 0.92, 0.92);
              if (isNightEnv || isSunsetEnv) {
                lampHaloBatch.add(p.x, p.y - 0.1, p.z, 0, facingIn, 0, 0.92, 0.92, 0.92);
                lampPoolBatch.add(p.x, p.y, p.z, 0, facingIn, 0, 0.92, 1, 0.92);
              }
            }
          } else if (i % 7 === 3) {
            for (const side of [-1, 1]) {
              const p = s.pos.clone().addScaledVector(sr, side * (roadHalf + 1.55));
              const fyaw = roadYaw + (side > 0 ? 0.35 : -0.35);
              const fCol = this._pick(this.profile.flagColors);
              flagPoleBatch.add(p.x, p.y - 0.1, p.z, 0, fyaw, 0, 0.85, 0.85, 0.85);
              flagClothBatch.add(p.x, p.y - 0.1, p.z, 0, fyaw, 0, 0.85, 0.85, 0.85, fCol);
              this.flagBaseData.push({ x: p.x, y: p.y - 0.1, z: p.z, yaw: fyaw, s: 0.85, phase: i * 0.4 + side });
            }
          }
          continue;
        }

        if (zone === 'tunnel' || zone === 'jump') continue;

        for (const side of [-1, 1]) {
          if (this._nearBranchOpening(s.fraction, side)) continue;

          // Keep inside of sharp corners low so sightlines are ALWAYS crystal clear!
          const isInsideSharpTurn = Math.abs(s.curvature) > 0.08 && ((s.curvature > 0 && side > 0) || (s.curvature < 0 && side < 0));
          const isOutsideSharpTurn = Math.abs(s.curvature) > 0.095 && !isInsideSharpTurn;

          // 1A. Dense Grass Tufts along the immediate roadside terrace
          if (this.rand() < 0.86) {
            const gOff = roadHalf + 2.1 + this.rand() * 3.8;
            const gp = s.pos.clone().addScaledVector(sr, side * gOff).addScaledVector(sn, -0.25);
            const gs = 0.7 + this.rand() * 0.75;
            grassBatch.add(gp.x, gp.y, gp.z, 0, this.rand() * Math.PI * 2, 0, gs, gs * (0.75 + this.rand() * 0.5), gs, this._pick(this.profile.grassColors));
          }

          // 1B. Colorful Flower Clusters nestled in the roadside grass
          if (this.rand() < 0.56) {
            const fOff = roadHalf + 2.2 + this.rand() * 3.6;
            const fp = s.pos.clone().addScaledVector(sr, side * fOff).addScaledVector(sn, -0.22);
            const fs = 0.75 + this.rand() * 0.55;
            flowerBatch.add(fp.x, fp.y, fp.z, 0, this.rand() * Math.PI * 2, 0, fs, fs, fs, this._pick(this.profile.flowerColors));
          }

          // 1C. Lush Roadside Bushes & Tropical Ferns (clustered organically!)
          if (this.rand() < 0.46) {
            const bOff = roadHalf + 3.2 + this.rand() * 3.3;
            const bp = s.pos.clone().addScaledVector(sr, side * bOff).addScaledVector(sn, -0.35);
            const maxBScale = isInsideSharpTurn ? 0.78 : 1.32;
            const bs = 0.62 + this.rand() * (maxBScale - 0.62);
            if (this.rand() < 0.68) {
              bushBatch.add(bp.x, bp.y, bp.z, 0, this.rand() * Math.PI * 2, 0, bs * 1.1, bs * 0.88, bs, this._pick(this.profile.bushColors));
            } else {
              fernBatch.add(bp.x, bp.y + 0.08, bp.z, 0, this.rand() * Math.PI * 2, 0, bs * 1.15, bs, bs * 1.15, this._pick(this.profile.leafColors));
            }
          }

          // 1D. Small Decorative Roadside Rocks
          if (this.rand() < 0.28) {
            const rOff = roadHalf + 2.6 + this.rand() * 3.8;
            const rp = s.pos.clone().addScaledVector(sr, side * rOff).addScaledVector(sn, -0.3);
            const rs = 0.45 + this.rand() * 0.75;
            rockBatch.add(rp.x, rp.y + rs * 0.25, rp.z, this.rand() * 2, this.rand() * 3, this.rand() * 2, rs * 1.25, rs * 0.72, rs, this._pick(this.profile.rockColors));
          }

          // 1E. Bold High-Visibility Chevron Directional Turn Arrows on OUTSIDE of sharp turns!
          if (isOutsideSharpTurn && i % 4 === 0) {
            const cOff = roadHalf + 2.35;
            const cp = s.pos.clone().addScaledVector(sr, side * cOff).addScaledVector(sn, -0.05);
            // Angle slightly toward approaching cars!
            const signYaw = roadYaw + (side > 0 ? -0.22 : 0.22);
            chevronPostBatch.add(cp.x, cp.y, cp.z, 0, signYaw, 0, 1, 1, 1);
            const boardPos = cp.clone().addScaledVector(UP, 2.25);
            if (s.curvature > 0) {
              chevronRightBatch.add(boardPos.x, boardPos.y, boardPos.z, 0, signYaw, 0, 1, 1, 1);
            } else {
              chevronLeftBatch.add(boardPos.x, boardPos.y, boardPos.z, 0, signYaw, 0, 1, 1, 1);
            }
          }

          // 1F. Periodic Trackside Streetlights (alternating left/right for sleek arcade flow!)
          if (i % 14 === (side > 0 ? 0 : 7)) {
            const lOff = roadHalf + 2.45;
            const lp = s.pos.clone().addScaledVector(sr, side * lOff).addScaledVector(sn, -0.1);
            const facingIn = Math.atan2(-side * s.right.x, -side * s.right.z);
            lampPoleBatch.add(lp.x, lp.y, lp.z, 0, facingIn, 0, 1, 1, 1);
            lampBulbBatch.add(lp.x, lp.y, lp.z, 0, facingIn, 0, 1, 1, 1);
            if (isNightEnv || isSunsetEnv) {
              lampHaloBatch.add(lp.x, lp.y, lp.z, 0, facingIn, 0, 1, 1, 1);
              lampPoolBatch.add(lp.x, lp.y + 0.08, lp.z, 0, facingIn, 0, 1, 1, 1);
            }
          }

          // 1G. Colorful Waving Racing Flags around Start/Finish & key scenic stretches
          if ((s.fraction < 0.08 || s.fraction > 0.92 || i % 20 === 4) && i % 5 === 0) {
            const flOff = roadHalf + 2.95;
            const flp = s.pos.clone().addScaledVector(sr, side * flOff).addScaledVector(sn, -0.15);
            const fyaw = roadYaw + (side > 0 ? 0.4 : -0.4);
            const fCol = this._pick(this.profile.flagColors);
            flagPoleBatch.add(flp.x, flp.y, flp.z, 0, fyaw, 0, 1, 1, 1);
            flagClothBatch.add(flp.x, flp.y, flp.z, 0, fyaw, 0, 1, 1, 1, fCol);
            this.flagBaseData.push({ x: flp.x, y: flp.y, z: flp.z, yaw: fyaw, s: 1, phase: i * 0.55 + side * 1.2 });
          }
        }
      }

      // ---- LAYER 2: Dense, Clustered Multi-Species Tree Groves & Boulders Lining Both Sides! ----
      const l2Step = decorScale < 0.7 ? 3 : 2;
      const minClearL2 = roadHalf + 6.4;

      for (let i = 0; i < N; i += l2Step) {
        const s = samples[i];
        const zone = this._inProtectedZone(s.fraction, 0.012);
        if (zone === 'bridge' || zone === 'jump') continue;

        for (const side of [-1, 1]) {
          // Leave clean space around Start/Finish grandstand & pit garage
          if (s.fraction < 0.048 || s.fraction > 0.962) {
            if (this.rand() < 0.76) continue;
          }
          if (this.rand() > 0.90) continue;

          // Pick organic distance from road (close mid-ground + outer grove depth); _isSafeSpot ensures shortcuts/altRoutes stay 100% clear!
          const offset = roadHalf + 7.6 + this.rand() * 20.0;
          const cx = s.pos.x + s.right.x * side * offset;
          const cz = s.pos.z + s.right.z * side * offset;
          if (!this._isSafeSpot(cx, cz, minClearL2, i, s.pos.y)) continue;

          // Determine grounded terrace height so groves frame elevated 3D roads organically!
          let groundY = Math.max(-0.2, s.pos.y - 0.55);
          if (isExtreme) {
            const targetY = Math.max(0.2, s.pos.y - 1.2 + (this.rand() - 0.42) * 4.2);
            const hCol = targetY + 5.0;
            const tRad = 1.15 + this.rand() * 0.7;
            terraceRockBatch.add(cx, targetY, cz, 0, this.rand() * Math.PI * 2, 0, tRad, hCol, tRad);
            terraceCapBatch.add(cx, targetY, cz, 0, this.rand() * Math.PI * 2, 0, tRad, 1.0, tRad);
            groundY = targetY + 0.55;
          }

          // Spawn an organic CLUSTER of 2–3 varied trees (large + medium/small) + base bushes/ferns/boulder!
          const clusterCount = 2 + (this.rand() < 0.45 ? 1 : 0);
          for (let c = 0; c < clusterCount; c++) {
            const ang = this.rand() * Math.PI * 2;
            const rad = c === 0 ? 0 : (1.7 + this.rand() * 2.5);
            const tx = cx + Math.cos(ang) * rad;
            const tz = cz + Math.sin(ang) * rad;
            if (c > 0 && !this._isSafeSpot(tx, tz, minClearL2 - 0.6, i, groundY)) continue;

            const tScale = c === 0 ? (0.98 + this.rand() * 0.58) : (0.58 + this.rand() * 0.46);
            spawnTreeAt(tx, groundY, tz, tScale);
          }

          // Understory bushes, tropical ferns & decorative boulders anchoring the grove!
          for (let u = 0; u < 2; u++) {
            const a = this.rand() * Math.PI * 2;
            const r = 1.4 + this.rand() * 2.6;
            const ux = cx + Math.cos(a) * r;
            const uz = cz + Math.sin(a) * r;
            if (this.rand() < 0.55) {
              const bs = 0.85 + this.rand() * 0.85;
              bushBatch.add(ux, groundY, uz, 0, this.rand() * 6.28, 0, bs * 1.15, bs * 0.85, bs, this._pick(this.profile.bushColors));
            } else if (this.rand() < 0.6) {
              const fs = 0.9 + this.rand() * 0.7;
              fernBatch.add(ux, groundY + 0.1, uz, 0, this.rand() * 6.28, 0, fs, fs, fs, this._pick(this.profile.leafColors));
            } else {
              const rs = 1.1 + this.rand() * 1.45;
              rockBatch.add(ux, groundY + rs * 0.35, uz, this.rand() * 2, this.rand() * 3, this.rand() * 2, rs * 1.2, rs * 0.85, rs, this._pick(this.profile.rockColors));
            }
          }
        }
      }

      // ---- LAYER 2B: Outer Hillside Forest Blanket (clothes rolling hills & outer ridges in lush trees & boulders!) ----
      const l2bStep = decorScale < 0.7 ? 5 : 3;
      const minClearL2B = roadHalf + 18.0;
      for (let i = 0; i < N; i += l2bStep) {
        const s = samples[i];
        const zone = this._inProtectedZone(s.fraction, 0.015);
        if (zone === 'bridge') continue;
        for (const side of [-1, 1]) {
          if (this.rand() > 0.75) continue;
          const offset = roadHalf + 26.0 + this.rand() * 26.0;
          const bx = s.pos.x + s.right.x * side * offset;
          const bz = s.pos.z + s.right.z * side * offset;
          if (!this._isSafeSpot(bx, bz, minClearL2B, i, s.pos.y)) continue;

          const hillY = isExtreme
            ? Math.max(4.0, s.pos.y + (this.rand() - 0.35) * 14.0)
            : Math.max(0.5, s.pos.y + this.rand() * 3.5);
          if (isExtreme) {
            const tRad = 1.6 + this.rand() * 1.1;
            terraceRockBatch.add(bx, hillY, bz, 0, this.rand() * 6.28, 0, tRad, hillY + 6.0, tRad);
            terraceCapBatch.add(bx, hillY, bz, 0, this.rand() * 6.28, 0, tRad, 1.4, tRad);
          }
          const tScale = 1.15 + this.rand() * 0.75;
          spawnTreeAt(bx, hillY + (isExtreme ? 0.8 : 0), bz, tScale);
          if (this.rand() < 0.65) {
            const rs = 2.0 + this.rand() * 2.4;
            rockBatch.add(bx + (this.rand() - 0.5) * 5, hillY + rs * 0.35, bz + (this.rand() - 0.5) * 5, this.rand() * 2, this.rand() * 3, this.rand() * 2, rs * 1.2, rs * 0.85, rs, this._pick(this.profile.rockColors));
          }
        }
      }

      // Build all InstancedMeshes!
      palmTrunkBatch.build(this.group);
      palmCrownBatch.build(this.group);
      broadTrunkBatch.build(this.group);
      broadCrownBatch.build(this.group);
      pineTrunkBatch.build(this.group);
      pineLeafBatch.build(this.group);
      if (this.theme === 'snow') pineSnowBatch.build(this.group);
      else { pineSnowBatch.geometry.dispose(); pineSnowBatch.material.dispose(); }
      cactusBatch.build(this.group);
      volcanoCrystalBatch.build(this.group);
      bushBatch.build(this.group);
      grassBatch.build(this.group);
      flowerBatch.build(this.group);
      fernBatch.build(this.group);
      rockBatch.build(this.group);
      terraceRockBatch.build(this.group);
      terraceCapBatch.build(this.group);
      lampPoleBatch.build(this.group);
      lampBulbBatch.build(this.group);
      lampHaloBatch.build(this.group);
      lampPoolBatch.build(this.group);
      flagPoleBatch.build(this.group);
      this.flagClothMesh = flagClothBatch.build(this.group);
      chevronPostBatch.build(this.group);
      chevronRightBatch.build(this.group);
      chevronLeftBatch.build(this.group);
    }

    // Layer 2 Fictional Sponsor Billboards & Biome-Themed Circuit Buildings / Facilities
    _buildBillboardsAndBuildings(decorScale) {
      const roadHalf = this.config.roadWidth * 0.5;
      const billboardSpecs = [this.profile.biomeBillboard, ...SHARED_BILLBOARDS];
      const boardMats = billboardSpecs.map((spec) => new THREE.MeshBasicMaterial({
        map: createBillboardTexture(spec, this.anisotropy)
      }));
      const frameMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      const legMat = new THREE.MeshLambertMaterial({ color: 0x64748b });

      // Place 8–10 eye-catching billboards around key stretches, angled toward approaching racers!
      const bbCount = decorScale < 0.7 ? 6 : 9;
      for (let b = 0; b < bbCount; b++) {
        const frac = (0.075 + b * (0.86 / bbCount)) % 1;
        if (this._inProtectedZone(frac, 0.02)) continue;
        const s = this.track.getSampleAtFraction(frac);
        // Prefer outside of curve so billboard is super visible on approach!
        const side = Math.abs(s.curvature) > 0.04 ? (s.curvature > 0 ? -1 : 1) : (b % 2 === 0 ? 1 : -1);
        if (this._nearBranchOpening(frac, side)) continue;

        const offset = roadHalf + 6.4;
        const pos = s.pos.clone().addScaledVector(s.right, side * offset);
        if (!this._isSafeSpot(pos.x, pos.z, roadHalf + 4.2, s.index, pos.y)) continue;

        const bb = new THREE.Group();
        bb.position.copy(pos);
        // Angle toward incoming driver (road tangent reversed + angled 28 deg toward road)
        const roadYaw = Math.atan2(-s.tangent.x, -s.tangent.z);
        bb.rotation.y = roadYaw + (side > 0 ? -0.42 : 0.42);

        // Twin support legs extending down into terrace/ground
        const legH = Math.max(4.8, pos.y > 6 ? 9.0 : 4.8);
        for (const lx of [-3.6, 3.6]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, legH, 6), legMat);
          leg.position.set(lx, 3.2 - legH * 0.5 + 1.8, 0);
          bb.add(leg);
        }

        const backFrame = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.9, 0.45), frameMat);
        backFrame.position.set(0, 5.2, 0);
        bb.add(backFrame);

        const face = new THREE.Mesh(
          new THREE.PlaneGeometry(9.0, 4.4),
          boardMats[b % boardMats.length]
        );
        face.position.set(0, 5.2, 0.25);
        bb.add(face);

        // Dual arcade top spotlight hoods
        for (const sx of [-2.4, 2.4]) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
          lamp.position.set(sx, 7.75, 0.45);
          bb.add(lamp);
        }

        this.group.add(bb);
      }

      // Biome-themed Small Circuit Buildings & Props along Layer 2 (Tiki Huts, Watchtowers, Ski Chalets, etc.)
      const buildingFracs = [0.15, 0.34, 0.62, 0.81];
      for (let idx = 0; idx < buildingFracs.length; idx++) {
        const f = buildingFracs[idx];
        if (this._inProtectedZone(f, 0.025)) continue;
        const s = this.track.getSampleAtFraction(f);
        const side = idx % 2 === 0 ? -1 : 1;
        if (this._nearBranchOpening(f, side)) continue;
        const pos = s.pos.clone().addScaledVector(s.right, side * (roadHalf + 13.5));
        if (!this._isSafeSpot(pos.x, pos.z, roadHalf + 8.0, s.index, pos.y)) continue;

        const yaw = Math.atan2(side * s.right.x, side * s.right.z);
        this._createBiomeBuilding(pos, yaw, idx);
      }

      // Hanging decorative vines on Jungle & Skyfall tunnel/shortcut portals!
      if (this.theme === 'jungle' || this.theme === 'skyfall') {
        const vineMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });
        const vineGeo = new THREE.CylinderGeometry(0.12, 0.06, 3.8, 5);
        for (const tr of this.config.tunnelRanges || []) {
          for (const endF of [tr.startFrac, tr.endFrac]) {
            const s = this.track.getSampleAtFraction(endF);
            const g = new THREE.Group();
            g.position.copy(s.pos);
            g.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
            for (let v = -3; v <= 3; v++) {
              const vine = new THREE.Mesh(vineGeo, vineMat);
              const drop = 1.6 + Math.abs(v) * 0.45;
              vine.position.set(v * 2.1, 8.6 - drop * 0.4, 0);
              vine.scale.y = 0.6 + (Math.abs(v) % 3) * 0.35;
              g.add(vine);
            }
            this.group.add(g);
          }
        }
      }
    }

    _createBiomeBuilding(pos, yaw, variant) {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.rotation.y = yaw;

      // Grounding rocky/concrete plinth so it NEVER floats on 3D hills
      const plinthH = Math.max(4.0, pos.y + 5.0);
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(5.6, 7.2, plinthH, 7),
        new THREE.MeshPhongMaterial({ color: this.profile.terraceRock, flatShading: true })
      );
      plinth.position.y = -plinthH * 0.5 + 0.25;
      g.add(plinth);

      if (this.theme === 'beach') {
        // Tropical Tiki Beach Hut + Surfboards + Colorful Beach Umbrella!
        const postMat = new THREE.MeshLambertMaterial({ color: 0x8d5524 });
        for (const px of [-2.3, 2.3]) {
          for (const pz of [-2.0, 2.0]) {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 6), postMat);
            p.position.set(px, 1.8, pz);
            g.add(p);
          }
        }
        const counter = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.35, 2.2), new THREE.MeshLambertMaterial({ color: 0xc98a4b }));
        counter.position.set(0, 0.85, -0.4);
        const thatch = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.8, 8), new THREE.MeshPhongMaterial({ color: 0xe6b85c, flatShading: true }));
        thatch.position.set(0, 4.7, 0);
        g.add(counter, thatch);

        // Colorful leaning surfboards beside hut
        const surfColors = [0xff5a36, 0x00d4ff, 0xffd166];
        for (let k = 0; k < 2; k++) {
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 2.6, 0.14),
            new THREE.MeshLambertMaterial({ color: surfColors[(variant + k) % surfColors.length] })
          );
          board.position.set(3.2 + k * 0.9, 1.35, -1.0);
          board.rotation.z = 0.18;
          g.add(board);
        }
      } else if (this.theme === 'jungle') {
        // Elevated Wooden Jungle Marshal Watchtower + Mossy Totem
        const woodMat = new THREE.MeshLambertMaterial({ color: 0x6f4518 });
        for (const px of [-2.0, 2.0]) {
          for (const pz of [-2.0, 2.0]) {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7.2, 6), woodMat);
            p.position.set(px, 3.6, pz);
            g.add(p);
          }
        }
        const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 5.2), woodMat);
        deck.position.y = 4.6;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.6, 4), new THREE.MeshLambertMaterial({ color: 0x2d6a4f }));
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 8.2;
        g.add(deck, roof);
      } else if (this.theme === 'desert') {
        // Adobe Canyon Outpost + Wooden Water Tower
        const adobe = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.8, 5.2), new THREE.MeshLambertMaterial({ color: 0xd99b52 }));
        adobe.position.y = 2.0;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.55, 5.6), new THREE.MeshLambertMaterial({ color: 0xb5522a }));
        trim.position.y = 4.0;
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.3, 0.25), new THREE.MeshLambertMaterial({ color: 0x4a2c18 }));
        door.position.set(0, 1.25, -2.65);
        g.add(adobe, trim, door);
      } else if (this.theme === 'snow') {
        // Cozy Alpine Ski Chalet with Snowy A-Frame Roof & Warm Glowing Windows!
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 5.4), new THREE.MeshLambertMaterial({ color: 0x7c4a26 }));
        cabin.position.y = 1.9;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 3.6, 4), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 5.4;
        const winMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
        for (const wx of [-1.7, 1.7]) {
          const w = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 0.2), winMat);
          w.position.set(wx, 2.1, -2.72);
          g.add(w);
        }
        g.add(cabin, roof);
      } else if (this.theme === 'volcano') {
        // Volcanic Geothermal Research Dome with Glowing Amber Ring
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(3.8, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshPhongMaterial({ color: 0x334155, flatShading: true })
        );
        dome.position.y = 0.2;
        const glowRing = new THREE.Mesh(
          new THREE.TorusGeometry(3.75, 0.24, 6, 14),
          new THREE.MeshBasicMaterial({ color: 0xff5400 })
        );
        glowRing.rotation.x = Math.PI / 2;
        glowRing.position.y = 1.3;
        g.add(dome, glowRing);
      } else {
        // Skyfall Tropical Sky-Resort Pavilion
        const base = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.8, 8), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
        base.position.y = 0.5;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(5.0, 2.5, 8), new THREE.MeshLambertMaterial({ color: 0x0ea5e9 }));
        roof.position.y = 5.2;
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.8, 6), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
          p.position.set(Math.cos(a) * 3.1, 2.4, Math.sin(a) * 3.1);
          g.add(p);
        }
        g.add(base, roof);
      }

      this.group.add(g);
    }

    // ---- LAYER 3: Panoramic Natural Environment & Landmark Vistas ----
    _buildLayer3BiomeVistas(decorScale) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const s of this.track.samples) {
        if (s.pos.x < minX) minX = s.pos.x;
        if (s.pos.x > maxX) maxX = s.pos.x;
        if (s.pos.z < minZ) minZ = s.pos.z;
        if (s.pos.z > maxZ) maxZ = s.pos.z;
      }
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const spanR = Math.max(maxX - minX, maxZ - minZ) * 0.5 + 88;
      const vista = this.profile.vistaType;

      // Panoramic Mountain / Island / Cliff Ring (1–2 InstancedMeshes for huge horizon richness!)
      const peakCount = decorScale < 0.7 ? 12 : 18;
      const peakGeo = vista === 'desert'
        ? new THREE.CylinderGeometry(0.55, 1.0, 1.0, 7)
        : new THREE.ConeGeometry(1.0, 1.0, 7);
      peakGeo.translate(0, 0.5, 0);

      const peakPalette = {
        beach: [0x2d8a4e, 0x3da35d, 0x48956e, 0x6b8c6e],
        jungle: [0x1b5e36, 0x246b40, 0x2d7a47, 0x3b6e52],
        desert: [0xb8522a, 0xc96535, 0xa84824, 0xd98245],
        snow: [0x64748b, 0x7c8ea6, 0x94a3b8],
        volcano: [0x291f2e, 0x3b2838, 0x1f1724],
        skyfall: [0x256d49, 0x348c5c, 0x457b6d]
      }[vista] || [0x2d8a4e];

      const peakBatch = new InstancedBatch(peakGeo, new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 8 }));
      const snowTopGeo = new THREE.ConeGeometry(0.46, 0.42, 7);
      snowTopGeo.translate(0, 0.82, 0);
      const snowTopBatch = new InstancedBatch(snowTopGeo, new THREE.MeshLambertMaterial({ color: 0xf8fafc }));

      for (let i = 0; i < peakCount; i++) {
        const ang = (i / peakCount) * Math.PI * 2 + (this.rand() - 0.5) * 0.22;
        const rad = spanR + 28 + this.rand() * 88;
        const px = cx + Math.cos(ang) * rad;
        const pz = cz + Math.sin(ang) * rad;
        const w = 28 + this.rand() * 34;
        const h = (vista === 'snow' || vista === 'volcano' || vista === 'skyfall' ? 58 : 34) + this.rand() * 48;
        peakBatch.add(px, -6, pz, 0, this.rand() * 6.28, 0, w, h, w * (0.8 + this.rand() * 0.4), this._pick(peakPalette));
        if (vista === 'snow') {
          snowTopBatch.add(px, -6, pz, 0, this.rand() * 6.28, 0, w, h, w);
        }
      }
      peakBatch.build(this.group);
      if (vista === 'snow') snowTopBatch.build(this.group);
      else { snowTopBatch.geometry.dispose(); snowTopBatch.material.dispose(); }

      // Biome Signature Horizon Landmarks
      if (vista === 'beach') {
        // Coastal Lighthouse with Rotating Golden Beacon + Colorful Sailboats on the turquoise sea!
        const lhPos = new THREE.Vector3(cx + spanR * 0.78, 0, cz - spanR * 0.52);
        if (this._isSafeSpot(lhPos.x, lhPos.z, 36)) {
          const lh = new THREE.Group();
          lh.position.copy(lhPos);
          const island = new THREE.Mesh(new THREE.CylinderGeometry(14, 20, 8, 8), new THREE.MeshPhongMaterial({ color: 0xc99c63, flatShading: true }));
          island.position.y = 1.5;
          lh.add(island);

          for (let k = 0; k < 5; k++) {
            const band = new THREE.Mesh(
              new THREE.CylinderGeometry(3.4 - k * 0.32, 3.8 - k * 0.32, 4.6, 10),
              new THREE.MeshLambertMaterial({ color: k % 2 === 0 ? 0xf8fafc : 0xef4444 })
            );
            band.position.y = 7.6 + k * 4.5;
            lh.add(band);
          }
          const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3.2, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
          lantern.position.y = 29.8;
          const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.8, 10), new THREE.MeshLambertMaterial({ color: 0xef4444 }));
          cap.position.y = 32.8;

          const beamPivot = new THREE.Group();
          beamPivot.position.y = 29.8;
          const beam = new THREE.Mesh(
            new THREE.ConeGeometry(5.5, 42, 8, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
          );
          beam.rotation.z = Math.PI / 2;
          beam.position.x = 22;
          beamPivot.add(beam);
          this.rotatingBeacons.push(beamPivot);

          lh.add(lantern, cap, beamPivot);
          this.group.add(lh);
        }

        // 7 Floating Colorful Sailboats out on the ocean!
        const sailColors = [0xff5a36, 0xffd166, 0x00d4ff, 0x38d955, 0xff4d9d];
        for (let b = 0; b < 7; b++) {
          const ang = (b / 7) * Math.PI * 2 + 0.35;
          const rad = spanR + 8 + this.rand() * 45;
          const bx = cx + Math.cos(ang) * rad;
          const bz = cz + Math.sin(ang) * rad;
          if (!this._isSafeSpot(bx, bz, 30)) continue;
          const boat = new THREE.Group();
          boat.position.set(bx, -0.35, bz);
          boat.rotation.y = this.rand() * Math.PI * 2;
          const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 7.2), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
          hull.position.y = 0.6;
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 8.8, 5), new THREE.MeshLambertMaterial({ color: 0x78350f }));
          mast.position.y = 5.0;
          const sail = new THREE.Mesh(
            new THREE.ConeGeometry(3.4, 7.2, 3),
            new THREE.MeshLambertMaterial({ color: sailColors[b % sailColors.length], side: THREE.DoubleSide })
          );
          sail.scale.set(0.15, 1, 1);
          sail.position.set(0, 5.2, 0.8);
          boat.add(hull, mast, sail);
          this.group.add(boat);
        }
      } else if (vista === 'jungle') {
        // Extra Dramatic Cascading Jungle Waterfall Cliffs in Layer 3!
        const wfCanvas = document.createElement('canvas');
        wfCanvas.width = 64;
        wfCanvas.height = 128;
        const wCtx = wfCanvas.getContext('2d');
        wCtx.fillStyle = '#0ea5e9';
        wCtx.fillRect(0, 0, 64, 128);
        wCtx.fillStyle = 'rgba(255,255,255,0.68)';
        for (let x = 6; x < 64; x += 14) wCtx.fillRect(x, 0, 6, 128);
        const wfTex = FKR.configureSharpTexture(new THREE.CanvasTexture(wfCanvas), 4);
        wfTex.wrapS = THREE.RepeatWrapping;
        wfTex.wrapT = THREE.RepeatWrapping;
        this.extraWaterfallTexs.push(wfTex);

        const wfMat = new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
        for (const ang of [0.8, 3.6]) {
          const px = cx + Math.cos(ang) * (spanR + 18);
          const pz = cz + Math.sin(ang) * (spanR + 18);
          const cliff = new THREE.Mesh(new THREE.CylinderGeometry(16, 24, 58, 7), new THREE.MeshPhongMaterial({ color: 0x4b5848, flatShading: true }));
          cliff.position.set(px, 24, pz);
          const fall = new THREE.Mesh(new THREE.PlaneGeometry(11, 56), wfMat);
          fall.position.set(px, 24, pz);
          fall.lookAt(cx, 24, cz);
          fall.translateZ(18.5);
          this.group.add(cliff, fall);
        }
      } else if (vista === 'snow') {
        // Floating Translucent Blue Icebergs in the Frozen Horizon Lake!
        const iceMat = new THREE.MeshPhongMaterial({ color: 0xbae6fd, flatShading: true, shininess: 95 });
        for (let b = 0; b < 8; b++) {
          const ang = (b / 8) * Math.PI * 2 + 0.25;
          const rad = spanR + 5 + this.rand() * 38;
          const bx = cx + Math.cos(ang) * rad;
          const bz = cz + Math.sin(ang) * rad;
          if (!this._isSafeSpot(bx, bz, 30)) continue;
          const berg = new THREE.Mesh(new THREE.DodecahedronGeometry(9 + this.rand() * 9, 0), iceMat);
          berg.scale.set(1.4, 0.75 + this.rand() * 0.6, 1.2);
          berg.position.set(bx, 1.5, bz);
          this.group.add(berg);
        }
      } else if (vista === 'volcano') {
        // Colossal Smoking Main Volcano Peak with Glowing Magma Crater & Lava Cascades!
        const vx = cx - spanR * 0.85;
        const vz = cz - spanR * 0.72;
        const vol = new THREE.Group();
        vol.position.set(vx, -6, vz);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(16, 62, 118, 9), new THREE.MeshPhongMaterial({ color: 0x241b29, flatShading: true }));
        cone.position.y = 59;
        const craterGlow = new THREE.Mesh(new THREE.CylinderGeometry(15, 14, 3, 9), new THREE.MeshBasicMaterial({ color: 0xff5400 }));
        craterGlow.position.y = 118;
        vol.add(cone, craterGlow);

        // 3 Glowing Lava Rivers streaming down the volcano flank
        const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5400 });
        for (let r = 0; r < 3; r++) {
          const a = (r / 3) * Math.PI * 2 + 0.4;
          const strip = new THREE.Mesh(new THREE.BoxGeometry(4.2, 118, 2.2), lavaMat);
          strip.position.set(Math.cos(a) * 37, 58, Math.sin(a) * 37);
          strip.rotation.y = -a;
          strip.rotation.z = 0.36;
          vol.add(strip);
        }
        this.group.add(vol);
      }
    }

    update(dt) {
      this.animTime += dt;

      // 1. Animate cheering cartoon spectators (Mexican wave bounce!)
      if (this.spectatorHeadsMesh && this.spectatorBaseData.length > 0) {
        const d = this._dummy;
        const t = this.animTime;
        for (let i = 0; i < this.spectatorBaseData.length; i++) {
          const sp = this.spectatorBaseData[i];
          const hop = Math.max(0, Math.sin(t * 4.8 + sp.phase)) * 0.34;
          d.position.set(sp.x, sp.y + hop, sp.z);
          d.rotation.set(0, sp.yaw, Math.sin(t * 5.2 + sp.phase) * 0.12);
          d.scale.setScalar(sp.s);
          d.updateMatrix();
          this.spectatorHeadsMesh.setMatrixAt(i, d.matrix);
        }
        this.spectatorHeadsMesh.instanceMatrix.needsUpdate = true;
      }

      // 2. Animate fluttering trackside racing pennant flags!
      if (this.flagClothMesh && this.flagBaseData.length > 0) {
        const d = this._dummy;
        const t = this.animTime;
        for (let i = 0; i < this.flagBaseData.length; i++) {
          const fl = this.flagBaseData[i];
          const flutter = Math.sin(t * 6.2 + fl.phase) * 0.22;
          d.position.set(fl.x, fl.y, fl.z);
          d.rotation.set(0, fl.yaw + flutter, 0);
          d.scale.setScalar(fl.s);
          d.updateMatrix();
          this.flagClothMesh.setMatrixAt(i, d.matrix);
        }
        this.flagClothMesh.instanceMatrix.needsUpdate = true;
      }

      // 3. Rotate lighthouse beacon & flow extra Layer 3 waterfalls
      for (const b of this.rotatingBeacons) {
        b.rotation.y += dt * 0.85;
      }
      for (const wf of this.extraWaterfallTexs) {
        wf.offset.y = (wf.offset.y + dt * 1.15) % 1;
      }
    }
  }

  FKR.TrackEnvironment = TrackEnvironment;
})();
