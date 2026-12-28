import * as THREE from 'three';

export interface NightLightRegistry {
  windowMaterials: THREE.MeshStandardMaterial[];
  lampBulbMaterials: THREE.MeshStandardMaterial[];
  lampGlowMeshes: THREE.Mesh[];
  lampPointLights: THREE.PointLight[];
  domeLightMeshes: THREE.MeshStandardMaterial[];
  domePointLights: THREE.PointLight[];
  carHeadlightMaterials: THREE.MeshStandardMaterial[];
  carTaillightMaterials: THREE.MeshStandardMaterial[];
  carLightBeams: THREE.Mesh[];
  signEmissiveMaterials: THREE.MeshStandardMaterial[];
  fieldFloodMaterials: THREE.MeshStandardMaterial[];
  fieldPointLights: THREE.PointLight[];
}

export function createEmptyNightRegistry(): NightLightRegistry {
  return {
    windowMaterials: [],
    lampBulbMaterials: [],
    lampGlowMeshes: [],
    lampPointLights: [],
    domeLightMeshes: [],
    domePointLights: [],
    carHeadlightMaterials: [],
    carTaillightMaterials: [],
    carLightBeams: [],
    signEmissiveMaterials: [],
    fieldFloodMaterials: [],
    fieldPointLights: [],
  };
}

/**
 * Helper to create a pitched hip roof geometry (4 sloped sides) grounded at y=0.
 */
export function createHipRoofGeometry(
  width: number,
  depth: number,
  height: number,
  insetRatio = 0.25
): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const isLongX = width >= depth;
  const topW = isLongX ? hw * (1 - insetRatio) : 0.08;
  const topD = isLongX ? 0.08 : hd * (1 - insetRatio);

  // 4 base corners
  const b0 = [-hw, 0, -hd]; // NW
  const b1 = [hw, 0, -hd]; // NE
  const b2 = [hw, 0, hd]; // SE
  const b3 = [-hw, 0, hd]; // SW

  // 4 ridge corners (flattened along shorter axis)
  const t0 = [-topW, height, -topD];
  const t1 = [topW, height, -topD];
  const t2 = [topW, height, topD];
  const t3 = [-topW, height, topD];

  const positions: number[] = [];
  const uvs: number[] = [];

  const pushQuad = (a: number[], b: number[], c: number[], d: number[]) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  };

  // North slope
  pushQuad(b1, b0, t0, t1);
  // South slope
  pushQuad(b3, b2, t2, t3);
  // East slope
  pushQuad(b2, b1, t1, t2);
  // West slope
  pushQuad(b0, b3, t3, t0);
  // Top cap
  pushQuad(t0, t3, t2, t1);
  // Underside soffit
  pushQuad(b0, b1, b2, b3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a gable roof geometry (triangular ends) grounded at y=0.
 */
export function createGableRoofGeometry(
  width: number,
  depth: number,
  height: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-depth / 2, 0);
  shape.lineTo(depth / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Composite low-poly tropical shade tree (trunk + multi-lobed layered crown).
 */
export function createLowPolyTree(seed: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const variant = Math.abs(Math.floor(seed * 10)) % 3;

  const trunkMat = new THREE.MeshStandardMaterial({
    color: variant === 0 ? 0x7c5338 : 0x6f4a32,
    roughness: 0.94,
    metalness: 0.0,
    flatShading: true,
  });

  const greens = [
    [0x3c9c47, 0x4fb453, 0x2f813c],
    [0x4ba541, 0x66be4c, 0x3b8a35],
    [0x2f8f54, 0x44ad67, 0x257444],
  ][variant];

  const trunkH = 2.0 + (seed % 0.7);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, trunkH, 7);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Root collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.25, 6), trunkMat);
  collar.position.y = 0.125;
  group.add(collar);

  // Layered multi-blob foliage crown
  const lobeSpecs = [
    { pos: [0, trunkH + 1.25, 0], r: 1.55, sy: 0.85, c: greens[0] },
    { pos: [0.75, trunkH + 0.85, 0.4], r: 1.05, sy: 0.82, c: greens[1] },
    { pos: [-0.72, trunkH + 0.95, -0.35], r: 1.1, sy: 0.84, c: greens[2] },
    { pos: [0.15, trunkH + 1.95, -0.2], r: 0.95, sy: 0.8, c: greens[1] },
  ];

  for (const lobe of lobeSpecs) {
    const geo = new THREE.DodecahedronGeometry(lobe.r, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: lobe.c,
      roughness: 0.88,
      metalness: 0.0,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(lobe.pos[0], lobe.pos[1], lobe.pos[2]);
    mesh.scale.set(1, lobe.sy, 1);
    mesh.rotation.set(seed * 0.7, seed * 1.3, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Composite low-poly palm tree for campus corners & entrance feel.
 */
export function createPalmTree(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x8b6b4d,
    roughness: 0.95,
    flatShading: true,
  });

  // Segmented slightly curved trunk
  const segCount = 5;
  let y = 0;
  let offsetX = 0;
  for (let i = 0; i < segCount; i++) {
    const rTop = 0.22 - i * 0.025;
    const rBot = 0.28 - i * 0.025;
    const segH = 1.05;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH, 6), trunkMat);
    seg.position.set(offsetX, y + segH / 2, 0);
    seg.rotation.z = -0.06 * i;
    seg.castShadow = true;
    group.add(seg);
    y += segH - 0.08;
    offsetX += 0.06 * i;
  }

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x3ea84b,
    roughness: 0.82,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  const crown = new THREE.Group();
  crown.position.set(offsetX, y + 0.1, 0);
  const fronds = 7;
  for (let i = 0; i < fronds; i++) {
    const angle = (i / fronds) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.5, 4), frondMat);
    frond.scale.set(0.32, 1, 1);
    frond.rotation.z = Math.PI * 0.38;
    frond.position.set(Math.cos(angle) * 1.05, 0.25, Math.sin(angle) * 1.05);
    frond.rotation.y = -angle;
    frond.castShadow = true;
    crown.add(frond);
  }
  group.add(crown);
  group.scale.setScalar(scale);
  return group;
}

/**
 * Composite low-poly cute car with headlights & taillights registered for night glow.
 */
export function createCuteCar(
  bodyColor: number,
  registry: NightLightRegistry,
  withBeams = false
): THREE.Group {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.36,
    metalness: 0.18,
    flatShading: true,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.18,
    metalness: 0.55,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.9,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.7,
  });

  // Lower chassis (oriented facing +Z)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 3.6), bodyMat);
  chassis.position.y = 0.58;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  car.add(chassis);

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 1.95), bodyMat);
  cabin.position.set(0, 1.12, -0.18);
  cabin.castShadow = true;
  car.add(cabin);

  // Windshield band
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.38, 1.72), glassMat);
  wind.position.set(0, 1.12, -0.18);
  car.add(wind);

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.26, 8);
  hubGeo.rotateZ(Math.PI / 2);

  const wheelPos: [number, number, number][] = [
    [-0.86, 0.32, 1.08],
    [0.86, 0.32, 1.08],
    [-0.86, 0.32, -1.08],
    [0.86, 0.32, -1.08],
  ];
  for (const [wx, wy, wz] of wheelPos) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    car.add(w);
    const h = new THREE.Mesh(hubGeo, hubMat);
    h.position.set(wx, wy, wz);
    car.add(h);
  }

  // Headlights (+Z front)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde68a,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  registry.carHeadlightMaterials.push(headMat);

  for (const hx of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.08), headMat);
    hl.position.set(hx, 0.62, 1.81);
    car.add(hl);

    if (withBeams) {
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfff7cc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const beamGeo = new THREE.ConeGeometry(1.15, 4.8, 8, 1, true);
      beamGeo.rotateX(Math.PI / 2);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(hx, 0.42, 4.1);
      car.add(beam);
      registry.carLightBeams.push(beam);
    }
  }

  // Taillights (-Z rear)
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  registry.carTaillightMaterials.push(tailMat);

  for (const tx of [-0.56, 0.56]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), tailMat);
    tl.position.set(tx, 0.62, -1.81);
    car.add(tl);
  }

  return car;
}

/**
 * Cute low-poly parked scooter / motorbike.
 */
export function createScooter(color: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 1.35), bodyMat);
  base.position.y = 0.48;
  base.castShadow = true;
  g.add(base);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.72), darkMat);
  seat.position.set(0, 0.72, -0.18);
  g.add(seat);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.68, 6), bodyMat);
  stem.position.set(0, 0.78, 0.45);
  stem.rotation.x = -0.18;
  g.add(stem);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.08), darkMat);
  bar.position.set(0, 1.1, 0.4);
  g.add(bar);

  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [-0.46, 0.48]) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(0, 0.22, wz);
    g.add(w);
  }
  return g;
}

/**
 * Streetlamp along ซอยสุขาภิบาล 10 (glows warmly at night with real pool of light).
 */
export function createStreetLamp(
  registry: NightLightRegistry,
  glowTexture: THREE.Texture,
  withPointLight = false
): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.65,
  });

  // Base plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 8), poleMat);
  base.position.y = 0.225;
  base.castShadow = true;
  g.add(base);

  // Main pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 6.2, 8), poleMat);
  pole.position.y = 3.3;
  pole.castShadow = true;
  g.add(pole);

  // Angled arm reaching over road (+X in local coords)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.12), poleMat);
  arm.position.set(0.82, 6.28, 0);
  arm.rotation.z = 0.14;
  arm.castShadow = true;
  g.add(arm);

  // Lamp housing
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.38), poleMat);
  hood.position.set(1.62, 6.38, 0);
  g.add(hood);

  // Emissive warm bulb diffuser
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.05,
    roughness: 0.25,
  });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.28), bulbMat);
  bulb.position.set(1.62, 6.28, 0);
  g.add(bulb);
  registry.lampBulbMaterials.push(bulbMat);

  // Ground warm light pool decal
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowTexture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(1.7, 0.08, 0);
  pool.renderOrder = 3;
  g.add(pool);
  registry.lampGlowMeshes.push(pool);

  // Halo orb around bulb at night
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 10), haloMat);
  halo.position.set(1.62, 6.18, 0);
  g.add(halo);
  registry.lampGlowMeshes.push(halo);

  if (withPointLight) {
    const pt = new THREE.PointLight(0xffcf7a, 0, 24, 1.5);
    pt.position.set(1.65, 5.7, 0);
    g.add(pt);
    registry.lampPointLights.push(pt);
  }

  return g;
}

/**
 * Cute Thai wooden seating gazebo (ซุ้มที่นั่ง) beside ห้องปกครอง.
 */
export function createGazebo(
  registry: NightLightRegistry,
  roofTexture: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTexture,
    color: 0xd97706,
    roughness: 0.72,
    flatShading: true,
  });

  // Raised concrete pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 3.6), baseMat);
  pad.position.y = 0.14;
  pad.receiveShadow = true;
  pad.castShadow = true;
  g.add(pad);

  // 4 Wooden posts
  for (const px of [-1.7, 1.7]) {
    for (const pz of [-1.4, 1.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.55, 6), woodMat);
      post.position.set(px, 1.48, pz);
      post.castShadow = true;
      g.add(post);
    }
  }

  // Table & two benches inside
  const table = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.05), seatMat);
  table.position.y = 0.96;
  table.castShadow = true;
  g.add(table);
  for (const lx of [-0.75, 0.75]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.78), woodMat);
    leg.position.set(lx, 0.6, 0);
    g.add(leg);
  }
  for (const bz of [-0.95, 0.95]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.42), seatMat);
    bench.position.set(0, 0.62, bz);
    bench.castShadow = true;
    g.add(bench);
  }

  // Pitched hip roof
  const roofGeo = createHipRoofGeometry(4.9, 4.3, 1.45, 0.35);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 2.68;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Warm hanging lantern inside
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.05,
    roughness: 0.3,
  });
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), bulbMat);
  lantern.position.set(0, 2.48, 0);
  g.add(lantern);
  registry.lampBulbMaterials.push(bulbMat);

  return g;
}

/**
 * Dining table + two benches for Canteen & under-Auditorium Coop area.
 */
export function createDiningTable(tableColor = 0xfef3c7, benchColor = 0x38bdf8): THREE.Group {
  const g = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ color: tableColor, roughness: 0.65 });
  const benchMat = new THREE.MeshStandardMaterial({ color: benchColor, roughness: 0.65 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.5 });

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.95), topMat);
  top.position.y = 0.78;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const lz of [-0.72, 0.72]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 0.36), benchMat);
    bench.position.set(0, 0.48, lz);
    bench.castShadow = true;
    g.add(bench);
  }

  for (const lx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 1.55), legMat);
    leg.position.set(lx, 0.375, 0);
    g.add(leg);
  }
  return g;
}

/**
 * Football goalpost with frame and translucent mesh net.
 */
export function createGoalpost(): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.25,
  });
  const netMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.35,
    wireframe: true,
    side: THREE.DoubleSide,
  });

  const w = 5.4;
  const h = 2.0;
  const d = 1.5;

  const left = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 8), postMat);
  left.position.set(-w / 2, h / 2, 0);
  left.castShadow = true;
  g.add(left);

  const right = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 8), postMat);
  right.position.set(w / 2, h / 2, 0);
  right.castShadow = true;
  g.add(right);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, w + 0.18, 8), postMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, h, 0);
  bar.castShadow = true;
  g.add(bar);

  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 10, 4), netMat);
  backNet.position.set(0, h / 2, -d);
  g.add(backNet);

  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 10, 3), netMat);
  topNet.rotation.x = Math.PI / 2;
  topNet.position.set(0, h, -d / 2);
  g.add(topNet);

  const sideGeo = new THREE.PlaneGeometry(d, h, 3, 4);
  const leftNet = new THREE.Mesh(sideGeo, netMat);
  leftNet.rotation.y = Math.PI / 2;
  leftNet.position.set(-w / 2, h / 2, -d / 2);
  g.add(leftNet);

  const rightNet = new THREE.Mesh(sideGeo, netMat);
  rightNet.rotation.y = Math.PI / 2;
  rightNet.position.set(w / 2, h / 2, -d / 2);
  g.add(rightNet);

  return g;
}

/**
 * Neighborhood low-poly Thai house/shophouse surrounding the school campus.
 */
export function createNeighborhoodHouse(
  w: number,
  h: number,
  d: number,
  wallColor: number,
  roofColor: number,
  registry: NightLightRegistry
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.85,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.72,
    flatShading: true,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roofGeo = createHipRoofGeometry(w + 0.9, d + 0.9, Math.min(w, d) * 0.34, 0.3);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = h;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Small glowing window accents on east & west facades
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xffd27d,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.4,
  });
  registry.windowMaterials.push(winMat);

  for (const sx of [-w / 2 - 0.04, w / 2 + 0.04]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, d * 0.42), winMat);
    win.position.set(sx, h * 0.56, 0);
    g.add(win);
  }

  return g;
}

/**
 * Low-poly fluffy cloud cluster for sky dome.
 */
export function createLowPolyCloud(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const puffs = [
    { x: 0, y: 0, z: 0, r: 2.8, sy: 0.65 },
    { x: -2.4, y: -0.4, z: 0.4, r: 2.1, sy: 0.6 },
    { x: 2.5, y: -0.3, z: -0.3, r: 2.2, sy: 0.62 },
    { x: 0.8, y: 0.9, z: 0.3, r: 1.9, sy: 0.68 },
  ];
  for (const p of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r, 0), mat);
    m.position.set(p.x, p.y, p.z);
    m.scale.set(1.15, p.sy, 0.95);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}
