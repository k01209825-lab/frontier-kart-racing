// Frontier Kart Racing - Redesigned 3D Cartoon Vehicles (8 Distinct Sculpted Silhouettes),
// Proportional 3D Cartoon Drivers with Steering-Grip Kinematics & Live Suspension/Boost Animations
(() => {
  'use strict';
  const FKR = (window.FKR = window.FKR || {});
  const THREE = window.THREE;
  if (!THREE) return;

  // ===================== PROCEDURAL TEXTURES (SHARP & 100% LOCAL) =====================

  let _cachedContactShadowTex = null;
  function getContactShadowTexture() {
    if (_cachedContactShadowTex) return _cachedContactShadowTex;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    grad.addColorStop(0, 'rgba(8, 12, 22, 0.62)');
    grad.addColorStop(0.55, 'rgba(8, 12, 22, 0.34)');
    grad.addColorStop(1, 'rgba(8, 12, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.LinearEncoding;
    tex.needsUpdate = true;
    _cachedContactShadowTex = tex;
    return tex;
  }

  function createTireTreadTexture(isOffroad) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1b1f28';
    ctx.fillRect(0, 0, 256, 256);

    if (isOffroad) {
      // Chunky angled off-road rubber lugs
      ctx.fillStyle = '#2d3340';
      for (let y = 0; y < 256; y += 32) {
        ctx.fillRect(10, y + 4, 96, 18);
        ctx.fillRect(150, y + 14, 96, 18);
        ctx.fillStyle = '#12151c';
        ctx.fillRect(114, y, 28, 32);
        ctx.fillStyle = '#2d3340';
      }
    } else {
      // Sporty racing chevron grooves
      ctx.strokeStyle = '#10131a';
      ctx.lineWidth = 10;
      for (let y = -32; y < 288; y += 32) {
        ctx.beginPath();
        ctx.moveTo(16, y + 18);
        ctx.lineTo(128, y);
        ctx.lineTo(240, y + 18);
        ctx.stroke();
      }
      // Center racing rib
      ctx.fillStyle = '#262b36';
      ctx.fillRect(116, 0, 24, 256);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    return FKR.configureSharpTexture(tex, 8);
  }

  function createKartSkinTexture(primaryHex, accentHex, skinId) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const baseCol = '#' + primaryHex.toString(16).padStart(6, '0');
    const accCol = '#' + accentHex.toString(16).padStart(6, '0');

    // Subtle glossy vertical paint gradient even on classic skin for vibrant arcade depth
    const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
    baseGrad.addColorStop(0, baseCol);
    baseGrad.addColorStop(1, baseCol);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 256, 256);

    if (!skinId || skinId === 'classic') {
      // Crisp twin white/accent racing pin-stripes
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 114, 256, 28);
      ctx.fillStyle = accCol;
      ctx.fillRect(0, 122, 256, 12);
    } else if (skinId === 'tropical') {
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 20;
      for (let y = 34; y < 256; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(64, y - 26, 128, y);
        ctx.quadraticCurveTo(192, y + 26, 256, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffe047';
      ctx.fillRect(0, 116, 256, 16);
    } else if (skinId === 'checkered') {
      const sq = 32;
      for (let y = 0; y < 256; y += sq) {
        for (let x = 0; x < 256; x += sq) {
          ctx.fillStyle = ((x / sq) + (y / sq)) % 2 === 0
            ? 'rgba(255,255,255,0.88)'
            : 'rgba(15,23,42,0.62)';
          ctx.fillRect(x, y, sq, sq);
        }
      }
    } else if (skinId === 'flame') {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#ffe047');
      grad.addColorStop(0.45, '#ff5a36');
      grad.addColorStop(1, baseCol);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#fff3b0';
      for (let x = 0; x < 256; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.quadraticCurveTo(x + 12, 95, x + 24, 155);
        ctx.quadraticCurveTo(x + 36, 95, x + 48, 0);
        ctx.closePath();
        ctx.fill();
      }
    } else if (skinId === 'cyber') {
      ctx.fillStyle = '#0c1324';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 4;
      for (let i = 0; i < 256; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0); ctx.lineTo(i, 256);
        ctx.moveTo(0, i); ctx.lineTo(256, i);
        ctx.stroke();
      }
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, 236, 236);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return FKR.configureSharpTexture(tex, 8);
  }

  function createNumberBadgeTexture(numStr, bgHex, borderHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#' + bgHex.toString(16).padStart(6, '0');
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 8;
    ctx.strokeStyle = '#' + borderHex.toString(16).padStart(6, '0');
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 62px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(numStr), 64, 68);

    return FKR.configureSharpTexture(new THREE.CanvasTexture(canvas), 4);
  }

  function createDashboardTexture(accentHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 256, 96);

    const acc = '#' + accentHex.toString(16).padStart(6, '0');
    // Left RPM gauge & Right Speed gauge
    for (const cx of [74, 182]) {
      ctx.fillStyle = '#0b1220';
      ctx.beginPath();
      ctx.arc(cx, 50, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, 50, 30, Math.PI * 0.75, Math.PI * 2.25);
      ctx.stroke();
      ctx.strokeStyle = '#ff3b30';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, 50);
      ctx.lineTo(cx + 18, 34);
      ctx.stroke();
    }
    // Center turbo LED bar
    ctx.fillStyle = '#00f5d4';
    ctx.fillRect(114, 34, 28, 10);
    ctx.fillStyle = '#ffe047';
    ctx.fillRect(114, 50, 28, 10);

    return FKR.configureSharpTexture(new THREE.CanvasTexture(canvas), 4);
  }

  // ===================== SCULPTED GEOMETRY HELPERS =====================

  /**
   * Creates a smooth, beveled 3D body shell extruded along X (centered at X=0)
   * from a 2D side silhouette in (z, y) coordinates where -z is FRONT and +z is REAR.
   */
  function createExtrudedSideProfile(pointsZY, width, bevelSize = 0.08, bevelThickness = 0.08) {
    const shape = new THREE.Shape();
    shape.moveTo(pointsZY[0][0], pointsZY[0][1]);
    for (let i = 1; i < pointsZY.length; i++) {
      const pt = pointsZY[i];
      if (pt.length === 4) {
        shape.quadraticCurveTo(pt[0], pt[1], pt[2], pt[3]);
      } else {
        shape.lineTo(pt[0], pt[1]);
      }
    }
    shape.closePath();

    const depth = Math.max(0.1, width - bevelThickness * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize,
      bevelThickness
    });
    // Center along Z of extrusion, then rotate so extrusion axis becomes world X and shape X becomes world Z
    geo.translate(0, 0, -depth * 0.5);
    geo.rotateY(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Creates a smooth, beveled 3D top-down wedge/fender/wing extruded along Y
   * from (x, z) coordinates where -z is FRONT.
   */
  function createExtrudedPlanShape(pointsXZ, height, bevelSize = 0.04, bevelThickness = 0.04) {
    const shape = new THREE.Shape();
    shape.moveTo(pointsXZ[0][0], -pointsXZ[0][1]);
    for (let i = 1; i < pointsXZ.length; i++) {
      shape.lineTo(pointsXZ[i][0], -pointsXZ[i][1]);
    }
    shape.closePath();

    const depth = Math.max(0.05, height - bevelThickness * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize,
      bevelThickness
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, bevelThickness, 0);
    geo.computeVertexNormals();
    return geo;
  }

  function createTubeMesh(pointsVec3, radius, mat, tubularSegments = 14, radialSegments = 7, castShadow = true) {
    const curve = new THREE.CatmullRomCurve3(pointsVec3);
    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    return mesh;
  }

  function addCylinderBetween(parent, pA, pB, rTop, rBot, mat, segs = 8) {
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = dir.length();
    if (len < 0.001) return null;
    const geo = new THREE.CylinderGeometry(rTop, rBot, len, segs);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pA).add(pB).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(mesh);
    return mesh;
  }

  // ===================== DETAILED 3D WHEEL BUILDER =====================

  function buildDetailedWheel(radius, width, style, mats, tireTreadTex, castShadow, wheelSide = 1) {
    const spinGroup = new THREE.Group();
    const isOffroad = style === 'offroad' || style === 'dune' || style === 'heavy';

    const tireRubberMat = new THREE.MeshStandardMaterial({
      color: 0x222630,
      map: tireTreadTex,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.22
    });
    const sidewallMat = new THREE.MeshStandardMaterial({
      color: 0x161a22,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.20
    });

    // Main rubber barrel (16 segments: silky round silhouette, low triangle cost)
    const barrelGeo = new THREE.CylinderGeometry(radius, radius, width * 0.88, 16);
    barrelGeo.rotateZ(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, [tireRubberMat, sidewallMat, sidewallMat]);
    barrel.castShadow = castShadow;
    spinGroup.add(barrel);

    // Outer rounded tire shoulder ring (inflated chunky cartoon sidewall on visible face)
    const shoulderTorusGeo = new THREE.TorusGeometry(radius * 0.84, radius * 0.16, 6, 16);
    shoulderTorusGeo.rotateY(Math.PI / 2);
    const outerShoulder = new THREE.Mesh(shoulderTorusGeo, sidewallMat);
    outerShoulder.position.x = wheelSide * (width * 0.36);
    spinGroup.add(outerShoulder);

    // Offroad knobby outer tread blocks (8 bold chunky lugs — clean silhouette, 33% fewer draw calls)
    if (isOffroad) {
      const lugGeo = new THREE.BoxGeometry(width * 0.72, 0.072, 0.13);
      const lugCount = 8;
      for (let i = 0; i < lugCount; i++) {
        const a = (i / lugCount) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeo, sidewallMat);
        lug.position.set(0, Math.cos(a) * (radius + 0.015), Math.sin(a) * (radius + 0.015));
        lug.rotation.x = a;
        spinGroup.add(lug);
      }
    }

    // Outer metallic deep-dish rim lip + recessed dish + real 3D alloy spokes + center-lock hub
    const rimRadius = radius * 0.62;
    const rimLipGeo = new THREE.TorusGeometry(rimRadius, radius * 0.075, 6, 16);
    rimLipGeo.rotateY(Math.PI / 2);
    const rimMat = style === 'cyberdrift' ? mats.neonMat : mats.rimMat;

    const lip = new THREE.Mesh(rimLipGeo, rimMat);
    lip.position.x = wheelSide * (width * 0.44);
    spinGroup.add(lip);

    const dishGeo = new THREE.CylinderGeometry(rimRadius * 0.94, rimRadius * 0.94, 0.04, 14);
    dishGeo.rotateZ(Math.PI / 2);
    const dish = new THREE.Mesh(dishGeo, mats.darkMetalMat);
    dish.position.x = wheelSide * (width * 0.35);
    spinGroup.add(dish);

    // Real 3D Alloy Spokes on outer visible wheel face (halves draw calls without losing any visual detail!)
    const spokeCount = style === 'rally' ? 6 : 5;
    const spokeGeo = new THREE.BoxGeometry(0.055, rimRadius * 0.88, radius * 0.15);
    for (let s = 0; s < spokeCount; s++) {
      const a = (s / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, mats.chromeMat);
      spoke.position.set(
        wheelSide * (width * 0.42),
        Math.cos(a) * (rimRadius * 0.46),
        Math.sin(a) * (rimRadius * 0.46)
      );
      spoke.rotation.x = a + (style === 'aero' ? 0.28 : 0);
      spinGroup.add(spoke);
    }

    const hubGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.21, 0.09, 10);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, mats.accentMat);
    hub.position.x = wheelSide * (width * 0.46);
    spinGroup.add(hub);

    return spinGroup;
  }

  // ===================== PROPORTIONAL 3D CARTOON DRIVER BUILDER =====================

  function buildCartoonDriver(kartConfig, mats, seatPos, wheelGripCenter, castShadow) {
    const driverRoot = new THREE.Group();
    driverRoot.position.copy(seatPos);

    const driverId = (kartConfig.driver || 'Kai').toLowerCase();
    const isHeavyDriver = kartConfig.style === 'heavy';
    const shoulderW = isHeavyDriver ? 0.36 : 0.30;

    // Driver materials (vibrant cartoon racing suit, gloves, boots, skin, glossy helmet)
    const suitPrimaryMat = new THREE.MeshStandardMaterial({
      color: kartConfig.secondaryColor,
      roughness: 0.55,
      metalness: 0.08
    });
    const suitTrimMat = new THREE.MeshStandardMaterial({
      color: kartConfig.accentColor,
      roughness: 0.42,
      metalness: 0.15
    });
    const suitStripeMat = new THREE.MeshStandardMaterial({
      color: kartConfig.primaryColor,
      roughness: 0.42,
      metalness: 0.12
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.05
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.6,
      metalness: 0.1
    });
    const skinToneMap = {
      kai: 0xf1b98a,
      marina: 0xf6c7a1,
      bimo: 0xd99b6c,
      zara: 0xc98a5b,
      raka: 0xc68652,
      nadia: 0xe6ad83,
      tarek: 0xc98b59,
      sora: 0xf7d2b4
    };
    const skinMat = new THREE.MeshStandardMaterial({
      color: skinToneMap[driverId] || 0xeeb58a,
      roughness: 0.65,
      metalness: 0.02
    });
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: kartConfig.helmetColor,
      roughness: 0.20,
      metalness: 0.05,
      clearcoat: 0.62,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.55
    });
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: kartConfig.visorColor,
      emissive: kartConfig.visorColor,
      emissiveIntensity: kartConfig.style === 'cyberdrift' ? 0.42 : 0.14,
      roughness: 0.08,
      metalness: 0.42,
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.0
    });

    // 1. Seated Lower Body (Pelvis, Thighs, Shins & Racing Boots firmly inside cockpit!)
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.18, 0.34), suitPrimaryMat);
    pelvis.position.set(0, 0.09, 0.04);
    driverRoot.add(pelvis);

    for (const side of [-1, 1]) {
      const hip = new THREE.Vector3(side * 0.15, 0.12, -0.06);
      const knee = new THREE.Vector3(side * 0.19, 0.18, -0.44);
      const ankle = new THREE.Vector3(side * 0.17, -0.06, -0.74);

      addCylinderBetween(driverRoot, hip, knee, 0.095, 0.085, suitPrimaryMat, 9);
      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), suitTrimMat);
      kneeCap.position.copy(knee);
      driverRoot.add(kneeCap);
      addCylinderBetween(driverRoot, knee, ankle, 0.082, 0.070, suitPrimaryMat, 9);

      // Chunky racing boot resting on pedals
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.24), bootMat);
      boot.position.set(ankle.x, ankle.y + 0.02, ankle.z - 0.05);
      boot.rotation.x = 0.28;
      driverRoot.add(boot);
    }

    // 2. Articulated Upper Body Pivot (Leans into corners, kicks back on boost!)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.16, 0.04);
    driverRoot.add(torsoGroup);

    // Sculpted tapered athletic torso (wider at chest/shoulders, slimmer at waist)
    const torsoGeo = new THREE.CylinderGeometry(
      isHeavyDriver ? 0.30 : 0.25,
      isHeavyDriver ? 0.24 : 0.20,
      0.52,
      12
    );
    torsoGeo.scale(1.18, 1, 0.78);
    const torsoMesh = new THREE.Mesh(torsoGeo, suitPrimaryMat);
    torsoMesh.position.set(0, 0.28, 0);
    torsoMesh.castShadow = castShadow;
    torsoGroup.add(torsoMesh);

    // Racing suit chest V-stripe & belt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(isHeavyDriver ? 0.62 : 0.52, 0.08, 0.36), gloveMat);
    belt.position.set(0, 0.06, 0);
    torsoGroup.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.38), mats.chromeMat);
    buckle.position.set(0, 0.06, 0);
    torsoGroup.add(buckle);

    // Racing harness straps over shoulders (clearly readable from behind AND front!)
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.48, 0.38), suitTrimMat);
      strap.position.set(side * 0.14, 0.30, 0);
      torsoGroup.add(strap);

      // Sculpted rounded shoulder pads
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(isHeavyDriver ? 0.14 : 0.12, 10, 10), suitStripeMat);
      shoulder.position.set(side * shoulderW, 0.48, -0.02);
      shoulder.castShadow = castShadow;
      torsoGroup.add(shoulder);
    }

    // Back Racing Number Patch (super crisp detail seen from gameplay camera!)
    const kartIdx = Math.max(1, (FKR.KARTS || []).findIndex((k) => k.id === kartConfig.id) + 1);
    const numTex = createNumberBadgeTexture(kartIdx, 0xffffff, kartConfig.accentColor);
    const backBadge = new THREE.Mesh(
      new THREE.CircleGeometry(0.15, 16),
      new THREE.MeshBasicMaterial({ map: numTex })
    );
    backBadge.position.set(0, 0.32, 0.22);
    torsoGroup.add(backBadge);

    // Padded Racing Collar & Neck
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.055, 8, 14), suitTrimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.56, -0.01);
    torsoGroup.add(collar);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.12, 10), skinMat);
    neck.position.set(0, 0.61, -0.01);
    torsoGroup.add(neck);

    // Optional fluttering racing scarf / desert bandana for Kai & Tarek!
    let flutterAccessory = null;
    if (driverId === 'kai' || driverId === 'tarek') {
      flutterAccessory = new THREE.Group();
      flutterAccessory.position.set(0, 0.56, 0.14);
      const scarfCol = driverId === 'kai' ? 0xffe047 : 0xff5a36;
      const scarfMat = new THREE.MeshStandardMaterial({ color: scarfCol, roughness: 0.6 });
      const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.42), scarfMat);
      tail1.position.set(0.06, -0.02, 0.20);
      tail1.rotation.y = 0.18;
      const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.34), scarfMat);
      tail2.position.set(-0.07, -0.05, 0.16);
      tail2.rotation.y = -0.22;
      flutterAccessory.add(tail1, tail2);
      torsoGroup.add(flutterAccessory);
    }

    // 3. Sculpted Proportional Cartoon Head & Multi-Piece Racing Helmet
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.84, -0.01);
    torsoGroup.add(headGroup);

    const helmR = 0.31;
    // Main smooth helmet dome (slightly elongated front-to-back like a real racing helmet)
    const helmDomeGeo = new THREE.SphereGeometry(helmR, 18, 14);
    helmDomeGeo.scale(0.96, 0.98, 1.08);
    const helmDome = new THREE.Mesh(helmDomeGeo, helmetMat);
    helmDome.castShadow = castShadow;
    headGroup.add(helmDome);

    // Contoured lower chin guard / jaw rim
    const chinGuard = new THREE.Mesh(
      new THREE.TorusGeometry(helmR * 0.82, 0.065, 8, 16, Math.PI * 1.1),
      helmetMat
    );
    chinGuard.rotation.x = Math.PI / 2 + 0.15;
    chinGuard.rotation.z = Math.PI * 0.95;
    chinGuard.position.set(0, -0.10, -0.04);
    headGroup.add(chinGuard);

    // Curved Wrap-Around Glossy Spherical-Shell Visor (NOT a box!)
    const visorGeo = new THREE.SphereGeometry(
      helmR * 1.03,
      16,
      10,
      -Math.PI * 0.84,
      Math.PI * 0.68,
      Math.PI * 0.31,
      Math.PI * 0.30
    );
    visorGeo.scale(0.96, 0.98, 1.08);
    const visorMesh = new THREE.Mesh(visorGeo, visorMat);
    headGroup.add(visorMesh);

    // Helmet racing center mohawk/stripe
    const stripeGeo = new THREE.SphereGeometry(
      helmR * 1.015,
      14,
      10,
      -Math.PI * 0.56,
      Math.PI * 0.12,
      Math.PI * 0.06,
      Math.PI * 0.68
    );
    stripeGeo.scale(0.96, 0.98, 1.08);
    const topStripe = new THREE.Mesh(stripeGeo, suitTrimMat);
    headGroup.add(topStripe);

    // Helmet side ear-pivot discs
    const earGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12);
    earGeo.rotateZ(Math.PI / 2);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, suitTrimMat);
      ear.position.set(side * (helmR * 0.96), -0.02, 0.0);
      headGroup.add(ear);
    }

    // Rear helmet aerodynamic spoiler lip (distinctly visible from gameplay camera!)
    const rearLip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.14), suitTrimMat);
    rearLip.position.set(0, 0.08, 0.31);
    rearLip.rotation.x = 0.25;
    headGroup.add(rearLip);

    // Signature Per-Driver Helmet Accessory so every character is unmistakable!
    if (driverId === 'bimo' || driverId === 'zara') {
      // Rally / Motocross top visor peak
      const peak = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.24), suitStripeMat);
      peak.position.set(0, 0.17, -0.26);
      peak.rotation.x = -0.22;
      headGroup.add(peak);
    }
    if (driverId === 'zara') {
      // Stylized flame crest fin on top of helmet
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), suitTrimMat);
      crest.position.set(0, 0.34, 0.05);
      crest.rotation.x = -0.45;
      headGroup.add(crest);
    } else if (driverId === 'marina' || driverId === 'nadia') {
      // Sleek aero dorsal fin on top-back of helmet
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.30), suitTrimMat);
      fin.position.set(0, 0.28, 0.10);
      fin.rotation.x = -0.25;
      headGroup.add(fin);
    } else if (driverId === 'tarek') {
      // Oversized desert explorer goggles on forehead
      for (const side of [-0.11, 0.11]) {
        const gogRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 12), mats.chromeMat);
        gogRing.position.set(side, 0.15, -0.28);
        gogRing.rotation.x = -0.35;
        headGroup.add(gogRing);
        const gogLens = new THREE.Mesh(new THREE.CircleGeometry(0.065, 10), visorMat);
        gogLens.position.set(side, 0.15, -0.29);
        gogLens.rotation.y = Math.PI;
        gogLens.rotation.x = 0.35;
        headGroup.add(gogLens);
      }
    } else if (driverId === 'sora') {
      // Futuristic glowing cyber-ears / neon pods on helmet
      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 4), mats.neonMat);
        pod.position.set(side * 0.20, 0.27, 0.02);
        pod.rotation.z = -side * 0.35;
        headGroup.add(pod);
      }
    } else if (driverId === 'raka') {
      // Heavy juggernaut contoured brow armor plate (sits flush above visor)
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.14), mats.chromeMat);
      brow.position.set(0, 0.15, -0.23);
      brow.rotation.x = 0.22;
      headGroup.add(brow);
    }

    // 4. Articulated Left & Right Arms + Racing Gloves (Kinematics connected to Steering Wheel!)
    const armRigs = [];
    const upperArmGeo = new THREE.CylinderGeometry(0.068, 0.062, 1.0, 9);
    const foreArmGeo = new THREE.CylinderGeometry(0.060, 0.052, 1.0, 9);
    const elbowGeo = new THREE.SphereGeometry(0.064, 8, 8);
    const gloveGeo = new THREE.SphereGeometry(0.078, 10, 8);
    gloveGeo.scale(0.95, 0.85, 1.15);

    for (const side of [-1, 1]) {
      const shoulderLocal = new THREE.Vector3(side * shoulderW, 0.47, -0.02);
      const upperMesh = new THREE.Mesh(upperArmGeo, suitStripeMat);
      upperMesh.castShadow = castShadow;
      const elbowMesh = new THREE.Mesh(elbowGeo, suitTrimMat);
      const foreMesh = new THREE.Mesh(foreArmGeo, suitPrimaryMat);
      foreMesh.castShadow = castShadow;
      const gloveMesh = new THREE.Mesh(gloveGeo, gloveMat);
      const cuffMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.064, 0.06, 8), suitTrimMat);
      gloveMesh.add(cuffMesh);
      cuffMesh.position.set(0, 0.05, 0.04);
      cuffMesh.rotation.x = Math.PI / 2;

      torsoGroup.add(upperMesh, elbowMesh, foreMesh, gloveMesh);
      armRigs.push({
        side,
        shoulderLocal,
        upperMesh,
        elbowMesh,
        foreMesh,
        gloveMesh
      });
    }

    // Helper: positions both arms & gloves directly onto left/right steering wheel grips in chassis space!
    const _vShoulder = new THREE.Vector3();
    const _vGrip = new THREE.Vector3();
    const _vElbow = new THREE.Vector3();
    const _vDir = new THREE.Vector3();
    const _upAxis = new THREE.Vector3(0, 1, 0);

    function updateArmsToSteeringWheel(steeringWheelObj, wheelRadius = 0.23) {
      torsoGroup.updateMatrixWorld(true);
      steeringWheelObj.updateMatrixWorld(true);

      for (const rig of armRigs) {
        // Grip point on the steering wheel rim in wheel-local space: (side * wheelRadius, 0.02, 0.02)
        _vGrip.set(rig.side * wheelRadius, 0.02, 0.02);
        steeringWheelObj.localToWorld(_vGrip);
        torsoGroup.worldToLocal(_vGrip);

        _vShoulder.copy(rig.shoulderLocal);

        // Compute natural outward-and-downward bent elbow midpoint
        _vElbow.copy(_vShoulder).add(_vGrip).multiplyScalar(0.5);
        _vElbow.x += rig.side * 0.13;
        _vElbow.y -= 0.09;
        _vElbow.z += 0.04;

        // Upper arm: shoulder -> elbow
        _vDir.subVectors(_vElbow, _vShoulder);
        const uLen = Math.max(0.05, _vDir.length());
        rig.upperMesh.position.copy(_vShoulder).add(_vElbow).multiplyScalar(0.5);
        rig.upperMesh.scale.set(1, uLen, 1);
        rig.upperMesh.quaternion.setFromUnitVectors(_upAxis, _vDir.normalize());

        rig.elbowMesh.position.copy(_vElbow);

        // Forearm: elbow -> grip
        _vDir.subVectors(_vGrip, _vElbow);
        const fLen = Math.max(0.05, _vDir.length());
        rig.foreMesh.position.copy(_vElbow).add(_vGrip).multiplyScalar(0.5);
        rig.foreMesh.scale.set(1, fLen, 1);
        rig.foreMesh.quaternion.setFromUnitVectors(_upAxis, _vDir.normalize());

        // Gloved hand gripping the wheel rim
        rig.gloveMesh.position.copy(_vGrip);
        rig.gloveMesh.quaternion.setFromUnitVectors(_upAxis, _vDir);
      }
    }

    return {
      driverRoot,
      torsoGroup,
      headGroup,
      flutterAccessory,
      updateArmsToSteeringWheel
    };
  }

  // ===================== MAIN 8-STYLE 3D KART BUILDER =====================

  function buildKartMesh(kartConfig, paintOverrideHex = null, castShadow = true, skinId = 'classic') {
    const root = new THREE.Group();
    const chassisGroup = new THREE.Group();
    root.add(chassisGroup);

    const style = kartConfig.style || 'buggy';
    const primaryHex = paintOverrideHex ?? kartConfig.primaryColor;
    const skinTex = createKartSkinTexture(primaryHex, kartConfig.accentColor, skinId);
    const isOffroad = style === 'offroad' || style === 'dune' || style === 'heavy';
    const tireTreadTex = createTireTreadTexture(isOffroad);

    // Rich glossy PBR clearcoat arcade car-paint & reflective metallic materials (pure vivid colors, zero gray washout!)
    const mats = {
      primaryMat: new THREE.MeshPhysicalMaterial({
        color: skinTex ? 0xffffff : primaryHex,
        map: skinTex,
        roughness: 0.26,
        metalness: 0.05,
        clearcoat: 0.52,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.55
      }),
      secondaryMat: new THREE.MeshStandardMaterial({
        color: kartConfig.secondaryColor,
        roughness: 0.40,
        metalness: 0.05,
        envMapIntensity: 0.35
      }),
      accentMat: new THREE.MeshPhysicalMaterial({
        color: kartConfig.accentColor,
        roughness: 0.24,
        metalness: 0.08,
        clearcoat: 0.48,
        clearcoatRoughness: 0.15,
        envMapIntensity: 0.55
      }),
      darkMat: new THREE.MeshStandardMaterial({
        color: 0x1a1e28,
        roughness: 0.78,
        metalness: 0.08,
        envMapIntensity: 0.25
      }),
      darkMetalMat: new THREE.MeshStandardMaterial({
        color: 0x262d3b,
        roughness: 0.42,
        metalness: 0.52,
        envMapIntensity: 0.75
      }),
      chromeMat: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.14,
        metalness: 0.86,
        envMapIntensity: 1.15
      }),
      rimMat: new THREE.MeshStandardMaterial({
        color: kartConfig.accentColor,
        roughness: 0.22,
        metalness: 0.42,
        envMapIntensity: 0.80
      }),
      glassMat: new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.14,
        roughness: 0.06,
        metalness: 0.38,
        clearcoat: 0.90,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.05,
        transparent: true,
        opacity: 0.72
      }),
      headlightMat: new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfef08a,
        emissiveIntensity: 1.15,
        roughness: 0.1
      }),
      brakeLightMat: new THREE.MeshStandardMaterial({
        color: 0xff2a2a,
        emissive: 0xff1e1e,
        emissiveIntensity: 0.55,
        roughness: 0.2
      }),
      neonMat: new THREE.MeshStandardMaterial({
        color: kartConfig.accentColor,
        emissive: kartConfig.accentColor,
        emissiveIntensity: 1.25,
        roughness: 0.15
      }),
      springMat: new THREE.MeshStandardMaterial({
        color: kartConfig.accentColor,
        roughness: 0.3,
        metalness: 0.5
      })
    };

    const liftY = style === 'dune' ? 0.18 : (style === 'offroad' ? 0.13 : (style === 'heavy' ? 0.10 : 0.0));
    const baseW = style === 'heavy' ? 1.88 : (style === 'formula' ? 1.32 : (style === 'dune' ? 1.44 : 1.62));

    // ---- 1. UNDERBODY CHASSIS FLOOR PAN & SKID PLATE ----
    const floorGeo = createExtrudedPlanShape([
      [-baseW * 0.36, -1.62],
      [baseW * 0.36, -1.62],
      [baseW * 0.54, -0.70],
      [baseW * 0.54, 1.32],
      [baseW * 0.40, 1.56],
      [-baseW * 0.40, 1.56],
      [-baseW * 0.54, 1.32],
      [-baseW * 0.54, -0.70]
    ], 0.22, 0.04, 0.04);
    const floorPan = new THREE.Mesh(floorGeo, mats.darkMat);
    floorPan.position.set(0, 0.28 + liftY, 0);
    floorPan.castShadow = castShadow;
    chassisGroup.add(floorPan);

    // ---- 2. STYLE-SPECIFIC SCULPTED 3D BODY SHELL, BUMPERS, FENDERS & SIGNATURE PROPS ----
    const exhaustPositions = [];
    let spoilerHeight = 1.42;

    if (style === 'buggy') {
      // === CORAL DASHER: Sculpted Tropical Beach Buggy ===
      const noseGeo = createExtrudedSideProfile([
        [-1.68, 0.40],
        [-1.45, 0.72, -0.92, 0.86],
        [-0.36, 0.88],
        [-0.36, 0.40]
      ], 1.18, 0.10, 0.10);
      const nose = new THREE.Mesh(noseGeo, mats.primaryMat);
      nose.position.y = liftY;
      nose.castShadow = castShadow;
      chassisGroup.add(nose);

      // Rear sculpted deck
      const rearGeo = createExtrudedSideProfile([
        [0.45, 0.42],
        [0.52, 0.96],
        [1.15, 1.00, 1.58, 0.76],
        [1.58, 0.42]
      ], 1.38, 0.10, 0.10);
      const rear = new THREE.Mesh(rearGeo, mats.primaryMat);
      rear.position.y = liftY;
      rear.castShadow = castShadow;
      chassisGroup.add(rear);

      // Curved side tubs + open arched wheel fenders
      const sideGeo = createExtrudedSideProfile([
        [-0.86, 0.42],
        [-0.78, 0.76],
        [0.72, 0.80],
        [0.86, 0.42]
      ], 0.34, 0.07, 0.06);
      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(sideGeo, mats.primaryMat);
        pod.position.set(side * 0.76, liftY, 0.02);
        pod.castShadow = castShadow;
        chassisGroup.add(pod);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 1.34), mats.accentMat);
        trim.position.set(side * 0.92, 0.64 + liftY, 0.02);
        chassisGroup.add(trim);
      }

      // Tubular chrome beach safari front bumper + dual rally headlights
      const frontBar = createTubeMesh([
        new THREE.Vector3(-0.92, 0.46 + liftY, -1.56),
        new THREE.Vector3(-0.78, 0.56 + liftY, -1.84),
        new THREE.Vector3(0.78, 0.56 + liftY, -1.84),
        new THREE.Vector3(0.92, 0.46 + liftY, -1.56)
      ], 0.065, mats.chromeMat, 16, 7, castShadow);
      chassisGroup.add(frontBar);

      const lowerSkid = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 0.34), mats.secondaryMat);
      lowerSkid.position.set(0, 0.38 + liftY, -1.68);
      lowerSkid.rotation.x = -0.35;
      chassisGroup.add(lowerSkid);

      // Sweeping tubular chrome roll-bar + mini stylized surfboard fin on roll-bar!
      const rollCage = createTubeMesh([
        new THREE.Vector3(-0.62, 0.78 + liftY, 0.56),
        new THREE.Vector3(-0.56, 1.62 + liftY, 0.62),
        new THREE.Vector3(0.0, 1.72 + liftY, 0.66),
        new THREE.Vector3(0.56, 1.62 + liftY, 0.62),
        new THREE.Vector3(0.62, 0.78 + liftY, 0.56)
      ], 0.055, mats.secondaryMat, 18, 7, castShadow);
      chassisGroup.add(rollCage);

      // Mini surfboard accent on right roll-bar strut
      const surfGeo = createExtrudedPlanShape([
        [0, -0.58], [0.16, -0.22], [0.15, 0.38], [0.06, 0.58], [-0.06, 0.58], [-0.15, 0.38], [-0.16, -0.22]
      ], 0.06, 0.02, 0.02);
      const surfboard = new THREE.Mesh(surfGeo, mats.accentMat);
      surfboard.position.set(0.68, 1.18 + liftY, 0.72);
      surfboard.rotation.set(0.28, 0.12, -0.32);
      chassisGroup.add(surfboard);

      // Sporty beach rear wing
      const wing = new THREE.Mesh(createExtrudedPlanShape([
        [-0.86, -0.20], [0.86, -0.20], [0.94, 0.20], [-0.94, 0.20]
      ], 0.10, 0.025, 0.025), mats.accentMat);
      wing.position.set(0, 1.38 + liftY, 1.48);
      wing.rotation.x = 0.16;
      wing.castShadow = castShadow;
      chassisGroup.add(wing);
      for (const side of [-0.52, 0.52]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.54, 0.22), mats.darkMetalMat);
        strut.position.set(side, 1.12 + liftY, 1.44);
        chassisGroup.add(strut);
      }

      // Chrome bezel headlights
      for (const side of [-0.46, 0.46]) {
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.16, 12), mats.chromeMat);
        housing.rotation.x = Math.PI / 2;
        housing.position.set(side, 0.72 + liftY, -1.66);
        chassisGroup.add(housing);
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mats.headlightMat);
        lens.position.set(side, 0.72 + liftY, -1.73);
        chassisGroup.add(lens);
      }
      exhaustPositions.push({ x: -0.42, y: 0.86 + liftY, z: 1.66 }, { x: 0.42, y: 0.86 + liftY, z: 1.66 });

    } else if (style === 'aero') {
      // === TIDE BREAKER: Sleek Coastal Hyper-Coupe Speedster ===
      const bodyGeo = createExtrudedSideProfile([
        [-1.84, 0.36],
        [-1.40, 0.66, -0.45, 0.82],
        [-0.32, 0.82],
        [-0.32, 0.36]
      ], 1.34, 0.09, 0.09);
      const frontAero = new THREE.Mesh(bodyGeo, mats.primaryMat);
      frontAero.castShadow = castShadow;
      chassisGroup.add(frontAero);

      // Curved wrap-around aero windshield
      const glassGeo = new THREE.CylinderGeometry(0.58, 0.68, 0.28, 14, 1, true, -Math.PI * 0.82, Math.PI * 0.64);
      const windshield = new THREE.Mesh(glassGeo, mats.glassMat);
      windshield.position.set(0, 0.94, -0.30);
      windshield.rotation.x = -0.42;
      chassisGroup.add(windshield);

      // Teardrop side intake pods + front splitter with dive planes
      const splitter = new THREE.Mesh(createExtrudedPlanShape([
        [-0.98, -1.90], [0.98, -1.90], [0.84, -1.42], [-0.84, -1.42]
      ], 0.08, 0.02, 0.02), mats.secondaryMat);
      splitter.position.set(0, 0.28, 0);
      splitter.castShadow = castShadow;
      chassisGroup.add(splitter);

      const podGeo = createExtrudedSideProfile([
        [-0.96, 0.36],
        [-0.70, 0.78, 0.20, 0.82],
        [1.10, 0.86, 1.66, 0.72],
        [1.66, 0.36]
      ], 0.38, 0.07, 0.06);
      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(podGeo, mats.primaryMat);
        pod.position.set(side * 0.76, 0, 0);
        pod.castShadow = castShadow;
        chassisGroup.add(pod);

        const intake = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.10), mats.darkMat);
        intake.position.set(side * 0.76, 0.58, -0.82);
        chassisGroup.add(intake);

        // Aero front dive-plane endplate
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.44), mats.accentMat);
        ep.position.set(side * 0.98, 0.38, -1.68);
        chassisGroup.add(ep);
      }

      // Rear sculpted fastback engine cover
      const rearDeck = new THREE.Mesh(createExtrudedSideProfile([
        [0.44, 0.40],
        [0.54, 1.04],
        [1.12, 1.04, 1.68, 0.78],
        [1.68, 0.40]
      ], 1.18, 0.09, 0.09), mats.primaryMat);
      rearDeck.castShadow = castShadow;
      chassisGroup.add(rearDeck);

      // Curved swan-neck GT spoiler with side endplates
      spoilerHeight = 1.54;
      const wing = new THREE.Mesh(createExtrudedPlanShape([
        [-1.02, -0.22], [1.02, -0.22], [0.94, 0.24], [-0.94, 0.24]
      ], 0.09, 0.02, 0.02), mats.accentMat);
      wing.position.set(0, spoilerHeight, 1.54);
      wing.rotation.x = 0.16;
      wing.castShadow = castShadow;
      chassisGroup.add(wing);
      for (const side of [-1, 1]) {
        const endp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.52), mats.secondaryMat);
        endp.position.set(side * 1.02, spoilerHeight, 1.54);
        chassisGroup.add(endp);
        const swan = createTubeMesh([
          new THREE.Vector3(side * 0.42, 0.90, 1.36),
          new THREE.Vector3(side * 0.42, 1.38, 1.48),
          new THREE.Vector3(side * 0.42, spoilerHeight + 0.04, 1.54)
        ], 0.042, mats.darkMetalMat, 8, 6, false);
        chassisGroup.add(swan);
      }

      // Sleek slanted twin headlights
      for (const side of [-0.52, 0.52]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.18), mats.headlightMat);
        lamp.position.set(side, 0.60, -1.66);
        lamp.rotation.y = side * 0.28;
        chassisGroup.add(lamp);
      }
      exhaustPositions.push({ x: -0.26, y: 0.68, z: 1.72 }, { x: 0.26, y: 0.68, z: 1.72 });

    } else if (style === 'rally') {
      // === MANGO TURBO: Chunky Hot-Hatch WRC Drift Rally Kart ===
      const frontHood = new THREE.Mesh(createExtrudedSideProfile([
        [-1.66, 0.38],
        [-1.60, 0.78, -1.16, 0.92],
        [-0.32, 0.94],
        [-0.32, 0.38]
      ], 1.44, 0.09, 0.09), mats.primaryMat);
      frontHood.castShadow = castShadow;
      chassisGroup.add(frontHood);

      // Front mesh grille & bright red tow hook
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.28, 0.14), mats.darkMat);
      grille.position.set(0, 0.54, -1.66);
      chassisGroup.add(grille);
      const towRing = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), mats.accentMat);
      towRing.position.set(0.46, 0.38, -1.78);
      chassisGroup.add(towRing);

      // Iconic 4-lamp WRC rally light pod on the hood!
      const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 0.24), mats.secondaryMat);
      lightBar.position.set(0, 0.92, -1.24);
      chassisGroup.add(lightBar);
      for (const lx of [-0.40, -0.14, 0.14, 0.40]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.14, 10), mats.darkMetalMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(lx, 0.95, -1.34);
        chassisGroup.add(pod);
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), mats.headlightMat);
        lens.position.set(lx, 0.95, -1.40);
        chassisGroup.add(lens);
      }

      // Boxy widebody rally side skirts & flared fenders
      for (const side of [-1, 1]) {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 1.66), mats.secondaryMat);
        skirt.position.set(side * 0.80, 0.56, 0.04);
        skirt.castShadow = castShadow;
        chassisGroup.add(skirt);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.10, 1.56), mats.accentMat);
        stripe.position.set(side * 0.80, 0.64, 0.04);
        chassisGroup.add(stripe);
      }

      // Chunky rally rear hatchback deck + double-element WRC rear wing!
      const rearHatch = new THREE.Mesh(createExtrudedSideProfile([
        [0.44, 0.38],
        [0.50, 1.04],
        [1.56, 0.96],
        [1.62, 0.38]
      ], 1.56, 0.09, 0.09), mats.primaryMat);
      rearHatch.castShadow = castShadow;
      chassisGroup.add(rearHatch);

      spoilerHeight = 1.56;
      const mainWing = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.10, 0.44), mats.accentMat);
      mainWing.position.set(0, spoilerHeight, 1.48);
      mainWing.rotation.x = 0.22;
      mainWing.castShadow = castShadow;
      chassisGroup.add(mainWing);
      const midWing = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 0.28), mats.secondaryMat);
      midWing.position.set(0, spoilerHeight - 0.22, 1.46);
      chassisGroup.add(midWing);
      for (const side of [-0.94, 0.94]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.52), mats.secondaryMat);
        plate.position.set(side, spoilerHeight - 0.16, 1.48);
        chassisGroup.add(plate);
      }
      exhaustPositions.push({ x: -0.48, y: 0.62, z: 1.72 }, { x: 0.48, y: 0.62, z: 1.72 });

    } else if (style === 'offroad') {
      // === VOLCANO DRIFT: Muscular Volcanic Trail Rock-Brawler ===
      const hood = new THREE.Mesh(createExtrudedSideProfile([
        [-1.62, 0.42],
        [-1.56, 0.86],
        [-0.96, 1.00],
        [-0.32, 0.96],
        [-0.32, 0.42]
      ], 1.38, 0.09, 0.09), mats.primaryMat);
      hood.position.y = liftY;
      hood.castShadow = castShadow;
      chassisGroup.add(hood);

      // Hood power-bulge vent
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.72), mats.secondaryMat);
      scoop.position.set(0, 1.02 + liftY, -0.94);
      chassisGroup.add(scoop);

      // Heavy steel brush guard & angled skid plate
      const skid = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 0.44), mats.chromeMat);
      skid.position.set(0, 0.42 + liftY, -1.72);
      skid.rotation.x = -0.42;
      chassisGroup.add(skid);
      const guard = createTubeMesh([
        new THREE.Vector3(-0.88, 0.50 + liftY, -1.62),
        new THREE.Vector3(-0.72, 0.90 + liftY, -1.80),
        new THREE.Vector3(0.72, 0.90 + liftY, -1.80),
        new THREE.Vector3(0.88, 0.50 + liftY, -1.62)
      ], 0.06, mats.darkMetalMat, 14, 7, castShadow);
      chassisGroup.add(guard);

      // Muscular side rock-sliders & fenders
      for (const side of [-1, 1]) {
        const sideBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.66), mats.primaryMat);
        sideBody.position.set(side * 0.78, 0.64 + liftY, 0.06);
        sideBody.castShadow = castShadow;
        chassisGroup.add(sideBody);
        const slider = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.60, 8), mats.accentMat);
        slider.rotation.x = Math.PI / 2;
        slider.position.set(side * 1.02, 0.44 + liftY, 0.06);
        chassisGroup.add(slider);
      }

      // Rear trail bed + slanted spare offroad tire + heavy roll exoskeleton!
      const rearBed = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 1.06), mats.primaryMat);
      rearBed.position.set(0, 0.68 + liftY, 1.04);
      rearBed.castShadow = castShadow;
      chassisGroup.add(rearBed);

      // Angled Spare Tire mounted on the rear!
      const spareTire = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.14, 8, 16), mats.darkMat);
      spareTire.position.set(0, 1.12 + liftY, 1.24);
      spareTire.rotation.x = 0.72;
      spareTire.castShadow = castShadow;
      chassisGroup.add(spareTire);
      const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), mats.accentMat);
      spareRim.position.set(0, 1.12 + liftY, 1.24);
      spareRim.rotation.x = Math.PI / 2 + 0.72;
      chassisGroup.add(spareRim);

      // Full roll-cage frame
      const cage = createTubeMesh([
        new THREE.Vector3(-0.68, 0.84 + liftY, 0.56),
        new THREE.Vector3(-0.62, 1.72 + liftY, 0.60),
        new THREE.Vector3(0.62, 1.72 + liftY, 0.60),
        new THREE.Vector3(0.68, 0.84 + liftY, 0.56)
      ], 0.06, mats.accentMat, 14, 7, castShadow);
      chassisGroup.add(cage);

      // Headlights
      for (const side of [-0.50, 0.50]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 10), mats.headlightMat);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(side, 0.78 + liftY, -1.66);
        chassisGroup.add(lamp);
      }
      exhaustPositions.push({ x: -0.58, y: 0.94 + liftY, z: 1.62 }, { x: 0.58, y: 0.94 + liftY, z: 1.62 });

    } else if (style === 'heavy') {
      // === TITAN CRUSHER: Armored Monster Bruiser with Exposed Chrome V8 Supercharger ===
      const hood = new THREE.Mesh(createExtrudedSideProfile([
        [-1.72, 0.42],
        [-1.68, 0.94],
        [-0.30, 1.02],
        [-0.30, 0.42]
      ], 1.62, 0.10, 0.10), mats.primaryMat);
      hood.position.y = liftY;
      hood.castShadow = castShadow;
      chassisGroup.add(hood);

      // Iconic Chrome V8 Supercharger Blower rising out of the hood!
      const blowerBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.30, 0.64), mats.chromeMat);
      blowerBase.position.set(0, 1.14 + liftY, -1.04);
      blowerBase.castShadow = castShadow;
      chassisGroup.add(blowerBase);
      const blowerScoop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.20, 0.54), mats.darkMetalMat);
      blowerScoop.position.set(0, 1.34 + liftY, -1.08);
      chassisGroup.add(blowerScoop);
      for (const bx of [-0.18, 0, 0.18]) {
        const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 10), mats.accentMat);
        intake.rotation.x = Math.PI / 2;
        intake.position.set(bx, 1.34 + liftY, -1.36);
        chassisGroup.add(intake);
      }

      // Heavy steel bulldozer ram front bumper
      const ram = new THREE.Mesh(createExtrudedPlanShape([
        [-1.12, -1.94], [1.12, -1.94], [0.98, -1.58], [-0.98, -1.58]
      ], 0.36, 0.04, 0.04), mats.chromeMat);
      ram.position.set(0, 0.36 + liftY, 0);
      ram.castShadow = castShadow;
      chassisGroup.add(ram);

      // Armored side plates + chrome side exhaust headers
      for (const side of [-1, 1]) {
        const armor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 1.80), mats.primaryMat);
        armor.position.set(side * 0.88, 0.68 + liftY, 0.06);
        armor.castShadow = castShadow;
        chassisGroup.add(armor);
        const sidePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.56, 10), mats.chromeMat);
        sidePipe.rotation.x = Math.PI / 2;
        sidePipe.position.set(side * 1.16, 0.50 + liftY, 0.12);
        chassisGroup.add(sidePipe);
      }

      // Massive armored rear tailgate & heavy twin turbo thrusters
      const rearArmor = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.66, 1.14), mats.primaryMat);
      rearArmor.position.set(0, 0.78 + liftY, 1.08);
      rearArmor.castShadow = castShadow;
      chassisGroup.add(rearArmor);

      const rollBar = createTubeMesh([
        new THREE.Vector3(-0.76, 0.96 + liftY, 0.58),
        new THREE.Vector3(-0.68, 1.78 + liftY, 0.64),
        new THREE.Vector3(0.68, 1.78 + liftY, 0.64),
        new THREE.Vector3(0.76, 0.96 + liftY, 0.58)
      ], 0.085, mats.secondaryMat, 14, 8, castShadow);
      chassisGroup.add(rollBar);

      const heavyWing = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.14, 0.44), mats.accentMat);
      heavyWing.position.set(0, 1.42 + liftY, 1.56);
      heavyWing.castShadow = castShadow;
      chassisGroup.add(heavyWing);

      // Heavy rectangular quad headlights
      for (const side of [-0.62, 0.62]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.14), mats.headlightMat);
        lamp.position.set(side, 0.84 + liftY, -1.72);
        chassisGroup.add(lamp);
      }
      exhaustPositions.push({ x: -0.54, y: 0.94 + liftY, z: 1.72 }, { x: 0.54, y: 0.94 + liftY, z: 1.72 });

    } else if (style === 'formula') {
      // === APEX FLASH: Open-Wheel Cartoon F1 Grand Prix Racer ===
      // Needle-sculpted tapered F1 nose cone
      const noseGeo = createExtrudedSideProfile([
        [-1.98, 0.34],
        [-1.50, 0.56, -0.45, 0.76],
        [-0.25, 0.76],
        [-0.25, 0.34]
      ], 0.76, 0.08, 0.08);
      const nose = new THREE.Mesh(noseGeo, mats.primaryMat);
      nose.castShadow = castShadow;
      chassisGroup.add(nose);

      // Wide multi-plane sculpted F1 front wing + vertical endplates
      const fWingMain = new THREE.Mesh(createExtrudedPlanShape([
        [-1.16, -2.02], [1.16, -2.02], [1.06, -1.56], [-1.06, -1.56]
      ], 0.08, 0.02, 0.02), mats.accentMat);
      fWingMain.position.set(0, 0.24, 0);
      fWingMain.castShadow = castShadow;
      chassisGroup.add(fWingMain);
      const fWingFlap = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.06, 0.22), mats.secondaryMat);
      fWingFlap.position.set(0, 0.35, -1.66);
      fWingFlap.rotation.x = 0.24;
      chassisGroup.add(fWingFlap);
      for (const side of [-1.14, 1.14]) {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.52), mats.primaryMat);
        ep.position.set(side, 0.36, -1.78);
        chassisGroup.add(ep);
      }

      // Contoured F1 sidepods with dark radiator intakes
      const podGeo = createExtrudedSideProfile([
        [-0.64, 0.34],
        [-0.50, 0.78, 0.36, 0.80],
        [1.18, 0.74, 1.62, 0.52],
        [1.62, 0.34]
      ], 0.44, 0.07, 0.06);
      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(podGeo, mats.primaryMat);
        pod.position.set(side * 0.66, 0, 0);
        pod.castShadow = castShadow;
        chassisGroup.add(pod);
        const rad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.08), mats.darkMat);
        rad.position.set(side * 0.66, 0.56, -0.60);
        chassisGroup.add(rad);
      }

      // Iconic overhead F1 Airbox Intake Scoop & Engine Cowling Shark-Fin!
      const engineCover = new THREE.Mesh(createExtrudedSideProfile([
        [0.40, 0.42],
        [0.44, 1.54],
        [0.84, 1.48, 1.58, 0.82],
        [1.58, 0.42]
      ], 0.62, 0.08, 0.08), mats.primaryMat);
      engineCover.castShadow = castShadow;
      chassisGroup.add(engineCover);
      const airboxHole = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.22, 0.10), mats.darkMat);
      airboxHole.position.set(0, 1.38, 0.40);
      chassisGroup.add(airboxHole);

      // F1 Bi-Plane DRS Rear Wing with tall endplates
      spoilerHeight = 1.58;
      const drsBottom = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.08, 0.42), mats.secondaryMat);
      drsBottom.position.set(0, spoilerHeight - 0.14, 1.58);
      drsBottom.castShadow = castShadow;
      chassisGroup.add(drsBottom);
      const drsTop = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.07, 0.28), mats.accentMat);
      drsTop.position.set(0, spoilerHeight + 0.08, 1.66);
      drsTop.rotation.x = 0.25;
      chassisGroup.add(drsTop);
      for (const side of [-0.98, 0.98]) {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.56), mats.primaryMat);
        ep.position.set(side, spoilerHeight - 0.16, 1.60);
        chassisGroup.add(ep);
      }

      // Nose LED strips
      for (const side of [-0.24, 0.24]) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.20), mats.headlightMat);
        led.position.set(side, 0.56, -1.66);
        chassisGroup.add(led);
      }
      exhaustPositions.push({ x: 0, y: 0.66, z: 1.72 });

    } else if (style === 'dune') {
      // === DUNE HOPPER: Desert Baja Sand-Rail Buggy ===
      // Sleek pointed desert nose cowl
      const noseCowl = new THREE.Mesh(createExtrudedSideProfile([
        [-1.72, 0.44],
        [-1.24, 0.80, -0.34, 0.90],
        [-0.34, 0.44]
      ], 1.12, 0.09, 0.09), mats.primaryMat);
      noseCowl.position.y = liftY;
      noseCowl.castShadow = castShadow;
      chassisGroup.add(noseCowl);

      // Exposed Desert Tubular Space-Frame Exoskeleton!
      for (const side of [-1, 1]) {
        const upperRail = createTubeMesh([
          new THREE.Vector3(side * 0.52, 0.72 + liftY, -1.36),
          new THREE.Vector3(side * 0.66, 1.02 + liftY, -0.44),
          new THREE.Vector3(side * 0.60, 1.74 + liftY, 0.46),
          new THREE.Vector3(side * 0.58, 1.12 + liftY, 1.48),
          new THREE.Vector3(side * 0.64, 0.56 + liftY, 1.48)
        ], 0.052, mats.secondaryMat, 20, 7, castShadow);
        chassisGroup.add(upperRail);

        const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 1.38), mats.primaryMat);
        sidePanel.position.set(side * 0.68, 0.58 + liftY, 0.08);
        chassisGroup.add(sidePanel);
      }
      // Roof crossbar + 3 Baja Desert Floodlights!
      const roofBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.24, 8), mats.secondaryMat);
      roofBar.rotation.z = Math.PI / 2;
      roofBar.position.set(0, 1.74 + liftY, 0.46);
      chassisGroup.add(roofBar);
      for (const lx of [-0.36, 0, 0.36]) {
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.14, 10), mats.darkMetalMat);
        housing.rotation.x = Math.PI / 2;
        housing.position.set(lx, 1.84 + liftY, 0.42);
        chassisGroup.add(housing);
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), mats.headlightMat);
        lens.position.set(lx, 1.84 + liftY, 0.35);
        chassisGroup.add(lens);
      }

      // Desert whip antenna + orange pennant flag!
      const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 1.35, 6), mats.chromeMat);
      whip.position.set(-0.62, 1.56 + liftY, 1.42);
      whip.rotation.x = -0.18;
      chassisGroup.add(whip);
      const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 3), mats.accentMat);
      pennant.rotation.x = Math.PI / 2;
      pennant.position.set(-0.62, 2.12 + liftY, 1.66);
      chassisGroup.add(pennant);

      // Exposed rear air-cooled engine + chrome roll bumper
      const eng = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.48, 0.78), mats.chromeMat);
      eng.position.set(0, 0.72 + liftY, 1.12);
      eng.castShadow = castShadow;
      chassisGroup.add(eng);
      const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 0.42), mats.accentMat);
      frontSkid.position.set(0, 0.40 + liftY, -1.72);
      frontSkid.rotation.x = -0.35;
      chassisGroup.add(frontSkid);

      // Nose lamps
      for (const side of [-0.36, 0.36]) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mats.headlightMat);
        lamp.position.set(side, 0.66 + liftY, -1.68);
        chassisGroup.add(lamp);
      }
      exhaustPositions.push({ x: -0.44, y: 0.96 + liftY, z: 1.64 }, { x: 0.44, y: 0.96 + liftY, z: 1.64 });

    } else {
      // === NEON DRIFTER ('cyberdrift'): Futuristic Synthwave Cyber-Drift Roadster ===
      const noseGeo = createExtrudedSideProfile([
        [-1.84, 0.34],
        [-1.36, 0.64],
        [-0.32, 0.80],
        [-0.32, 0.34]
      ], 1.44, 0.07, 0.07);
      const nose = new THREE.Mesh(noseGeo, mats.primaryMat);
      nose.castShadow = castShadow;
      chassisGroup.add(nose);

      // Full-width glowing cyan front LED lightbar!
      const frontBar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 0.10), mats.neonMat);
      frontBar.position.set(0, 0.54, -1.82);
      chassisGroup.add(frontBar);

      // Floating aero side-blades + neon underglow rails
      for (const side of [-1, 1]) {
        const blade = new THREE.Mesh(createExtrudedSideProfile([
          [-1.08, 0.36],
          [-0.86, 0.74],
          [0.98, 0.86],
          [1.64, 0.72],
          [1.64, 0.36]
        ], 0.34, 0.05, 0.05), mats.secondaryMat);
        blade.position.set(side * 0.82, 0, 0);
        blade.castShadow = castShadow;
        chassisGroup.add(blade);

        const sideNeon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.28), mats.neonMat);
        sideNeon.position.set(side * 1.01, 0.62, 0.06);
        chassisGroup.add(sideNeon);

        const underNeon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 2.20), mats.neonMat);
        underNeon.position.set(side * 0.94, 0.24, 0.06);
        chassisGroup.add(underNeon);
      }

      // Sculpted angular rear cyber deck + twin swept shark-fin stabilizers + wide neon wing
      const rearCyber = new THREE.Mesh(createExtrudedSideProfile([
        [0.44, 0.38],
        [0.56, 1.02],
        [1.66, 0.86],
        [1.66, 0.38]
      ], 1.38, 0.07, 0.07), mats.primaryMat);
      rearCyber.castShadow = castShadow;
      chassisGroup.add(rearCyber);

      spoilerHeight = 1.56;
      const cyberWing = new THREE.Mesh(createExtrudedPlanShape([
        [-1.12, -0.22], [1.12, -0.22], [0.98, 0.22], [-0.98, 0.22]
      ], 0.09, 0.02, 0.02), mats.secondaryMat);
      cyberWing.position.set(0, spoilerHeight, 1.54);
      cyberWing.rotation.x = 0.14;
      cyberWing.castShadow = castShadow;
      chassisGroup.add(cyberWing);
      const wingNeonEdge = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.05, 0.06), mats.neonMat);
      wingNeonEdge.position.set(0, spoilerHeight + 0.04, 1.76);
      chassisGroup.add(wingNeonEdge);

      for (const side of [-0.74, 0.74]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.66, 0.56), mats.primaryMat);
        fin.position.set(side, spoilerHeight - 0.28, 1.44);
        fin.rotation.x = -0.22;
        chassisGroup.add(fin);
      }
      exhaustPositions.push({ x: -0.44, y: 0.72, z: 1.74 }, { x: 0.44, y: 0.72, z: 1.74 });
    }

    // ---- 3. REAR BUMPER, DIFFUSER, TAIL/BRAKE LIGHTS & DUAL-LAYER TURBO EXHAUSTS ----
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.94, 0.22, 0.24), mats.darkMetalMat);
    rearBumper.position.set(0, 0.42 + liftY, 1.62);
    chassisGroup.add(rearBumper);

    // Glowing Red Tail / Brake Lights positioned flush on outer rear fascia (never clipped!)
    const tailZ = style === 'aero' || style === 'cyberdrift' ? 1.75 : (style === 'heavy' ? 1.70 : 1.71);
    if (style === 'cyberdrift') {
      const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.11, 0.08), mats.brakeLightMat);
      tailBar.position.set(0, 0.80 + liftY, tailZ);
      chassisGroup.add(tailBar);
    } else {
      for (const side of [-0.50, 0.50]) {
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.17, 0.08), mats.darkMat);
        bezel.position.set(side, 0.74 + liftY, tailZ - 0.02);
        chassisGroup.add(bezel);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), mats.brakeLightMat);
        tail.position.set(side, 0.74 + liftY, tailZ + 0.01);
        chassisGroup.add(tail);
      }
    }

    // Chrome Exhaust Pipes + Dual-Layer Turbo Flames (outer cyan/orange + inner hot white core)
    const pipeGeo = new THREE.CylinderGeometry(0.10, 0.135, 0.56, 10);
    pipeGeo.rotateX(Math.PI / 2 - 0.14);
    const outerFlameGeo = new THREE.ConeGeometry(0.18, 1.05, 8);
    outerFlameGeo.rotateX(Math.PI / 2);
    const innerFlameGeo = new THREE.ConeGeometry(0.095, 0.68, 8);
    innerFlameGeo.rotateX(Math.PI / 2);

    const exhaustFlames = [];
    for (const ep of exhaustPositions) {
      const pipe = new THREE.Mesh(pipeGeo, mats.chromeMat);
      pipe.position.set(ep.x, ep.y, ep.z - 0.06);
      pipe.castShadow = castShadow;
      chassisGroup.add(pipe);

      const tip = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.024, 6, 12), mats.darkMat);
      tip.position.set(ep.x, ep.y + 0.04, ep.z + 0.20);
      chassisGroup.add(tip);

      const flameGroup = new THREE.Group();
      flameGroup.position.set(ep.x, ep.y + 0.02, ep.z + 0.68);
      const outer = new THREE.Mesh(
        outerFlameGeo,
        new THREE.MeshBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.88 })
      );
      const inner = new THREE.Mesh(
        innerFlameGeo,
        new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.95 })
      );
      inner.position.z = -0.14;
      flameGroup.add(outer, inner);
      flameGroup.userData.outerMat = outer.material;
      flameGroup.visible = false;
      exhaustFlames.push(flameGroup);
      chassisGroup.add(flameGroup);
    }

    // ---- 4. COCKPIT TUB, BUCKET SEAT, DASHBOARD GAUGES & SCULPTED STEERING WHEEL ----
    const cockpitFloor = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.10, 1.18), mats.darkMat);
    cockpitFloor.position.set(0, 0.44 + liftY, -0.04);
    chassisGroup.add(cockpitFloor);

    // Sculpted Racing Bucket Seat (cushion + reclined backrest + side bolsters + headrest)
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.56), mats.darkMat);
    seatCushion.position.set(0, 0.54 + liftY, 0.14);
    chassisGroup.add(seatCushion);

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.72, 0.16), mats.darkMat);
    seatBack.position.set(0, 0.90 + liftY, 0.42);
    seatBack.rotation.x = -0.22;
    chassisGroup.add(seatBack);

    for (const side of [-0.36, 0.36]) {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.26), mats.accentMat);
      bolster.position.set(side, 0.84 + liftY, 0.34);
      bolster.rotation.x = -0.22;
      chassisGroup.add(bolster);
    }

    // Dashboard Hood + Illuminated Speedometer Gauge Cluster
    const dashHousing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.32), mats.darkMat);
    dashHousing.position.set(0, 0.90 + liftY, -0.46);
    chassisGroup.add(dashHousing);
    const dashTex = createDashboardTexture(kartConfig.accentColor);
    const dashFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.22),
      new THREE.MeshBasicMaterial({ map: dashTex })
    );
    dashFace.position.set(0, 0.91 + liftY, -0.295);
    dashFace.rotation.x = -0.35;
    chassisGroup.add(dashFace);

    // Steering Column & Sculpted 3-Spoke Racing Wheel
    const steeringColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.46, 8), mats.darkMetalMat);
    steeringColumn.position.set(0, 0.96 + liftY, -0.36);
    steeringColumn.rotation.x = 0.72;
    chassisGroup.add(steeringColumn);

    const steeringWheel = new THREE.Group();
    steeringWheel.position.set(0, 1.06 + liftY, -0.24);
    steeringWheel.rotation.x = -0.48;
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.04, 8, 18), mats.darkMat);
    const topCenterMark = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.085, 0.085), mats.accentMat);
    topCenterMark.position.y = 0.23;
    const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10), mats.chromeMat);
    wheelHub.rotation.x = Math.PI / 2;
    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.048, 0.036), mats.accentMat);
    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.20, 0.036), mats.accentMat);
    spokeV.position.y = -0.10;
    steeringWheel.add(wheelRim, topCenterMark, wheelHub, spokeH, spokeV);
    chassisGroup.add(steeringWheel);

    // ---- 5. PROPORTIONAL 3D CARTOON DRIVER SEATED IN COCKPIT ----
    const seatAnchor = new THREE.Vector3(0, 0.62 + liftY, 0.18);
    const driver = buildCartoonDriver(kartConfig, mats, seatAnchor, steeringWheel.position, castShadow);
    chassisGroup.add(driver.driverRoot);
    driver.updateArmsToSteeringWheel(steeringWheel, 0.23);

    // ---- 6. FOUR CHUNKY 3D WHEELS + VISIBLE SUSPENSION A-ARMS & COIL SHOCKS ----
    const wheelRadius = (style === 'offroad' || style === 'dune') ? 0.54 : (style === 'heavy' ? 0.53 : 0.43);
    const wheelWidth = (style === 'heavy' || style === 'dune') ? 0.46 : (style === 'offroad' ? 0.42 : 0.36);
    const trackHalfX = style === 'heavy' ? 1.20 : (style === 'formula' ? 1.14 : 1.08);

    const frontPivots = [];
    const wheelMeshes = [];
    const wheelPositions = [
      { x: -trackHalfX, y: wheelRadius, z: -1.16, front: true },
      { x: trackHalfX, y: wheelRadius, z: -1.16, front: true },
      { x: -(trackHalfX + 0.06), y: wheelRadius + 0.03, z: 1.06, front: false },
      { x: trackHalfX + 0.06, y: wheelRadius + 0.03, z: 1.06, front: false }
    ];

    for (const wp of wheelPositions) {
      const side = Math.sign(wp.x);
      const wSpin = buildDetailedWheel(wheelRadius, wheelWidth, style, mats, tireTreadTex, castShadow, side);

      // Visible 3D suspension A-arm & bright coil-over shock strut attached to chassis
      const innerMount = new THREE.Vector3(side * (baseW * 0.38), 0.44 + liftY, wp.z);
      const outerHub = new THREE.Vector3(wp.x - side * (wheelWidth * 0.42), wp.y, wp.z);
      addCylinderBetween(chassisGroup, innerMount, outerHub, 0.042, 0.042, mats.darkMetalMat, 6);

      const shockTop = new THREE.Vector3(side * (baseW * 0.34), 0.84 + liftY, wp.z);
      const shockBot = new THREE.Vector3(
        THREE.MathUtils.lerp(innerMount.x, outerHub.x, 0.68),
        wp.y + 0.04,
        wp.z
      );
      addCylinderBetween(chassisGroup, shockTop, shockBot, 0.055, 0.055, mats.springMat, 8);

      if (wp.front) {
        const pivot = new THREE.Group();
        pivot.position.set(wp.x, wp.y, wp.z);
        pivot.add(wSpin);
        root.add(pivot);
        frontPivots.push(pivot);
      } else {
        wSpin.position.set(wp.x, wp.y, wp.z);
        root.add(wSpin);
      }
      wheelMeshes.push(wSpin);
    }

    // ---- 7. DRIFT SPARKS ----
    const sparkGeo = new THREE.OctahedronGeometry(0.22, 0);
    const driftSparks = [];
    for (const side of [-1, 1]) {
      const spark = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.92 })
      );
      spark.position.set(side * trackHalfX, 0.24, 1.48);
      spark.visible = false;
      driftSparks.push(spark);
      root.add(spark);
    }

    // ---- 8. BATTLE POWER-UP VISUALS (Bubble Shield, Magnet Ring, Foam Wrap) ----
    const shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.38, 18, 14),
      new THREE.MeshPhongMaterial({
        color: 0x60a5fa,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.34,
        shininess: 120,
        depthWrite: false
      })
    );
    shieldMesh.position.set(0, 1.08, 0);
    shieldMesh.visible = false;
    root.add(shieldMesh);

    const magnetRingMesh = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.10, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffbe0b, transparent: true, opacity: 0.85 })
    );
    magnetRingMesh.rotation.x = Math.PI / 2;
    magnetRingMesh.position.set(0, 0.65, 0);
    magnetRingMesh.visible = false;
    root.add(magnetRingMesh);

    const foamWrapGroup = new THREE.Group();
    const foamBubbleMat = new THREE.MeshLambertMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.92 });
    const foamOffsets = [
      [-0.7, 1.0, -0.4, 0.42],
      [0.7, 1.1, 0.2, 0.48],
      [0.0, 1.45, -0.1, 0.52],
      [-0.5, 0.85, 0.8, 0.38],
      [0.55, 0.9, -0.9, 0.36]
    ];
    for (const [fx, fy, fz, fr] of foamOffsets) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(fr, 8, 8), foamBubbleMat);
      b.position.set(fx, fy, fz);
      foamWrapGroup.add(b);
    }
    foamWrapGroup.visible = false;
    root.add(foamWrapGroup);

    // Soft Ground Contact Shadow / Ambient Occlusion Disc directly beneath chassis (enhances grounding on ALL presets!)
    const contactShadowGeo = new THREE.PlaneGeometry(3.15, 4.45);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.position.set(0, 0.05, 0.04);
    root.add(contactShadow);

    // Volumetric Night Headlight Cones + Soft Ground Beam Pool (toggled visible in Night Mode — 0 draw calls during daytime!)
    const headlightBeams = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff4c2,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const coneGeo = new THREE.ConeGeometry(1.45, 9.5, 10, 1, true);
    coneGeo.translate(0, -4.75, 0);
    coneGeo.rotateX(Math.PI / 2 - 0.12);
    for (const side of [-0.52, 0.52]) {
      const cone = new THREE.Mesh(coneGeo, beamMat);
      cone.position.set(side, 0.62 + liftY, -1.72);
      headlightBeams.add(cone);
    }
    const groundBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 10.5),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        color: 0xfff1b8,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    groundBeam.rotation.x = -Math.PI / 2;
    groundBeam.position.set(0, 0.12, -6.5);
    headlightBeams.add(groundBeam);
    headlightBeams.visible = false;
    chassisGroup.add(headlightBeams);

    return {
      root,
      chassisGroup,
      contactShadow,
      headlightBeams,
      headlightMat: mats.headlightMat,
      steeringWheel,
      driverRoot: driver.driverRoot,
      driverTorso: driver.torsoGroup,
      driverHead: driver.headGroup,
      driverFlutter: driver.flutterAccessory,
      updateArmsToSteeringWheel: driver.updateArmsToSteeringWheel,
      brakeLightMat: mats.brakeLightMat,
      frontPivots,
      wheelMeshes,
      wheelRadius,
      exhaustFlames,
      driftSparks,
      shieldMesh,
      magnetRingMesh,
      foamWrapGroup
    };
  }

  /**
   * Living showcase idle animation for Garage & Main Menu display
   */
  function animateShowcaseKart(built, timeSec) {
    if (!built || !built.chassisGroup) return;
    // Subtle engine hum & driver breathing/looking around
    built.chassisGroup.position.y = Math.sin(timeSec * 14) * 0.008 + Math.sin(timeSec * 2.2) * 0.012;
    if (built.driverHead) {
      built.driverHead.rotation.y = Math.sin(timeSec * 1.15) * 0.18;
      built.driverHead.rotation.z = Math.sin(timeSec * 0.8) * 0.04;
    }
    if (built.steeringWheel) {
      built.steeringWheel.rotation.z = Math.sin(timeSec * 1.15) * 0.14;
    }
    if (built.driverTorso) {
      built.driverTorso.rotation.z = Math.sin(timeSec * 1.15) * 0.03;
    }
    if (built.driverFlutter) {
      built.driverFlutter.rotation.x = Math.sin(timeSec * 5.0) * 0.08;
    }
    if (built.updateArmsToSteeringWheel && built.steeringWheel) {
      built.updateArmsToSteeringWheel(built.steeringWheel, 0.23);
    }
  }

  // ===================== KART VEHICLE SIMULATION & LIVE ANIMATIONS =====================

  class KartVehicle {
    constructor(kartConfig, options = {}) {
      this.config = kartConfig;
      this.isPlayer = Boolean(options.isPlayer);
      this.isBoss = Boolean(options.isBoss);
      this.name = options.name || kartConfig.driver;
      this.kartName = kartConfig.name;
      this.paintHex = options.paintHex ?? null;
      this.minimapColor = options.minimapColor || ('#' + (this.paintHex ?? kartConfig.primaryColor).toString(16).padStart(6, '0'));

      // Balanced 5-axis Kart Upgrades (Mesin, Turbo, Ban, Handling, Durability) with anti-OP ceilings
      const up = options.upgrades || { engine: 0, turbo: 0, tires: 0, handling: 0, durability: 0 };
      const durLvl = up.durability ?? up.armor ?? 0;
      const baseP = kartConfig.physics;
      this.effectivePhysics = {
        ...baseP,
        maxSpeed: Math.min(68.5, baseP.maxSpeed + (up.engine || 0) * 1.65),
        acceleration: Math.min(48.0, baseP.acceleration + (up.turbo || 0) * 1.85),
        boostPower: Math.min(25.5, baseP.boostPower + (up.turbo || 0) * 1.1),
        turnRate: Math.min(3.05, baseP.turnRate + (up.handling || 0) * 0.10),
        driftChargeRate: Math.min(1.80, (baseP.driftChargeRate ?? 1.0) + (up.tires || 0) * 0.10),
        offroadGrip: Math.min(0.98, (baseP.offroadGrip ?? 0.74) + (up.tires || 0) * 0.045),
        iceGrip: Math.min(0.98, (baseP.iceGrip ?? 0.80) + (up.tires || 0) * 0.05),
        durabilityFactor: Math.min(1.0, (baseP.durabilityFactor ?? 0.75) + durLvl * 0.07)
      };

      this.skinId = options.skinId || 'classic';
      const built = buildKartMesh(kartConfig, this.paintHex, options.castShadow !== false, this.skinId);
      this.mesh = built.root;
      this.chassisGroup = built.chassisGroup;
      this.contactShadow = built.contactShadow;
      this.headlightBeams = built.headlightBeams;
      this.headlightMat = built.headlightMat;
      this.steeringWheel = built.steeringWheel;
      this.driverRoot = built.driverRoot;
      this.driverTorso = built.driverTorso;
      this.driverHead = built.driverHead;
      this.driverFlutter = built.driverFlutter;
      this.updateArmsToSteeringWheel = built.updateArmsToSteeringWheel;
      this.brakeLightMat = built.brakeLightMat;
      this.frontPivots = built.frontPivots;
      this.wheelMeshes = built.wheelMeshes;
      this.wheelRadius = built.wheelRadius;
      this.exhaustFlames = built.exhaustFlames;
      this.driftSparks = built.driftSparks;
      this.shieldMesh = built.shieldMesh;
      this.magnetRingMesh = built.magnetRingMesh;
      this.foamWrapGroup = built.foamWrapGroup;

      // Physics state
      this.position = new THREE.Vector3();
      this.yaw = 0;
      this.speed = 0;
      this.steerVisual = 0;
      this.wheelSpin = 0;

      // Suspension, pitch, 3D slope/banking & ballistic jump state
      this.suspOffset = 0;
      this.suspVel = 0;
      this.chassisPitch = 0;
      this.prevRoadY = 0;
      this.velY = 0;
      this.isAirborne = false;
      this.airTime = 0;
      this.jumpCooldown = 0;
      this.roadPitchVisual = 0;
      this.roadBankVisual = 0;
      this.isBrakingVisual = false;
      this._wasBoosting = false;

      // Drift & boost state
      this.isDrifting = false;
      this.driftDir = 0;
      this.driftCharge = 0;
      this.driftVisualAngle = 0;
      this.boostTimer = 0;
      this.boostCooldown = 0;
      this.offRoad = false;
      this.surfaceGrip = 1.0;

      // Battle Power-Up state
      this.heldPowerup = null;
      this.powerupCooldown = 0;
      this.shieldTimer = 0;
      this.magnetTimer = 0;
      this.foamSlowTimer = 0;
      this.spinTimer = 0;
      this.spinVisualAngle = 0;
      this.paintTimer = 0;
      this.hitImmunityTimer = 0;
      this.obstacleHitCooldown = 0;
      this.inShortcut = false;
      this.inAltRoute = false;
      this.discoveredShortcut = false;
      this.coinsCollected = 0;
      this.battleHits = 0;

      // Track & race progress state
      this.trackIndex = -1;
      this.trackProgress = 0;
      this.prevTrackProgress = 0;
      this.signedLateral = 0;
      this.wrongWay = false;

      this.lap = 1;
      this.lapStarted = false;
      this.checkpointMask = 0;
      this.lapStartTime = 0;
      this.bestLapTime = null;
      this.finished = false;
      this.finishTime = null;
      this.finishOrder = 0;
      this.positionRank = 1;
      this._effectAnimTime = 0;
    }

    setNightLights(isNight) {
      const on = Boolean(isNight);
      if (this.headlightBeams) this.headlightBeams.visible = on;
      if (this.headlightMat) this.headlightMat.emissiveIntensity = on ? 2.4 : 1.15;
    }

    placeAt(pos, yaw, trackIndex) {
      this.position.copy(pos);
      this.prevRoadY = pos.y;
      this.yaw = yaw;
      this.speed = 0;
      this.steerVisual = 0;
      this.suspOffset = 0;
      this.suspVel = 0;
      this.chassisPitch = 0;
      this.velY = 0;
      this.isAirborne = false;
      this.airTime = 0;
      this.jumpCooldown = 0;
      this.roadPitchVisual = 0;
      this.roadBankVisual = 0;
      this.isBrakingVisual = false;
      this._wasBoosting = false;
      this.isDrifting = false;
      this.driftDir = 0;
      this.driftCharge = 0;
      this.driftVisualAngle = 0;
      this.boostTimer = 0;
      this.boostCooldown = 0;
      this.offRoad = false;
      this.surfaceGrip = 1.0;

      this.heldPowerup = null;
      this.powerupCooldown = 0;
      this.shieldTimer = 0;
      this.magnetTimer = 0;
      this.foamSlowTimer = 0;
      this.spinTimer = 0;
      this.spinVisualAngle = 0;
      this.paintTimer = 0;
      this.hitImmunityTimer = 0;
      this.obstacleHitCooldown = 0;
      this.inShortcut = false;
      this.inAltRoute = false;
      this.discoveredShortcut = false;
      this.coinsCollected = 0;
      this.battleHits = 0;

      this.trackIndex = trackIndex;
      this.trackProgress = 0.98;
      this.prevTrackProgress = 0.98;
      this.wrongWay = false;

      this.lap = 1;
      this.lapStarted = false;
      this.checkpointMask = 0;
      this.lapStartTime = 0;
      this.bestLapTime = null;
      this.finished = false;
      this.finishTime = null;
      this.finishOrder = 0;

      this._syncMesh(0);
    }

    getForwardVector(target = new THREE.Vector3()) {
      return target.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    }

    getSpeedKmh() {
      return Math.round(Math.abs(this.speed) * 2.45);
    }

    getRaceScore(totalLaps) {
      if (this.finished) {
        return totalLaps + 10 - this.finishOrder * 0.05;
      }
      const lapProg = this.lapStarted
        ? this.trackProgress
        : (this.trackProgress > 0.5 ? this.trackProgress - 1 : this.trackProgress);
      return (this.lap - 1) + lapProg;
    }

    triggerBoost(duration = 1.0, onBoostCallback = null) {
      this.boostTimer = Math.max(this.boostTimer, duration);
      this.foamSlowTimer = 0;
      // Sporty upward suspension hop impulse when turbo engages!
      this.suspVel = Math.max(this.suspVel, 1.35);
      if (onBoostCallback) onBoostCallback();
    }

    applyBattleEffect(effectType, baseDuration) {
      if (this.finished) return 'immune';

      if (this.shieldTimer > 0) {
        this.shieldTimer = 0;
        this.hitImmunityTimer = Math.max(this.hitImmunityTimer, 1.5);
        return 'shielded';
      }

      if (this.hitImmunityTimer > 0) {
        return 'immune';
      }

      const durability = this.effectivePhysics.durabilityFactor ?? 0.75;
      const durationScale = 1.18 - durability * 0.42;
      const finalDur = Math.max(0.85, baseDuration * durationScale);

      if (effectType === 'foam') {
        this.foamSlowTimer = Math.max(this.foamSlowTimer, finalDur);
        this.speed *= 0.62;
        this.suspVel -= 1.2;
      } else if (effectType === 'banana') {
        this.spinTimer = Math.max(this.spinTimer, finalDur);
        this.isDrifting = false;
        this.driftCharge = 0;
        this.speed *= 0.56;
        this.suspVel += 1.6;
      } else if (effectType === 'paint') {
        this.paintTimer = Math.max(this.paintTimer, finalDur);
      }

      this.hitImmunityTimer = finalDur + 2.2;
      return 'hit';
    }

    update(dt, input, track, raceContext) {
      this._effectAnimTime += dt;
      const p = this.effectivePhysics;
      const canDrive = raceContext.canDrive;
      const speedScale = input.speedMultiplier ?? 1.0;

      // Tick battle & jump timers
      if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.boostCooldown > 0) this.boostCooldown = Math.max(0, this.boostCooldown - dt);
      if (this.jumpCooldown > 0) this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
      if (this.powerupCooldown > 0) this.powerupCooldown = Math.max(0, this.powerupCooldown - dt);
      if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      if (this.foamSlowTimer > 0) this.foamSlowTimer = Math.max(0, this.foamSlowTimer - dt);
      if (this.paintTimer > 0) this.paintTimer = Math.max(0, this.paintTimer - dt);
      if (this.hitImmunityTimer > 0) this.hitImmunityTimer = Math.max(0, this.hitImmunityTimer - dt);

      const isSpinning = this.spinTimer > 0;
      if (isSpinning) {
        this.spinTimer = Math.max(0, this.spinTimer - dt);
        this.spinVisualAngle += dt * 9.5;
        if (this.spinTimer <= 0) {
          const twoPi = Math.PI * 2;
          this.spinVisualAngle = ((this.spinVisualAngle % twoPi) + twoPi) % twoPi;
          if (this.spinVisualAngle > Math.PI) this.spinVisualAngle -= twoPi;
        }
      } else {
        this.spinVisualAngle = THREE.MathUtils.lerp(this.spinVisualAngle, 0, Math.min(1, dt * 10));
      }

      let throttle = canDrive && !isSpinning ? (input.throttle || 0) : 0;
      let brake = canDrive && !isSpinning ? (input.brake || 0) : 0;
      let steer = canDrive && !isSpinning ? (input.steer || 0) : 0;
      let wantDrift = canDrive && !isSpinning ? Boolean(input.drift) : false;
      this.isBrakingVisual = brake > 0.1;

      if (!this.isPlayer && this.paintTimer > 0) {
        steer = THREE.MathUtils.clamp(steer + Math.sin(this._effectAnimTime * 7) * 0.32, -1, 1);
        throttle *= 0.86;
      }

      const isBoosting = this.boostTimer > 0;
      const offRoadGrip = p.offroadGrip ?? 0.74;
      const offRoadFactor = this.offRoad && !isBoosting ? offRoadGrip : 1.0;
      const foamFactor = this.foamSlowTimer > 0 ? 0.58 : 1.0;
      const maxSpd = (p.maxSpeed * speedScale * offRoadFactor * foamFactor) + (isBoosting ? p.boostPower : 0);

      // 1. Acceleration / Braking / Drag
      if (throttle > 0) {
        const accelBoost = isBoosting ? 1.55 : 1.0;
        this.speed += p.acceleration * throttle * accelBoost * dt;
      } else if (brake > 0) {
        if (this.speed > 1) this.speed -= p.brakePower * brake * dt;
        else this.speed -= p.acceleration * 0.65 * brake * dt;
      } else {
        const drag = isSpinning ? 26 : (this.offRoad ? 24 : 15);
        if (this.speed > 0) this.speed = Math.max(0, this.speed - drag * dt);
        else if (this.speed < 0) this.speed = Math.min(0, this.speed + drag * dt);
      }

      if (isBoosting && this.speed < maxSpd) {
        this.speed = Math.min(maxSpd, this.speed + p.boostPower * 2.2 * dt);
      }
      if (this.speed > maxSpd) {
        this.speed = THREE.MathUtils.lerp(this.speed, maxSpd, Math.min(1, dt * 4.5));
      }
      if (this.speed < -16) this.speed = -16;

      // 2. Drift System
      const minDriftSpeed = 18;
      const chargeRate = p.driftChargeRate ?? 1.0;
      if (wantDrift && this.speed > minDriftSpeed && (this.isDrifting || Math.abs(steer) > 0.15)) {
        if (!this.isDrifting) {
          this.isDrifting = true;
          this.driftDir = Math.sign(steer);
          this.driftCharge = 0;
          // Playful cartoon drift hop when entering a drift!
          this.suspVel = Math.max(this.suspVel, 1.45);
        }
        this.driftCharge = Math.min(1.8, this.driftCharge + dt * chargeRate);
        this.speed = Math.max(this.speed * (1 - 0.08 * dt), minDriftSpeed * 0.9);
      } else if (this.isDrifting) {
        if (this.driftCharge >= 0.62) {
          const boostDur = this.driftCharge >= 1.15 ? 1.2 : 0.75;
          this.triggerBoost(boostDur, raceContext.onBoost);
        }
        this.isDrifting = false;
        this.driftDir = 0;
        this.driftCharge = 0;
      }

      // 3. Steering & Ice Grip Physics
      const speedFactor = Math.min(1, Math.abs(this.speed) / 14);
      const reverseFlip = this.speed < -0.5 ? -1 : 1;
      const isIcy = this.surfaceGrip < 0.88;
      const effectiveIceGrip = isIcy ? THREE.MathUtils.lerp(this.surfaceGrip, 1.0, (p.iceGrip ?? 0.8) * 0.45) : 1.0;

      let effectiveSteer = steer;
      let turnRate = p.turnRate * effectiveIceGrip;
      if (this.isDrifting) {
        effectiveSteer = this.driftDir * 0.75 + steer * 0.48;
        turnRate *= p.driftTurnBonus;
      }

      this.yaw -= effectiveSteer * turnRate * speedFactor * reverseFlip * dt;
      this.steerVisual = THREE.MathUtils.lerp(this.steerVisual, steer, Math.min(1, dt * 12));

      const targetDriftAngle = this.isDrifting ? (-this.driftDir * (isIcy ? 0.36 : 0.30)) : 0;
      this.driftVisualAngle = THREE.MathUtils.lerp(this.driftVisualAngle, targetDriftAngle, Math.min(1, dt * 8));

      // 4. Move forward + lateral drift / ice slide
      const forward = this.getForwardVector();
      const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      this.position.addScaledVector(forward, this.speed * dt);
      if (this.isDrifting) {
        const iceSlideMult = isIcy ? 1.38 : 1.0;
        this.position.addScaledVector(rightVec, -this.driftDir * this.speed * p.driftSlide * 0.25 * iceSlideMult * dt);
      } else if (isIcy && Math.abs(steer) > 0.2 && this.speed > 20) {
        this.position.addScaledVector(rightVec, -steer * this.speed * (1 - effectiveIceGrip) * 0.28 * dt);
      }

      // 5. Track spline query, 3D slope/banking physics, ballistic jump & guaranteed barrier containment
      const q = track.queryPosition(this.position, this.trackIndex);
      this.trackIndex = q.index;
      this.signedLateral = q.signedLateral;
      this.offRoad = q.offRoad;
      this.inShortcut = Boolean(q.inShortcut);
      this.inAltRoute = Boolean(q.inAltRoute);
      this.surfaceZoneType = q.surfaceZoneType || null;
      this.surfaceGrip = q.surfaceGrip ?? 1.0;
      const zoneSpdMult = q.surfaceSpeedMult ?? 1.0;
      if (!this.isAirborne && canDrive && zoneSpdMult !== 1.0 && !isBoosting) {
        if (zoneSpdMult < 1.0 && this.speed > p.maxSpeed * zoneSpdMult) {
          this.speed = THREE.MathUtils.lerp(this.speed, p.maxSpeed * zoneSpdMult, Math.min(1, dt * 3.8));
        } else if (zoneSpdMult > 1.0 && this.speed > 18) {
          this.speed = Math.min(maxSpd + 6, this.speed + 8.5 * dt);
        }
      }

      const slopePitch = q.slopePitch || 0;
      const bankAngle = q.bankAngle || 0;

      // Roller-coaster gravity assist on steep climbs & drops (never stalls uphill!)
      if (!this.isAirborne && canDrive && Math.abs(slopePitch) > 0.035 && this.speed > 10) {
        if (slopePitch < 0) {
          // Exhilarating downhill acceleration on THE DROP!
          this.speed = Math.min(maxSpd + 11, this.speed + Math.sin(-slopePitch) * 14.5 * dt);
        } else {
          // Authentic climb weight without bogging down
          const minClimbSpd = p.maxSpeed * 0.78;
          if (this.speed > minClimbSpd) {
            this.speed = Math.max(minClimbSpd, this.speed - Math.sin(slopePitch) * 6.5 * dt);
          }
        }
      }

      // Trigger FINAL JUMP ballistic launch when crossing ramp crest!
      if (canDrive && !this.isAirborne && this.jumpCooldown <= 0 && q.inJumpLaunch && q.activeJumpZone) {
        const jz = q.activeJumpZone;
        this.isAirborne = true;
        this.airTime = 0;
        this.jumpCooldown = 2.8;
        this.isDrifting = false;
        this.driftCharge = 0;
        this.speed = Math.max(this.speed, jz.minLaunchSpeed || 54);
        this.velY = jz.launchVelY || 16.2;
        this.triggerBoost(1.15, null);
        if (raceContext.onJumpLaunch) raceContext.onJumpLaunch(this, jz);
      }

      const roadDeltaY = q.roadY - this.prevRoadY;
      this.prevRoadY = q.roadY;

      if (this.isAirborne) {
        this.airTime += dt;
        this.velY -= 31.5 * dt;
        this.position.y += this.velY * dt;

        // Smooth ballistic pitch in flight (nose up at launch -> level at apex -> slight nose down for landing)
        const airPitch = THREE.MathUtils.clamp(Math.atan2(this.velY, Math.max(24, this.speed)) * 0.85, -0.30, 0.42);
        this.roadPitchVisual = THREE.MathUtils.lerp(this.roadPitchVisual, airPitch, Math.min(1, dt * 8));
        this.roadBankVisual = THREE.MathUtils.lerp(this.roadBankVisual, 0, Math.min(1, dt * 6));

        // Stable non-penetrating landing onto deck with spring suspension squash!
        if (this.airTime > 0.16 && this.position.y <= q.roadY + 0.05) {
          const impactSpeed = Math.abs(this.velY);
          this.position.y = q.roadY + 0.04;
          this.velY = 0;
          this.isAirborne = false;
          this.suspVel = -Math.min(2.6, Math.max(0.85, impactSpeed * 0.14));
          if (raceContext.onJumpLand) raceContext.onJumpLand(this);
        }
      } else {
        if (Math.abs(roadDeltaY) > 0.008 && Math.abs(this.speed) > 8) {
          this.suspVel -= THREE.MathUtils.clamp(roadDeltaY * 10, -1.35, 1.35);
        }
        const targetY = q.roadY + 0.04;
        const smoothedY = THREE.MathUtils.lerp(this.position.y, targetY, Math.min(1, dt * 24));
        // Strictly prevent wheels/chassis from sinking below sloped or banked road surfaces!
        this.position.y = Math.max(targetY, smoothedY);

        this.roadPitchVisual = THREE.MathUtils.lerp(this.roadPitchVisual, slopePitch, Math.min(1, dt * 11));
        this.roadBankVisual = THREE.MathUtils.lerp(this.roadBankVisual, bankAngle, Math.min(1, dt * 10));
      }

      if (canDrive && this.isPlayer && this.inShortcut && !this.discoveredShortcut) {
        this.discoveredShortcut = true;
        this.coinsCollected += 5;
        if (raceContext.onSecretShortcutFound) raceContext.onSecretShortcutFound(this);
      }

      if (q.hitBarrier) {
        const sign = Math.sign(q.signedLateral) || 1;
        const clampedOffset = sign * (q.barrierLimit - 0.15);
        this.position.x = q.center.x + q.right.x * clampedOffset;
        this.position.z = q.center.z + q.right.z * clampedOffset;
        this.speed *= Math.max(0.65, 1 - 1.8 * dt);
        this.suspVel -= 0.7;
        const trackYaw = Math.atan2(-q.tangent.x, -q.tangent.z);
        let diff = trackYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 4.2);
      }

      if (canDrive && this.boostCooldown <= 0 && track.checkBoostPad(this.position)) {
        this.boostCooldown = 1.4;
        this.triggerBoost(1.15, raceContext.onBoost);
      }

      const headingDot = forward.dot(q.tangent);
      this.wrongWay = canDrive && !isSpinning && this.speed > 5 && headingDot < -0.45;

      // 6. Checkpoints & Laps
      this.prevTrackProgress = this.trackProgress;
      this.trackProgress = q.progress;

      if (canDrive && !this.finished) {
        if (!this.lapStarted) {
          if (this.prevTrackProgress > 0.7 && this.trackProgress < 0.25) {
            this.lapStarted = true;
            this.lapStartTime = raceContext.raceTime;
          }
        } else {
          if (this.trackProgress >= 0.16 && this.trackProgress < 0.46) this.checkpointMask |= 1;
          if (this.trackProgress >= 0.42 && this.trackProgress < 0.72) this.checkpointMask |= 2;
          if (this.trackProgress >= 0.68 && this.trackProgress < 0.94) this.checkpointMask |= 4;

          if (this.checkpointMask === 7 && this.prevTrackProgress > 0.80 && this.trackProgress < 0.22) {
            const lapDuration = raceContext.raceTime - this.lapStartTime;
            if (this.bestLapTime === null || lapDuration < this.bestLapTime) {
              this.bestLapTime = lapDuration;
            }
            this.lapStartTime = raceContext.raceTime;
            this.checkpointMask = 0;
            this.lap += 1;

            if (this.lap > raceContext.totalLaps) {
              this.finished = true;
              this.finishTime = raceContext.raceTime;
              if (raceContext.onFinish) raceContext.onFinish(this);
            } else {
              if (raceContext.onLapComplete) raceContext.onLapComplete(this);
            }
          }
        }
      }

      // 7. Wheel spin, spring suspension & full visual sync
      this.wheelSpin -= (this.speed * dt) / this.wheelRadius;
      this._syncMesh(dt);
    }

    _syncMesh(dt) {
      const safeDt = dt || 0.016;
      const absSpeed = Math.abs(this.speed);
      const speedNorm = Math.min(1, absSpeed / 48);
      const boosting = this.boostTimer > 0;

      // 1. Live Spring-Damper Suspension & Terrain Rumble
      const springK = 78;
      const damperC = 11.5;
      const accelY = -springK * this.suspOffset - damperC * this.suspVel;
      this.suspVel += accelY * safeDt;
      this.suspOffset = THREE.MathUtils.clamp(this.suspOffset + this.suspVel * safeDt, -0.14, 0.26);

      const rumbleAmp = this.isAirborne
        ? 0
        : (this.offRoad ? 0.055 * speedNorm : (this.inShortcut ? 0.032 * speedNorm : 0.011 * speedNorm));
      const rumble = rumbleAmp > 0.001
        ? (Math.sin(this._effectAnimTime * 28) * 0.65 + Math.sin(this._effectAnimTime * 47) * 0.35) * rumbleAmp
        : (this.isAirborne ? 0 : Math.sin(this._effectAnimTime * 15) * 0.006);

      this.mesh.position.copy(this.position);
      this.mesh.rotation.order = 'YXZ';
      this.mesh.rotation.y = this.yaw + this.driftVisualAngle + this.spinVisualAngle;
      this.mesh.rotation.x = this.roadPitchVisual;
      this.mesh.rotation.z = this.roadBankVisual;

      // Apply live vertical bounce, corner roll, and boost/brake pitch to chassis!
      this.chassisGroup.position.y = this.suspOffset + rumble;
      if (this.contactShadow) {
        this.contactShadow.visible = !this.isAirborne;
        this.contactShadow.material.opacity = this.isAirborne ? 0.0 : 0.72;
      }

      const targetRoll = this.steerVisual * speedNorm * (this.isDrifting ? 0.135 : 0.095);
      this.chassisGroup.rotation.z = THREE.MathUtils.lerp(this.chassisGroup.rotation.z, targetRoll, Math.min(1, safeDt * 11));

      // Nose-up pitch (+X) on Turbo Boost or upward hop, nose-down (-X) on Braking!
      const targetPitch = boosting
        ? 0.085 + Math.sin(this._effectAnimTime * 24) * 0.014
        : (this.isBrakingVisual && absSpeed > 6 ? -0.068 : (this.suspOffset * 0.25));
      this.chassisPitch = THREE.MathUtils.lerp(this.chassisPitch, targetPitch, Math.min(1, safeDt * 10));
      this.chassisGroup.rotation.x = this.chassisPitch;

      // 2. Front Wheels Steer + All 4 Wheels Spin
      const wheelSteerAngle = -this.steerVisual * 0.44;
      for (const pivot of this.frontPivots) pivot.rotation.y = wheelSteerAngle;
      for (const w of this.wheelMeshes) w.rotation.x = this.wheelSpin;

      // 3. Steering Wheel Rotation + Expressive Driver Body Lean & Synchronized Arms/Hands!
      this.steeringWheel.rotation.z = -this.steerVisual * 0.92;

      if (this.driverTorso) {
        const targetTorsoLeanZ = -this.steerVisual * (this.isDrifting ? 0.22 : 0.15) * (0.35 + speedNorm * 0.65);
        const targetTorsoPitchX = boosting ? -0.14 : (this.isBrakingVisual && absSpeed > 6 ? 0.12 : 0.03 * speedNorm);
        this.driverTorso.rotation.z = THREE.MathUtils.lerp(this.driverTorso.rotation.z, targetTorsoLeanZ, Math.min(1, safeDt * 10));
        this.driverTorso.rotation.x = THREE.MathUtils.lerp(this.driverTorso.rotation.x, targetTorsoPitchX, Math.min(1, safeDt * 9));
        this.driverTorso.rotation.y = THREE.MathUtils.lerp(this.driverTorso.rotation.y, -this.steerVisual * 0.14, Math.min(1, safeDt * 10));
      }

      if (this.driverHead) {
        const targetHeadY = -this.steerVisual * 0.36;
        const targetHeadZ = -this.steerVisual * 0.10;
        this.driverHead.rotation.y = THREE.MathUtils.lerp(this.driverHead.rotation.y, targetHeadY, Math.min(1, safeDt * 11));
        this.driverHead.rotation.z = THREE.MathUtils.lerp(this.driverHead.rotation.z, targetHeadZ, Math.min(1, safeDt * 11));
      }

      if (this.driverFlutter) {
        this.driverFlutter.rotation.x = 0.08 + speedNorm * 0.36 + Math.sin(this._effectAnimTime * (12 + speedNorm * 18)) * (0.06 + speedNorm * 0.12);
        this.driverFlutter.rotation.y = this.steerVisual * 0.32;
      }

      // Keep both gloved hands locked cleanly to the turning steering wheel rim!
      if (this.updateArmsToSteeringWheel) {
        this.updateArmsToSteeringWheel(this.steeringWheel, 0.23);
      }

      // 4. Dynamic Brake Light Glow
      if (this.brakeLightMat) {
        const targetEmissive = this.isBrakingVisual ? 2.2 : 0.55;
        this.brakeLightMat.emissiveIntensity = THREE.MathUtils.lerp(
          this.brakeLightMat.emissiveIntensity,
          targetEmissive,
          Math.min(1, safeDt * 14)
        );
      }

      // 5. Dual-Layer Animated Turbo Exhaust Flames
      const pulse = 0.85 + Math.random() * 0.55;
      for (const flame of this.exhaustFlames) {
        flame.visible = boosting;
        if (boosting) {
          flame.scale.set(0.95 + Math.random() * 0.22, 0.95 + Math.random() * 0.22, pulse);
          if (flame.userData.outerMat) {
            flame.userData.outerMat.color.setHex(Math.random() > 0.42 ? 0x00f5ff : 0xffbe0b);
          }
        }
      }

      // 6. Drift Sparks
      const showSparks = this.isDrifting && this.driftCharge > 0.15;
      const sparkColor = this.driftCharge >= 1.15
        ? 0xff5a36
        : (this.driftCharge >= 0.62 ? 0xffd166 : 0x00f5d4);
      for (const spark of this.driftSparks) {
        spark.visible = showSparks;
        if (showSparks) {
          spark.material.color.setHex(sparkColor);
          spark.rotation.y += safeDt * 14;
          const s = 0.72 + Math.random() * 0.72;
          spark.scale.set(s, s, s);
        }
      }

      // 7. Battle Power-Up Visuals
      if (this.shieldMesh) {
        this.shieldMesh.visible = this.shieldTimer > 0;
        if (this.shieldTimer > 0) {
          const s = 1.0 + Math.sin(this._effectAnimTime * 7) * 0.04;
          this.shieldMesh.scale.setScalar(s);
        }
      }

      if (this.magnetRingMesh) {
        this.magnetRingMesh.visible = this.magnetTimer > 0;
        if (this.magnetTimer > 0) {
          this.magnetRingMesh.rotation.z += safeDt * 4.5;
          const s = 0.94 + Math.sin(this._effectAnimTime * 8) * 0.08;
          this.magnetRingMesh.scale.setScalar(s);
        }
      }

      if (this.foamWrapGroup) {
        this.foamWrapGroup.visible = this.foamSlowTimer > 0;
      }
    }

    // Apply interpolated server/remote kinematic & visual state for Online/Local Multiplayer karts!
    applyRemoteSnapshot(s, dt) {
      const safeDt = Math.max(0.001, Math.min(0.08, dt || 0.016));
      this._effectAnimTime += safeDt;

      this.position.set(s.x, s.y, s.z);
      this.yaw = s.yaw;
      this.speed = s.spd || 0;
      this.roadPitchVisual = s.p || 0;
      this.roadBankVisual = s.b || 0;
      this.steerVisual = s.st || 0;
      this.driftVisualAngle = s.dr || 0;
      this.isAirborne = Boolean(s.air);
      this.isDrifting = Math.abs(this.driftVisualAngle) > 0.08;
      this.driftCharge = this.isDrifting ? 0.85 : 0;
      this.isBrakingVisual = this.speed < -1;

      this.boostTimer = s.bst ? 0.5 : 0;
      this.shieldTimer = s.shd ? 0.5 : 0;
      this.magnetTimer = s.mag ? 0.5 : 0;
      this.foamSlowTimer = s.fm ? 0.5 : 0;
      this.spinTimer = s.spn ? 0.5 : 0;
      if (this.spinTimer > 0) {
        this.spinVisualAngle += safeDt * Math.PI * 3.8;
      } else {
        this.spinVisualAngle = 0;
      }

      if (Number.isFinite(s.lap)) this.lap = s.lap;
      if (Number.isFinite(s.rk)) this.positionRank = s.rk;
      this.finished = Boolean(s.fin);

      this.wheelSpin -= (this.speed * safeDt) / this.wheelRadius;
      this._syncMesh(safeDt);
    }
  }

  FKR.buildKartMesh = buildKartMesh;
  FKR.animateShowcaseKart = animateShowcaseKart;
  FKR.KartVehicle = KartVehicle;
})();
