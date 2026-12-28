import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMPUS_LOCATIONS, CampusLocation, OVERVIEW_CAMERA } from '../data/campusLocations';
import {
  createCuteCar,
  createDiningTable,
  createEmptyNightRegistry,
  createGableRoofGeometry,
  createGazebo,
  createGoalpost,
  createHipRoofGeometry,
  createLowPolyCloud,
  createLowPolyTree,
  createNeighborhoodHouse,
  createPalmTree,
  createScooter,
  createStreetLamp,
  NightLightRegistry,
} from './assets';
import {
  createBrickWallTexture,
  createContactShadowTexture,
  createDomeCourtTexture,
  createFootballFieldTexture,
  createParkingLotTexture,
  createRoadTexture,
  createRoofTileTexture,
  createSignTexture,
  createThaiFlagTexture,
  createWindowGlowTexture,
} from './textures';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface SchoolSceneController {
  flyToLocation: (id: string) => void;
  resetView: () => void;
  setTimeOfDay: (hour: number) => void;
  setLabelsCallback: (cb: (labels: ProjectedLabel[]) => void) => void;
  setSelectedId: (id: string | null) => void;
  dispose: () => void;
}

interface MovingCar {
  mesh: THREE.Group;
  direction: 1 | -1; // +1 = south (+Z), -1 = north (-Z)
  speed: number;
  laneX: number;
  z: number;
}

const SKY_STOPS = [
  { h: 0, sky: 0x0b152c, fog: 0x0f1c38, sun: 0x8faeff, sunInt: 0.48, hemiSky: 0x1e335c, hemiGnd: 0x0c1322, hemiInt: 0.55, exp: 0.92 },
  { h: 5.0, sky: 0x162448, fog: 0x1e3054, sun: 0x99b8ff, sunInt: 0.52, hemiSky: 0x2c4470, hemiGnd: 0x141d2e, hemiInt: 0.6, exp: 0.95 },
  { h: 6.3, sky: 0xf4a77a, fog: 0xf6b992, sun: 0xffd2a1, sunInt: 1.45, hemiSky: 0xffccb0, hemiGnd: 0x4f5a4a, hemiInt: 0.85, exp: 1.02 },
  { h: 8.5, sky: 0x9bd7f8, fog: 0xc5e6fa, sun: 0xfff4d6, sunInt: 1.95, hemiSky: 0xaadfff, hemiGnd: 0x5c7c48, hemiInt: 0.95, exp: 1.05 },
  { h: 12.5, sky: 0x7bc6f6, fog: 0xbde2fa, sun: 0xfff8e6, sunInt: 2.15, hemiSky: 0xb3e5ff, hemiGnd: 0x5f8548, hemiInt: 1.05, exp: 1.08 },
  { h: 16.0, sky: 0x97cef0, fog: 0xcce3ef, sun: 0xffe4b8, sunInt: 1.95, hemiSky: 0xb7dcf2, hemiGnd: 0x5e7844, hemiInt: 0.92, exp: 1.05 },
  { h: 17.8, sky: 0xf28d64, fog: 0xf2a87e, sun: 0xffa768, sunInt: 1.55, hemiSky: 0xffb38a, hemiGnd: 0x4e433a, hemiInt: 0.82, exp: 1.0 },
  { h: 19.2, sky: 0x1e2c52, fog: 0x24335e, sun: 0x92adff, sunInt: 0.56, hemiSky: 0x304775, hemiGnd: 0x121928, hemiInt: 0.62, exp: 0.94 },
  { h: 24.0, sky: 0x0b152c, fog: 0x0f1c38, sun: 0x8faeff, sunInt: 0.48, hemiSky: 0x1e335c, hemiGnd: 0x0c1322, hemiInt: 0.55, exp: 0.92 },
];

const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpColorC = new THREE.Color();
const _projVec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getNightFactor(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 19.2 || h <= 5.2) return 1;
  if (h > 16.8 && h < 19.2) return THREE.MathUtils.smoothstep(h, 16.8, 19.2);
  if (h > 5.2 && h < 7.2) return 1 - THREE.MathUtils.smoothstep(h, 5.2, 7.2);
  return 0;
}

/**
 * Helper to create a multi-story Thai school building with continuous balcony bands,
 * classroom windows that glow warmly at night, stairwells, and hip/gable roof.
 */
function buildSchoolBlock(opts: {
  width: number;
  depth: number;
  floors: number;
  floorHeight: number;
  wallColor: number;
  wallTexture?: THREE.Texture;
  stripeColor: number;
  roofTexture: THREE.Texture;
  roofColor: number;
  roofHeight: number;
  roofType?: 'hip' | 'gable';
  bays: number;
  registry: NightLightRegistry;
  endStairColor?: number;
  signTexture?: THREE.Texture;
  signSide?: 'south' | 'north' | 'east' | 'west';
  signWidth?: number;
  signHeight?: number;
}): THREE.Group {
  const g = new THREE.Group();
  const totalH = opts.floors * opts.floorHeight;

  const wallMat = new THREE.MeshStandardMaterial({
    color: opts.wallTexture ? 0xffffff : opts.wallColor,
    map: opts.wallTexture,
    roughness: opts.wallTexture ? 0.88 : 0.85,
    metalness: 0.0,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: opts.stripeColor,
    roughness: 0.72,
    metalness: 0.0,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3d1,
    roughness: 0.9,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: opts.roofTexture,
    color: opts.roofColor,
    roughness: 0.68,
    metalness: 0.05,
    flatShading: true,
  });

  // Base plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width + 0.35, 0.45, opts.depth + 0.35),
    plinthMat
  );
  plinth.position.y = 0.225;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Main structural body
  const body = new THREE.Mesh(new THREE.BoxGeometry(opts.width, totalH, opts.depth), wallMat);
  body.position.y = 0.45 + totalH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Subtle roof eave cornice
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width + 1.0, 0.42, opts.depth + 1.0),
    trimMat
  );
  cornice.position.y = 0.45 + totalH + 0.1;
  cornice.castShadow = true;
  g.add(cornice);

  // End stairwells / accent wings for architectural realism
  if (opts.endStairColor !== undefined) {
    const endMat = new THREE.MeshStandardMaterial({
      color: opts.endStairColor,
      roughness: 0.8,
    });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, totalH + 0.2, opts.depth + 0.3),
        endMat
      );
      wing.position.set(sx * (opts.width / 2 - 0.9), 0.45 + totalH / 2, 0);
      wing.castShadow = true;
      wing.receiveShadow = true;
      g.add(wing);

      // Vertical louver stripe on stairwell
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, totalH - 0.8, opts.depth + 0.44),
        stripeMat
      );
      fin.position.set(sx * (opts.width / 2 - 0.9), 0.45 + totalH / 2, 0);
      g.add(fin);
    }
  }

  // Horizontal balcony stripes + recessed classroom windows on North & South facades
  const usableW = opts.width - (opts.endStairColor !== undefined ? 4.8 : 2.0);
  const bayW = usableW / opts.bays;

  for (let f = 0; f < opts.floors; f++) {
    const floorBaseY = 0.45 + f * opts.floorHeight;

    // Continuous horizontal stripe / balcony parapet (distinctive pastel pink on Building 1!)
    for (const sz of [-1, 1]) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(opts.width - 0.2, 0.82, 0.36),
        stripeMat
      );
      stripe.position.set(0, floorBaseY + 0.56, sz * (opts.depth / 2 + 0.1));
      stripe.castShadow = true;
      g.add(stripe);

      // Thin white slab edge below balcony
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(opts.width + 0.1, 0.18, 0.48),
        trimMat
      );
      slab.position.set(0, floorBaseY + 0.08, sz * (opts.depth / 2 + 0.12));
      g.add(slab);
    }

    // Classroom windows per bay
    for (let b = 0; b < opts.bays; b++) {
      const bx = -usableW / 2 + bayW * (b + 0.5);
      // Slight random glow variation per classroom at night
      const litChance = (f * 7 + b * 13) % 5 !== 0;
      const winMat = new THREE.MeshStandardMaterial({
        color: litChance ? 0x3b4e66 : 0x2a3748,
        emissive: litChance ? 0xffd17a : 0x6b7c93,
        emissiveIntensity: 0,
        roughness: 0.22,
        metalness: 0.45,
      });
      if (litChance) {
        opts.registry.windowMaterials.push(winMat);
      }

      for (const sz of [-1, 1]) {
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(bayW * 0.72, opts.floorHeight * 0.44, 0.12),
          winMat
        );
        win.position.set(bx, floorBaseY + opts.floorHeight * 0.58, sz * (opts.depth / 2 + 0.03));
        g.add(win);
      }
    }

    // Corridor pillars between bays
    for (let b = 0; b <= opts.bays; b++) {
      const px = -usableW / 2 + bayW * b;
      for (const sz of [-1, 1]) {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, opts.floorHeight, 0.34),
          trimMat
        );
        pillar.position.set(px, floorBaseY + opts.floorHeight / 2, sz * (opts.depth / 2 + 0.08));
        g.add(pillar);
      }
    }
  }

  // Roof
  const roofGeo =
    opts.roofType === 'gable'
      ? createGableRoofGeometry(opts.width + 1.8, opts.depth + 1.8, opts.roofHeight)
      : createHipRoofGeometry(opts.width + 1.8, opts.depth + 1.8, opts.roofHeight, 0.2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.45 + totalH + 0.28;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Optional crisp Thai facade sign
  if (opts.signTexture) {
    const sw = opts.signWidth ?? 8.5;
    const sh = opts.signHeight ?? 1.9;
    const signMat = new THREE.MeshStandardMaterial({
      map: opts.signTexture,
      emissiveMap: opts.signTexture,
      emissive: 0xffe8b8,
      emissiveIntensity: 0,
      roughness: 0.45,
    });
    opts.registry.signEmissiveMaterials.push(signMat);

    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(sw + 0.3, sh + 0.25, 0.22),
      trimMat
    );
    const face = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), signMat);
    face.position.z = 0.13;

    const signGroup = new THREE.Group();
    signGroup.add(backing, face);

    const side = opts.signSide ?? 'south';
    if (side === 'south') {
      signGroup.position.set(0, 0.45 + totalH + opts.roofHeight * 0.32, opts.depth / 2 + 0.65);
    } else if (side === 'north') {
      signGroup.rotation.y = Math.PI;
      signGroup.position.set(0, 0.45 + totalH + opts.roofHeight * 0.32, -opts.depth / 2 - 0.65);
    } else if (side === 'east') {
      signGroup.rotation.y = Math.PI / 2;
      signGroup.position.set(opts.width / 2 + 0.65, 0.45 + totalH + opts.roofHeight * 0.32, 0);
    }
    g.add(signGroup);
  }

  return g;
}

export function createSchoolScene(
  container: HTMLElement,
  initialHour: number,
  onSelectBuilding: (id: string) => void
): SchoolSceneController {
  const isSoftwareGl = detectSoftwareGl();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88ccf6);
  scene.fog = new THREE.Fog(0xbce2fa, 125, 295);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 500);
  camera.position.set(...OVERVIEW_CAMERA.position);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Procedural studio environment map for crisp metallic/glass highlights
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  // Controls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.065;
  controls.minDistance = 12;
  controls.maxDistance = 155;
  controls.maxPolarAngle = Math.PI * 0.475;
  controls.target.set(...OVERVIEW_CAMERA.target);
  controls.update();

  // Lighting rig
  const hemiLight = new THREE.HemisphereLight(0xaadfff, 0x5c7c48, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.05);
  sunLight.position.set(55, 82, 48);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  const sd = 82;
  sunLight.shadow.camera.left = -sd;
  sunLight.shadow.camera.right = sd;
  sunLight.shadow.camera.top = sd;
  sunLight.shadow.camera.bottom = -sd;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 230;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xbbe1ff, 0.42);
  rimLight.position.set(-55, 40, -60);
  scene.add(rimLight);

  // Sky elements: Sun, Moon, Stars, Clouds
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
  );
  scene.add(sunDisc);

  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xf1f5ff })
  );
  scene.add(moonDisc);

  const starGeo = new THREE.BufferGeometry();
  const starCount = 480;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.78 + 0.22);
    const r = 195 + Math.random() * 45;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.4,
    transparent: true,
    opacity: 0,
    sizeAttenuation: true,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Procedural textures
  const fieldTex = createFootballFieldTexture(maxAniso);
  const roadTex = createRoadTexture(maxAniso);
  const domeCourtTex = createDomeCourtTexture(maxAniso);
  const parkingTex = createParkingLotTexture(maxAniso);
  const flagTex = createThaiFlagTexture(maxAniso);
  const contactShadowTex = createContactShadowTexture(maxAniso);
  const glowTex = createWindowGlowTexture(maxAniso);
  const lightBlueBrickTex = createBrickWallTexture('#b5ddf4', '#9ed0ee', '#cae8f9', '#e5f3fc', maxAniso);

  const orangeRoofTex = createRoofTileTexture('#d0603c', '#b4492b', maxAniso);
  const whiteRoofTex = createRoofTileTexture('#edf2f7', '#dce4ee', maxAniso);
  const darkGrayRoofTex = createRoofTileTexture('#475569', '#334155', maxAniso);
  const blueGrayRoofTex = createRoofTileTexture('#64748b', '#526074', maxAniso);
  const yellowRoofTex = createRoofTileTexture('#e3c14d', '#cda832', maxAniso);
  const sageRoofTex = createRoofTileTexture('#439a86', '#337d6c', maxAniso);

  const mainGateSignTex = createSignTexture(
    'โรงเรียนสามพรานวิทยา',
    'SAMPHRAN WITTHAYA SCHOOL',
    '#fffaf0',
    '#9a3412',
    '#d97706',
    maxAniso,
    1024,
    240
  );
  const b1SignTex = createSignTexture(
    'อาคารเฉลิมพระเกียรติ (อาคาร 1)',
    undefined,
    '#fff1f2',
    '#9d174d',
    '#f472b6',
    maxAniso
  );
  const audSignTex = createSignTexture(
    'หอประชุมสามพรานวิทยา',
    'ห้องสหกรณ์และที่นั่งรับประทานอาหาร (ชั้นล่าง)',
    '#1e293b',
    '#fef3c7',
    '#d97706',
    maxAniso
  );
  const b3SignTex = createSignTexture(
    'อาคารเรียน 2',
    undefined,
    '#f0f9ff',
    '#0c4a6e',
    '#38bdf8',
    maxAniso,
    768,
    180
  );
  const b2To3SignTex = createSignTexture(
    'อาคารเรียน 3',
    undefined,
    '#fff7ed',
    '#9a3412',
    '#ea580c',
    maxAniso,
    768,
    180
  );
  const coopSignTex = createSignTexture(
    'ห้องสหกรณ์',
    undefined,
    '#ecfdf5',
    '#065f46',
    '#10b981',
    maxAniso,
    512,
    140
  );
  const officeSignTex = createSignTexture(
    'ห้องปกครอง',
    undefined,
    '#fff7ed',
    '#9a3412',
    '#ea580c',
    maxAniso,
    512,
    140
  );
  const canteenSignTex = createSignTexture(
    'โรงอาหาร',
    undefined,
    '#f0f9ff',
    '#075985',
    '#38bdf8',
    maxAniso,
    512,
    140
  );
  const parkingDomeSignTex = createSignTexture(
    'โดมจอดรถ',
    undefined,
    '#f0f9ff',
    '#1e3a5f',
    '#3b82f6',
    maxAniso,
    512,
    140
  );

  const registry = createEmptyNightRegistry();
  const clickableProxies: THREE.Mesh[] = [];

  const registerClickable = (target: THREE.Group, id: string, w: number, h: number, d: number, yCenter: number) => {
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    proxy.position.y = yCenter;
    proxy.userData.locationId = id;
    proxy.layers.set(1);
    target.add(proxy);
    clickableProxies.push(proxy);
  };

  // ==================== EXTENDED TERRAIN & COURTYARDS ====================
  const worldGround = new THREE.Mesh(
    new THREE.PlaneGeometry(380, 380),
    new THREE.MeshStandardMaterial({ color: 0x76b865, roughness: 0.96, metalness: 0 })
  );
  worldGround.rotation.x = -Math.PI / 2;
  worldGround.receiveShadow = true;
  scene.add(worldGround);

  // School paved courtyard slab (offset +0.03 to avoid Z-fighting)
  const campusPadMat = new THREE.MeshStandardMaterial({
    color: 0xd9d6ce,
    roughness: 0.92,
    metalness: 0,
  });
  const campusPad = new THREE.Mesh(new THREE.BoxGeometry(71, 0.08, 118), campusPadMat);
  campusPad.position.set(-10.5, 0.04, 2);
  campusPad.receiveShadow = true;
  scene.add(campusPad);

  // Entrance driveway apron connecting NE gate to north plaza
  const drivewayMat = new THREE.MeshStandardMaterial({ color: 0xbdbcb6, roughness: 0.9 });
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(40, 0.09, 6.2), drivewayMat);
  driveway.position.set(11.5, 0.055, -39.5);
  driveway.receiveShadow = true;
  scene.add(driveway);

  // Decorative paved walkway around the track west side & dome plaza
  const westPlaza = new THREE.Mesh(new THREE.BoxGeometry(10, 0.09, 52), new THREE.MeshStandardMaterial({ color: 0xe2ddd4, roughness: 0.9 }));
  westPlaza.position.set(-14.5, 0.05, 0);
  westPlaza.receiveShadow = true;
  scene.add(westPlaza);

  // Soft tranquil pond behind NW Building (visible in Image 1 top-left)
  const pondGroup = new THREE.Group();
  const pondWater = new THREE.Mesh(
    new THREE.CircleGeometry(10.5, 24),
    new THREE.MeshStandardMaterial({ color: 0x5ca6a8, roughness: 0.16, metalness: 0.3 })
  );
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.scale.set(1.35, 0.72, 1);
  pondWater.position.y = 0.06;
  pondWater.receiveShadow = true;
  pondGroup.add(pondWater);
  const pondBank = new THREE.Mesh(
    new THREE.RingGeometry(10.2, 11.4, 24),
    new THREE.MeshStandardMaterial({ color: 0x85996e, roughness: 0.95 })
  );
  pondBank.rotation.x = -Math.PI / 2;
  pondBank.scale.set(1.35, 0.72, 1);
  pondBank.position.y = 0.04;
  pondGroup.add(pondBank);
  pondGroup.position.set(-34, 0, -64.5);
  scene.add(pondGroup);

  // ==================== EAST SIDE: ซอยสุขาภิบาล 10 & GATE ====================
  roadTex.repeat.set(1, 14);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.88,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 220), roadMat);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(30.8, 0.07, 0);
  mainRoad.receiveShadow = true;
  scene.add(mainRoad);

  // East T-junction branch at top-right corner
  const eastBranchTex = createRoadTexture(maxAniso);
  eastBranchTex.repeat.set(1, 6);
  const eastBranchRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(7.4, 110),
    new THREE.MeshStandardMaterial({
      map: eastBranchTex,
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  eastBranchRoad.rotation.x = -Math.PI / 2;
  eastBranchRoad.rotation.z = Math.PI / 2;
  eastBranchRoad.position.set(82, 0.075, -45);
  eastBranchRoad.receiveShadow = true;
  scene.add(eastBranchRoad);

  // Sidewalk curbs along ซอยสุขาภิบาล 10
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.85 });
  for (const cx of [26.6, 35.0]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 220), curbMat);
    curb.position.set(cx, 0.09, 0);
    curb.receiveShadow = true;
    scene.add(curb);
  }

  // School Entrance Gate & Sign (NE corner)
  const gateGroup = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  const pillarCapMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
  for (const gz of [-3.8, 3.8]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.4, 1.15), pillarMat);
    pil.position.set(0, 2.2, gz);
    pil.castShadow = true;
    gateGroup.add(pil);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.35, 1.45), pillarCapMat);
    cap.position.set(0, 4.5, gz);
    gateGroup.add(cap);
  }

  // Arch beam carrying school name sign
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 9.2), pillarMat);
  beam.position.set(0, 4.9, 0);
  beam.castShadow = true;
  gateGroup.add(beam);

  const gateSignMat = new THREE.MeshStandardMaterial({
    map: mainGateSignTex,
    emissiveMap: mainGateSignTex,
    emissive: 0xffe4ad,
    emissiveIntensity: 0,
    roughness: 0.38,
  });
  registry.signEmissiveMaterials.push(gateSignMat);

  for (const sx of [0.47, -0.47]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 1.6), gateSignMat);
    s.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    s.position.set(sx, 4.9, 0);
    gateGroup.add(s);
  }

  // Warm gate entrance light bulb
  const gateBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.05,
  });
  const gateBulb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 4.5), gateBulbMat);
  gateBulb.position.set(0, 3.85, 0);
  gateGroup.add(gateBulb);
  registry.lampBulbMaterials.push(gateBulbMat);

  const gatePt = new THREE.PointLight(0xffd280, 0, 18, 1.5);
  gatePt.position.set(1.5, 4.0, 0);
  gateGroup.add(gatePt);
  registry.lampPointLights.push(gatePt);

  // Guardhouse beside gate
  const guard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 2.2), new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.8 }));
  guard.position.set(-1.3, 1.2, -5.2);
  guard.castShadow = true;
  gateGroup.add(guard);
  const guardRoof = new THREE.Mesh(
    createHipRoofGeometry(2.7, 2.8, 0.85, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xd0603c, roughness: 0.72, flatShading: true })
  );
  guardRoof.position.set(-1.3, 2.4, -5.2);
  guardRoof.castShadow = true;
  gateGroup.add(guardRoof);

  gateGroup.position.set(25.2, 0, -40.5);
  scene.add(gateGroup);
  registerClickable(gateGroup, 'gate', 4, 6.5, 11, 3);

  // Campus Perimeter Fence along East (Soi Sukhaphiban 10), South & North edges
  const fenceWallMat = new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.85 });
  const fenceBarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });
  const addFenceSegment = (x: number, z: number, len: number, alongX: boolean) => {
    const fg = new THREE.Group();
    const low = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? len : 0.35, 1.0, alongX ? 0.35 : len),
      fenceWallMat
    );
    low.position.y = 0.5;
    low.castShadow = true;
    low.receiveShadow = true;
    fg.add(low);

    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? len : 0.14, 0.12, alongX ? 0.14 : len),
      fenceBarMat
    );
    rail.position.y = 1.9;
    fg.add(rail);

    const posts = Math.max(2, Math.floor(len / 4));
    for (let i = 0; i <= posts; i++) {
      const t = -len / 2 + (i / posts) * len;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.15, 0.45), fenceWallMat);
      p.position.set(alongX ? t : 0, 1.075, alongX ? 0 : t);
      p.castShadow = true;
      fg.add(p);
    }
    fg.position.set(x, 0, z);
    scene.add(fg);
  };
  // East fence leaving opening at entrance gate (-44 to -36)
  addFenceSegment(25.2, 12.5, 96, false);
  addFenceSegment(25.2, -51, 13, false);
  // South fence
  addFenceSegment(-10, 60.5, 70, true);
  // North fence
  addFenceSegment(-10, -57.5, 70, true);

  // Streetlamps along ซอยสุขาภิบาล 10 (west & east sides)
  const lampZPositions = [-58, -44, -30, -16, -2, 12, 26, 40, 54, 68];
  lampZPositions.forEach((lz, i) => {
    const lampW = createStreetLamp(registry, glowTex, i % 2 === 0);
    lampW.position.set(26.2, 0, lz);
    scene.add(lampW);

    if (i % 2 === 1) {
      const lampE = createStreetLamp(registry, glowTex, true);
      lampE.rotation.y = Math.PI;
      lampE.position.set(35.4, 0, lz + 4);
      scene.add(lampE);
    }
  });

  // East branch junction streetlights
  for (const lx of [46, 62, 78]) {
    const lb = createStreetLamp(registry, glowTex, lx === 46);
    lb.rotation.y = -Math.PI / 2;
    lb.position.set(lx, 0, -49.2);
    scene.add(lb);
  }

  // Moving cute cars on ซอยสุขาภิบาล 10
  const movingCars: MovingCar[] = [];
  const carSpecs: { color: number; dir: 1 | -1; z: number; speed: number }[] = [
    { color: 0xffffff, dir: 1, z: -42, speed: 7.5 },
    { color: 0xfacc15, dir: 1, z: 8, speed: 8.4 },
    { color: 0xef4444, dir: -1, z: 36, speed: 9.0 },
    { color: 0x38bdf8, dir: -1, z: -14, speed: 7.8 },
  ];
  for (const cs of carSpecs) {
    const mesh = createCuteCar(cs.color, registry, true);
    const laneX = cs.dir === 1 ? 28.9 : 32.7;
    mesh.position.set(laneX, 0.08, cs.z);
    mesh.rotation.y = cs.dir === 1 ? 0 : Math.PI;
    scene.add(mesh);
    movingCars.push({ mesh, direction: cs.dir, speed: cs.speed, laneX, z: cs.z });
  }

  // ==================== CENTER: LARGE GREEN FOOTBALL FIELD (NO RUNNING TRACK) ====================
  const trackGroup = new THREE.Group();
  // Lush seamless grass apron surrounding the football field (no running track)
  const fieldLawn = new THREE.Mesh(
    new THREE.PlaneGeometry(33.2, 49.0),
    new THREE.MeshStandardMaterial({
      color: 0x4ea342,
      roughness: 0.94,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  fieldLawn.rotation.x = -Math.PI / 2;
  fieldLawn.position.y = 0.095;
  fieldLawn.receiveShadow = true;
  trackGroup.add(fieldLawn);

  const pitchPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(30.8, 46.2),
    new THREE.MeshStandardMaterial({
      map: fieldTex,
      roughness: 0.92,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  pitchPlane.rotation.x = -Math.PI / 2;
  pitchPlane.position.y = 0.115;
  pitchPlane.receiveShadow = true;
  trackGroup.add(pitchPlane);

  // Football goals aligned to the expanded grass field
  const goalNorth = createGoalpost();
  goalNorth.position.set(0, 0.12, -20.4);
  goalNorth.rotation.y = Math.PI;
  trackGroup.add(goalNorth);

  const goalSouth = createGoalpost();
  goalSouth.position.set(0, 0.12, 20.4);
  trackGroup.add(goalSouth);

  // 4 stadium floodlight masts around the football field
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 });
  const floodPos: [number, number][] = [
    [-16.4, -22.8],
    [16.4, -22.8],
    [-16.4, 22.8],
    [16.4, 22.8],
  ];
  for (const [fx, fz] of floodPos) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 10.5, 8), mastMat);
    mast.position.set(fx, 5.25, fz);
    mast.castShadow = true;
    trackGroup.add(mast);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 0.45), mastMat);
    head.position.set(fx, 10.6, fz);
    head.lookAt(0, 0, 0);
    trackGroup.add(head);

    const floodMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfff3c4,
      emissiveIntensity: 0,
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 0.12), floodMat);
    bulb.position.set(0, 0, 0.22);
    head.add(bulb);
    registry.fieldFloodMaterials.push(floodMat);

    const fPt = new THREE.PointLight(0xfff1cc, 0, 34, 1.4);
    fPt.position.set(fx * 0.72, 9.2, fz * 0.72);
    trackGroup.add(fPt);
    registry.fieldPointLights.push(fPt);
  }

  trackGroup.position.set(4, 0, -1);
  scene.add(trackGroup);
  registerClickable(trackGroup, 'football', 32, 2, 47, 1);

  // Flagpole with animated Thai Flag (prominently near SW plaza between Dome and field, matching Image 2)
  const flagGroup = new THREE.Group();
  const flagBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.65, 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
  );
  flagBase.position.y = 0.225;
  flagBase.castShadow = true;
  flagBase.receiveShadow = true;
  flagGroup.add(flagBase);

  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.14, 12.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.55 })
  );
  flagPole.position.y = 6.3;
  flagPole.castShadow = true;
  flagGroup.add(flagPole);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.8 })
  );
  finial.position.y = 12.45;
  flagGroup.add(finial);

  const flagGeo = new THREE.PlaneGeometry(3.3, 2.2, 14, 6);
  flagGeo.translate(1.65, 0, 0);
  const flagBasePositions = new Float32Array(flagGeo.attributes.position.array);
  const flagMesh = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({
      map: flagTex,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );
  flagMesh.position.set(0.06, 11.0, 0);
  flagMesh.castShadow = true;
  flagGroup.add(flagMesh);

  flagGroup.position.set(5.2, 0.08, 46.2);
  scene.add(flagGroup);
  registerClickable(flagGroup, 'flagpole', 4.5, 13, 4.5, 6.5);

  // ==================== NORTH: อาคารเฉลิมพระเกียรติ (อาคาร 1 - อาคารยาวหลังเดียวเกือบถึงโรงอาหาร) ====================
  const b1 = buildSchoolBlock({
    width: 56,
    depth: 9.0,
    floors: 4,
    floorHeight: 2.55,
    wallColor: 0xfaf7f2,
    stripeColor: 0xf7b6cc, // Soft pastel pink horizontal bands as requested!
    roofTexture: whiteRoofTex,
    roofColor: 0xf4f6f9, // White roof!
    roofHeight: 2.4,
    roofType: 'hip',
    bays: 18,
    registry,
    endStairColor: 0xf3e8ee,
    signTexture: b1SignTex,
    signSide: 'south',
    signWidth: 13.5,
    signHeight: 2.1,
  });
  b1.position.set(-5, 0.08, -48);
  scene.add(b1);
  registerClickable(b1, 'building1', 56, 13, 9.5, 6.5);

  // North area beside Auditorium reserved for the relocated Canteen (โรงอาหาร)

  // ==================== WIDE PARKING LOT (ที่จอดรถกว้างๆ ข้างตึก 3) ====================
  const wideParkingGroup = new THREE.Group();
  const wpW = 26.5;
  const wpD = 10.6;
  const wpPad = new THREE.Mesh(
    new THREE.BoxGeometry(wpW, 0.06, wpD),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 })
  );
  wpPad.position.y = 0.03;
  wpPad.receiveShadow = true;
  wideParkingGroup.add(wpPad);

  // Subtle concrete perimeter curbs (leaving east entrance wide open for driving in!)
  const wpCurbMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 });
  const wpCurbNorth = new THREE.Mesh(new THREE.BoxGeometry(wpW, 0.14, 0.24), wpCurbMat);
  wpCurbNorth.position.set(0, 0.07, -wpD / 2 + 0.12);
  wideParkingGroup.add(wpCurbNorth);
  const wpCurbSouth = new THREE.Mesh(new THREE.BoxGeometry(wpW, 0.14, 0.24), wpCurbMat);
  wpCurbSouth.position.set(0, 0.07, wpD / 2 - 0.12);
  wideParkingGroup.add(wpCurbSouth);
  const wpCurbWest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, wpD), wpCurbMat);
  wpCurbWest.position.set(-wpW / 2 + 0.12, 0.07, 0);
  wideParkingGroup.add(wpCurbWest);

  // Crisp white painted parking bay stripes (7 bays North + 7 bays South = 14 car bays + central driving aisle!)
  const stripeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
  const bayCount = 7;
  const baySpacing = 2.6;
  const bayStartX = -11.2;
  const bayLen = 3.65;
  const northRowZ = -3.35;
  const southRowZ = 3.35;

  for (let i = 0; i <= bayCount; i++) {
    const bx = bayStartX + i * baySpacing;
    for (const rz of [northRowZ, southRowZ]) {
      const bayLine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, bayLen), stripeWhiteMat);
      bayLine.position.set(bx, 0.065, rz);
      wideParkingGroup.add(bayLine);
    }
  }
  const totalBayW = bayCount * baySpacing;
  const bayCenterX = bayStartX + totalBayW / 2;
  const northBackLine = new THREE.Mesh(new THREE.BoxGeometry(totalBayW + 0.14, 0.02, 0.14), stripeWhiteMat);
  northBackLine.position.set(bayCenterX, 0.065, northRowZ - bayLen / 2);
  wideParkingGroup.add(northBackLine);
  const southBackLine = new THREE.Mesh(new THREE.BoxGeometry(totalBayW + 0.14, 0.02, 0.14), stripeWhiteMat);
  southBackLine.position.set(bayCenterX, 0.065, southRowZ + bayLen / 2);
  wideParkingGroup.add(southBackLine);

  // Dashed center driving aisle line (visualizing the spacious lane)
  for (let dx = -11.0; dx <= 11.0; dx += 2.2) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.12), new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.72 }));
    dash.position.set(dx, 0.065, 0);
    wideParkingGroup.add(dash);
  }

  // Dedicated scooter / motorcycle parking zone markings on the East end nearest Building 3
  for (const sz of [northRowZ, southRowZ]) {
    const boxW = 4.6;
    const boxD = 3.2;
    const boxX = 10.3;
    const edgeN = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.02, 0.12), stripeWhiteMat);
    edgeN.position.set(boxX, 0.065, sz - boxD / 2);
    wideParkingGroup.add(edgeN);
    const edgeS = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.02, 0.12), stripeWhiteMat);
    edgeS.position.set(boxX, 0.065, sz + boxD / 2);
    wideParkingGroup.add(edgeS);
    const edgeW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, boxD), stripeWhiteMat);
    edgeW.position.set(boxX - boxW / 2, 0.065, sz);
    wideParkingGroup.add(edgeW);
    const edgeE = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, boxD), stripeWhiteMat);
    edgeE.position.set(boxX + boxW / 2, 0.065, sz);
    wideParkingGroup.add(edgeE);
  }

  // 10 colorful parked low-poly cars across the 14 spacious bays (leaving open spaces for realism)
  const bayX = (idx: number) => bayStartX + (idx + 0.5) * baySpacing;
  const wpCarSpecs: [number, number, number, number][] = [
    // North row (facing South into aisle)
    [bayX(0), northRowZ, 0, 0xffffff],
    [bayX(1), northRowZ, 0, 0x38bdf8],
    [bayX(3), northRowZ, 0, 0xfacc15],
    [bayX(4), northRowZ, 0, 0xf87171],
    [bayX(6), northRowZ, 0, 0xe2e8f0],
    // South row (facing North into aisle)
    [bayX(0), southRowZ, Math.PI, 0x34d399],
    [bayX(2), southRowZ, Math.PI, 0xfb923c],
    [bayX(3), southRowZ, Math.PI, 0x93c5fd],
    [bayX(5), southRowZ, Math.PI, 0xfef08a],
    [bayX(6), southRowZ, Math.PI, 0xf472b6],
  ];
  for (const [cx, cz, ry, col] of wpCarSpecs) {
    const car = createCuteCar(col, registry, false);
    car.position.set(cx, 0.06, cz);
    car.rotation.y = ry;
    wideParkingGroup.add(car);
  }

  // 6 parked scooters neatly arranged on the East motorcycle zone nearest Building 3
  const wpScooterCols = [0xf59e0b, 0x0ea5e9, 0xec4899, 0x10b981, 0x6366f1, 0xef4444];
  wpScooterCols.forEach((scCol, i) => {
    const sc = createScooter(scCol);
    const isNorth = i < 3;
    const colIdx = i % 3;
    sc.rotation.y = isNorth ? 0 : Math.PI;
    sc.position.set(8.95 + colIdx * 1.35, 0.06, isNorth ? northRowZ : southRowZ);
    wideParkingGroup.add(sc);
  });

  // 4 night parking lamp posts illuminating the spacious lot evenly
  const lampSpots: [number, number, number][] = [
    [-12.4, -4.85, 0],
    [12.4, -4.85, Math.PI],
    [-12.4, 4.85, 0],
    [12.4, 4.85, Math.PI],
  ];
  for (const [lx, lz, ry] of lampSpots) {
    const pLamp = createStreetLamp(registry, glowTex, lx > 0 || lz < 0);
    pLamp.rotation.y = ry;
    pLamp.scale.setScalar(0.84);
    pLamp.position.set(lx, 0, lz);
    wideParkingGroup.add(pLamp);
  }

  wideParkingGroup.position.set(-26.8, 0.08, -1.6);
  scene.add(wideParkingGroup);
  registerClickable(wideParkingGroup, 'westParking', wpW + 1, 3.5, wpD + 1, 1.8);

  // ==================== NORTH-EAST: ห้องปกครอง + ที่จอดรถ + ซุ้มที่นั่ง ====================
  const officeGroup = new THREE.Group();
  const offWall = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 3.5, 5.2),
    new THREE.MeshStandardMaterial({ color: 0xfef7ec, roughness: 0.82 })
  );
  offWall.position.y = 1.75;
  offWall.castShadow = true;
  offWall.receiveShadow = true;
  officeGroup.add(offWall);

  // Brick-orange hip roof
  const offRoof = new THREE.Mesh(
    createHipRoofGeometry(10.0, 6.4, 2.0, 0.3),
    new THREE.MeshStandardMaterial({ map: orangeRoofTex, color: 0xd95f3b, roughness: 0.68, flatShading: true })
  );
  offRoof.position.y = 3.5;
  offRoof.castShadow = true;
  officeGroup.add(offRoof);

  // Glowing front & back windows
  const offWinMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xffd17a,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.45,
  });
  registry.windowMaterials.push(offWinMat);
  for (const wx of [-2.4, 0, 2.4]) {
    for (const wz of [-2.63, 2.63]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.25, 0.1), offWinMat);
      w.position.set(wx, 1.9, wz);
      officeGroup.add(w);
    }
  }
  const offSignMat = new THREE.MeshStandardMaterial({
    map: officeSignTex,
    emissiveMap: officeSignTex,
    emissive: 0xffe2a8,
    emissiveIntensity: 0,
    roughness: 0.4,
  });
  registry.signEmissiveMaterials.push(offSignMat);
  const offSign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.95), offSignMat);
  offSign.position.set(0, 3.1, 2.75);
  officeGroup.add(offSign);
  const offSignBack = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.95), offSignMat);
  offSignBack.rotation.y = Math.PI;
  offSignBack.position.set(0, 3.1, -2.75);
  officeGroup.add(offSignBack);

  officeGroup.position.set(15.2, 0.08, -33.5);
  scene.add(officeGroup);
  registerClickable(officeGroup, 'discipline', 10, 6, 6.5, 3);

  // Parking lot behind / beside ห้องปกครอง
  const parkingGroup = new THREE.Group();
  const parkPad = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 5.4),
    new THREE.MeshStandardMaterial({
      map: parkingTex,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  parkPad.rotation.x = -Math.PI / 2;
  parkPad.position.y = 0.03;
  parkPad.receiveShadow = true;
  parkingGroup.add(parkPad);

  // Light shade canopy frame over parking bays
  const canopyPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 });
  for (const px of [-4.0, 0, 4.0]) {
    for (const pz of [-2.3, 2.3]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.8, 6), canopyPoleMat);
      p.position.set(px, 1.4, pz);
      parkingGroup.add(p);
    }
  }
  const canopyRoof = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.14, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.25 })
  );
  canopyRoof.position.y = 2.82;
  canopyRoof.castShadow = true;
  parkingGroup.add(canopyRoof);

  // Parked cars
  const parkedCarColors = [0xf8fafc, 0x38bdf8, 0xfb7185];
  parkedCarColors.forEach((col, i) => {
    const pc = createCuteCar(col, registry, false);
    pc.position.set(-2.9 + i * 2.1, 0.03, -0.35);
    parkingGroup.add(pc);
  });
  // Parked scooters
  const scooterColors = [0xf59e0b, 0x10b981, 0x6366f1];
  scooterColors.forEach((col, i) => {
    const sc = createScooter(col);
    sc.position.set(2.9 + i * 0.65, 0.03, 0.45);
    parkingGroup.add(sc);
  });

  parkingGroup.position.set(4.5, 0.08, -33.0);
  scene.add(parkingGroup);
  registerClickable(parkingGroup, 'parking', 9.2, 3.5, 6, 1.8);

  // Seating Gazebos (ซุ้มที่นั่งข้างห้องปกครอง)
  const gazeboGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const gz = createGazebo(registry, orangeRoofTex);
    gz.position.set(-5.2 + i * 5.2, 0, 0);
    gazeboGroup.add(gz);
  }
  gazeboGroup.position.set(-8.4, 0.08, -33.2);
  scene.add(gazeboGroup);
  registerClickable(gazeboGroup, 'gazebos', 15.5, 4.5, 5, 2.2);

  // ==================== WEST: หอประชุม (ชั้นบน) + ห้องสหกรณ์/ที่นั่งกินข้าว (ชั้นล่าง) ====================
  const audGroup = new THREE.Group();
  const audW = 19.5;
  const audD = 13.5;

  const audFloorMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.88 });
  const audFloor = new THREE.Mesh(new THREE.BoxGeometry(audW, 0.35, audD), audFloorMat);
  audFloor.position.y = 0.175;
  audFloor.receiveShadow = true;
  audGroup.add(audFloor);

  // Lower floor open colonnade pillars (y = 0.35 to 3.65)
  const pillarCreamMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.78 });
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      if (ix > -2 && ix < 2 && iz === 0) continue; // Keep interior open for coop & seating
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.3, 0.65), pillarCreamMat);
      pil.position.set(ix * 4.5, 2.0, iz * 5.6);
      pil.castShadow = true;
      pil.receiveShadow = true;
      audGroup.add(pil);
    }
  }

  // Cooperative shop booth (ห้องสหกรณ์) on the RIGHT / NORTH side underneath the Auditorium
  const coopBody = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.85, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.75 })
  );
  coopBody.position.set(-5.2, 1.75, -2.5);
  coopBody.castShadow = true;
  audGroup.add(coopBody);

  const coopAwning = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 0.25, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.65 })
  );
  coopAwning.position.set(-5.2, 2.75, 0.3);
  coopAwning.rotation.x = 0.22;
  audGroup.add(coopAwning);

  const coopWinMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xffd27d,
    emissiveIntensity: 0.12,
  });
  const coopCounter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.15, 0.2), coopWinMat);
  coopCounter.position.set(-5.2, 1.7, -0.18);
  audGroup.add(coopCounter);
  registry.windowMaterials.push(coopWinMat);

  const coopSignMat = new THREE.MeshStandardMaterial({
    map: coopSignTex,
    emissiveMap: coopSignTex,
    emissive: 0xd1fae5,
    emissiveIntensity: 0,
  });
  registry.signEmissiveMaterials.push(coopSignMat);
  const coopSign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), coopSignMat);
  coopSign.position.set(-5.2, 3.05, 0.9);
  audGroup.add(coopSign);
  const coopSignEast = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), coopSignMat);
  coopSignEast.rotation.y = Math.PI / 2;
  coopSignEast.position.set(-1.56, 2.65, -2.5);
  audGroup.add(coopSignEast);

  // Dining tables & benches under the auditorium (beside the co-op on the right/north side & central walkway)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const dt = createDiningTable(0xfef3c7, 0x34d399);
      dt.scale.set(0.92, 1, 0.94);
      dt.position.set(0.6 + col * 3.05, 0.35, -3.0 + row * 4.4);
      audGroup.add(dt);
    }
  }

  // Warm hanging lights underneath the auditorium ceiling
  for (const lx of [-3.5, 2.0, 7.2]) {
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffca6b,
      emissiveIntensity: 0.08,
    });
    const pBulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), pMat);
    pBulb.position.set(lx, 3.45, 1.2);
    audGroup.add(pBulb);
    registry.lampBulbMaterials.push(pMat);
  }
  const audUnderPt = new THREE.PointLight(0xffd084, 0, 22, 1.4);
  audUnderPt.position.set(2.5, 3.1, 1.0);
  audGroup.add(audUnderPt);
  registry.lampPointLights.push(audUnderPt);

  // Extended outdoor dining seating & protective sunshade awning in front of Auditorium (leaving both stair bases open!)
  const stairZoneD = 2.35;
  const patioW = 4.9;
  const patioD = 9.4;
  const patioX = audW / 2 + stairZoneD + patioW / 2 + 0.12;
  const patioSlab = new THREE.Mesh(
    new THREE.BoxGeometry(patioW, 0.24, patioD),
    new THREE.MeshStandardMaterial({ color: 0xe7e5e0, roughness: 0.88 })
  );
  patioSlab.position.set(patioX, 0.12, 0);
  patioSlab.receiveShadow = true;
  audGroup.add(patioSlab);

  // Sloped sunshade awning (กันสาดกันแดด) protecting outdoor lunch tables
  const awningGroup = new THREE.Group();
  const awningMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488, // Vibrant teal waterproof sunshade
    roughness: 0.58,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const awningTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.65,
  });
  const awningFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.62,
  });

  const awningSheet = new THREE.Mesh(new THREE.BoxGeometry(patioW + 0.55, 0.12, patioD + 0.55), awningMat);
  awningSheet.position.set(patioX + 0.1, 3.06, 0);
  awningSheet.rotation.z = -0.14; // Slopes gently outward to shed sun & rain
  awningSheet.castShadow = true;
  awningSheet.receiveShadow = true;
  awningGroup.add(awningSheet);

  const valance = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, patioD + 0.58), awningTrimMat);
  valance.position.set(patioX + patioW / 2 + 0.32, 2.58, 0);
  valance.castShadow = true;
  awningGroup.add(valance);

  for (let i = -2; i <= 2; i++) {
    const pz = i * 2.22;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(patioW + 0.3, 0.1, 0.12), awningFrameMat);
    rib.position.set(patioX + 0.08, 2.96, pz);
    rib.rotation.z = -0.14;
    awningGroup.add(rib);

    const postOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 2.64, 8), awningFrameMat);
    postOuter.position.set(patioX + patioW / 2 + 0.08, 1.38, pz);
    postOuter.castShadow = true;
    awningGroup.add(postOuter);

    const postInner = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 3.24, 8), awningFrameMat);
    postInner.position.set(patioX - patioW / 2 + 0.08, 1.68, pz);
    postInner.castShadow = true;
    awningGroup.add(postInner);
  }
  audGroup.add(awningGroup);

  // 4 outdoor dining tables & benches tucked comfortably beneath the sunshade awning
  for (let i = 0; i < 4; i++) {
    const tz = -3.35 + i * 2.24;
    const outdoorTable = createDiningTable(0xfffbeb, 0x14b8a6);
    outdoorTable.rotation.y = Math.PI / 2;
    outdoorTable.scale.set(0.84, 1, 0.9);
    outdoorTable.position.set(patioX + 0.1, 0.24, tz);
    audGroup.add(outdoorTable);
  }

  // Warm pendant lamps underneath the sunshade awning for cozy evening dining
  for (const lz of [-2.25, 0, 2.25]) {
    const aBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffca6b,
      emissiveIntensity: 0.08,
    });
    const aBulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), aBulbMat);
    aBulb.position.set(patioX + 0.25, 2.75, lz);
    audGroup.add(aBulb);
    registry.lampBulbMaterials.push(aBulbMat);
  }
  const awningPt = new THREE.PointLight(0xffd084, 0, 16, 1.5);
  awningPt.position.set(patioX + 0.25, 2.55, 0);
  audGroup.add(awningPt);
  registry.lampPointLights.push(awningPt);

  // Upper floor Auditorium hall (ชั้นบน)
  const audUpper = new THREE.Mesh(
    new THREE.BoxGeometry(audW, 4.9, audD),
    new THREE.MeshStandardMaterial({ color: 0xf7e9c6, roughness: 0.8 })
  );
  audUpper.position.y = 3.65 + 2.45;
  audUpper.castShadow = true;
  audUpper.receiveShadow = true;
  audGroup.add(audUpper);

  // Trim band separating lower coop/dining from upper auditorium
  const audBand = new THREE.Mesh(
    new THREE.BoxGeometry(audW + 0.55, 0.42, audD + 0.55),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 })
  );
  audBand.position.y = 3.68;
  audGroup.add(audBand);

  // Auditorium upper windows (glow warmly at night)
  const audWinMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xffd27a,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.45,
  });
  registry.windowMaterials.push(audWinMat);

  for (const wx of [-6.5, -3.2, 0, 3.2, 6.5]) {
    for (const wz of [-audD / 2 - 0.04, audD / 2 + 0.04]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 0.12), audWinMat);
      w.position.set(wx, 6.2, wz);
      audGroup.add(w);
    }
  }
  // Flanking windows on East front wall (center z=0 reserved ONLY for the grand central Auditorium entrance!)
  for (const wz of [-4.2, 4.2]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 2.15), audWinMat);
    w.position.set(audW / 2 + 0.04, 6.2, wz);
    audGroup.add(w);
  }

  // Grand CENTRAL upper Auditorium entrance + Symmetrical flanking staircases on North & South leading to the center door!
  const stairMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.86 });
  const stairSideMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 });
  const stairRailMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.62 });
  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    emissive: 0xffd27a,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.4,
  });
  registry.windowMaterials.push(doorGlassMat);

  const frontWallX = audW / 2;
  const stairW = 2.1; // Depth protruding east from auditorium wall
  const stairCenterX = frontWallX + stairW / 2 + 0.05;
  const landD = 4.2; // Width of central entrance landing along Z
  const landY = 3.85;

  // Central elevated landing platform right in front of the single central door
  const centerLanding = new THREE.Mesh(new THREE.BoxGeometry(stairW + 0.15, 0.32, landD), stairMat);
  centerLanding.position.set(stairCenterX, landY - 0.16, 0);
  centerLanding.castShadow = true;
  centerLanding.receiveShadow = true;
  audGroup.add(centerLanding);

  // Two supporting columns underneath the central landing corners
  for (const cz of [-landD / 2 + 0.28, landD / 2 - 0.28]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, landY - 0.32, 0.45), pillarCreamMat);
    col.position.set(frontWallX + stairW - 0.2, (landY - 0.32) / 2, cz);
    col.castShadow = true;
    audGroup.add(col);
  }

  // Front guardrail across the central landing (keeps center balcony enclosed except side stair openings)
  const frontGuard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, landD), stairRailMat);
  frontGuard.position.set(frontWallX + stairW - 0.04, landY + 0.92, 0);
  audGroup.add(frontGuard);
  for (const gz of [-landD / 2 + 0.12, -0.7, 0.7, landD / 2 - 0.12]) {
    const gPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.96, 6), stairRailMat);
    gPost.position.set(frontWallX + stairW - 0.04, landY + 0.46, gz);
    audGroup.add(gPost);
  }

  // Single GRAND central double-door entrance (เข้าได้แค่ตรงกลาง!)
  const centralDoor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.7, 2.85), doorFrameMat);
  centralDoor.position.set(frontWallX + 0.08, landY + 1.35, 0);
  audGroup.add(centralDoor);
  for (const dz of [-0.62, 0.62]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.95, 0.98), doorGlassMat);
    pane.position.set(frontWallX + 0.09, landY + 1.45, dz);
    audGroup.add(pane);
  }

  // Sloped protective canopy over central entrance door
  const centerCanopy = new THREE.Mesh(new THREE.BoxGeometry(stairW + 0.55, 0.16, landD + 0.4), stairSideMat);
  centerCanopy.position.set(stairCenterX + 0.12, landY + 2.95, 0);
  centerCanopy.rotation.z = -0.12;
  centerCanopy.castShadow = true;
  audGroup.add(centerCanopy);

  // Warm entrance lamp above central door glowing at night
  const cDoorBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffca6b,
    emissiveIntensity: 0.08,
  });
  const cDoorBulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), cDoorBulbMat);
  cDoorBulb.position.set(frontWallX + 1.1, landY + 2.68, 0);
  audGroup.add(cDoorBulb);
  registry.lampBulbMaterials.push(cDoorBulbMat);

  // Two symmetrical flanking staircases rising from North (z = -7.6) & South (z = +7.6) straight into the central landing!
  for (const side of [-1, 1] as const) {
    const steps = 11;
    const runTotal = 5.4;
    const stepRun = runTotal / steps;
    const stepRise = (landY - 0.18) / steps;
    const startZ = side * (landD / 2);

    for (let s = 0; s < steps; s++) {
      const sh = stepRise * (steps - s);
      const sz = startZ + side * stepRun * (s + 0.5);
      const stepBlock = new THREE.Mesh(new THREE.BoxGeometry(stairW - 0.1, sh, stepRun + 0.04), stairMat);
      stepBlock.position.set(stairCenterX, sh / 2, sz);
      stepBlock.castShadow = true;
      stepBlock.receiveShadow = true;
      audGroup.add(stepBlock);
    }

    // Outer sloped steel handrail bar on East edge
    const slopeLen = Math.hypot(runTotal, landY - 0.18);
    const slopeAngle = Math.atan2(landY - 0.18, runTotal);
    const railX = frontWallX + stairW - 0.04;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, slopeLen + 0.1), stairRailMat);
    rail.position.set(railX, landY / 2 + 0.9, startZ + side * (runTotal / 2));
    rail.rotation.x = side * slopeAngle;
    audGroup.add(rail);

    for (let p = 0; p <= 4; p++) {
      const t = p / 4;
      const pz = startZ + side * t * runTotal;
      const py = landY * (1 - t);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), stairRailMat);
      post.position.set(railX, py + 0.45, pz);
      audGroup.add(post);
    }
  }

  // Dark charcoal-gray gabled roof (หลังคาสีเทาเข้ม!)
  const audRoof = new THREE.Mesh(
    createGableRoofGeometry(audW + 2.2, audD + 2.2, 3.6),
    new THREE.MeshStandardMaterial({
      map: darkGrayRoofTex,
      color: 0x3b4252,
      roughness: 0.66,
      metalness: 0.12,
      flatShading: true,
    })
  );
  audRoof.position.y = 8.55;
  audRoof.castShadow = true;
  audRoof.receiveShadow = true;
  audGroup.add(audRoof);

  // Auditorium Thai sign facing East right above the central entrance canopy!
  const audSignMat = new THREE.MeshStandardMaterial({
    map: audSignTex,
    emissiveMap: audSignTex,
    emissive: 0xffe09c,
    emissiveIntensity: 0,
    roughness: 0.4,
  });
  registry.signEmissiveMaterials.push(audSignMat);
  const audSign = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.9), audSignMat);
  audSign.rotation.y = Math.PI / 2;
  audSign.position.set(audW / 2 + 0.48, 7.9, 0);
  audGroup.add(audSign);

  audGroup.position.set(-31.5, 0.08, -15.5);
  scene.add(audGroup);
  registerClickable(audGroup, 'auditorium', audW + stairZoneD + patioW + 1, 12.5, audD + 3.0, 6.2);

  // ==================== WEST: โรงอาหาร (Canteen) ====================
  const canteenGroup = new THREE.Group();
  const cW = 16.5;
  const cD = 8.8;

  const cFloor = new THREE.Mesh(
    new THREE.BoxGeometry(cW, 0.25, cD),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 })
  );
  cFloor.position.y = 0.125;
  cFloor.receiveShadow = true;
  canteenGroup.add(cFloor);

  // Colorful food stalls along back (west) wall
  const stallColors = [0xfb923c, 0x38bdf8, 0xf472b6, 0x4ade80];
  for (let i = 0; i < 4; i++) {
    const stall = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.6, 1.8),
      new THREE.MeshStandardMaterial({ color: stallColors[i], roughness: 0.72 })
    );
    stall.position.set(-cW / 2 + 1.25, 1.45, -3.0 + i * 2.0);
    stall.castShadow = true;
    canteenGroup.add(stall);
  }

  // Dining tables inside canteen
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const dt = createDiningTable(0xffffff, 0x60a5fa);
      dt.position.set(-2.2 + c * 3.8, 0.25, -2.0 + r * 3.8);
      canteenGroup.add(dt);
    }
  }

  // Steel columns holding airy wide roof
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.6 });
  for (const cx of [-cW / 2 + 0.4, 0, cW / 2 - 0.4]) {
    for (const cz of [-cD / 2 + 0.4, cD / 2 - 0.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.1, 8), steelMat);
      col.position.set(cx, 2.15, cz);
      col.castShadow = true;
      canteenGroup.add(col);
    }
  }

  const cRoof = new THREE.Mesh(
    createGableRoofGeometry(cW + 1.6, cD + 1.8, 2.2),
    new THREE.MeshStandardMaterial({
      map: blueGrayRoofTex,
      color: 0x6e8599,
      roughness: 0.62,
      metalness: 0.2,
      flatShading: true,
    })
  );
  cRoof.position.y = 4.2;
  cRoof.castShadow = true;
  cRoof.receiveShadow = true;
  canteenGroup.add(cRoof);

  const cantSignMat = new THREE.MeshStandardMaterial({
    map: canteenSignTex,
    emissiveMap: canteenSignTex,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0,
    roughness: 0.4,
  });
  registry.signEmissiveMaterials.push(cantSignMat);
  const cantSign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.0), cantSignMat);
  cantSign.rotation.y = Math.PI / 2;
  cantSign.position.set(cW / 2 + 0.15, 4.15, 0);
  canteenGroup.add(cantSign);

  const cantPt = new THREE.PointLight(0xffdca0, 0, 18, 1.5);
  cantPt.position.set(1.5, 3.6, 0);
  canteenGroup.add(cantPt);
  registry.lampPointLights.push(cantPt);

  // Relocated to North zone right beside the Auditorium!
  canteenGroup.position.set(-31.0, 0.08, -31.5);
  scene.add(canteenGroup);
  registerClickable(canteenGroup, 'canteen', cW + 1, 6.5, cD + 1, 3.2);

  // Small iconic yellow-roofed courtyard pavilion beside Building 2 & the west track
  const yellowPav = new THREE.Group();
  const ypRoof = new THREE.Mesh(
    createHipRoofGeometry(4.2, 4.6, 1.35, 0.25),
    new THREE.MeshStandardMaterial({ map: yellowRoofTex, color: 0xe6c754, roughness: 0.7, flatShading: true })
  );
  ypRoof.position.y = 2.85;
  ypRoof.castShadow = true;
  yellowPav.add(ypRoof);
  for (const px of [-1.6, 1.6]) {
    for (const pz of [-1.8, 1.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.85, 6), steelMat);
      post.position.set(px, 1.425, pz);
      yellowPav.add(post);
    }
  }
  yellowPav.position.set(-14.2, 0.08, 15.2);
  scene.add(yellowPav);

  // ==================== WEST: อาคารเรียน 3 แนวยาวหลังคาสีส้มอิฐ (N-S) ====================
  const b2w = buildSchoolBlock({
    width: 34,
    depth: 8.6,
    floors: 3,
    floorHeight: 2.65,
    wallColor: 0xfdf1e2,
    stripeColor: 0xe07a5f,
    roofTexture: orangeRoofTex,
    roofColor: 0xd05c38,
    roofHeight: 2.45,
    roofType: 'hip',
    bays: 10,
    registry,
    endStairColor: 0xf4dcc4,
    signTexture: b2To3SignTex,
    signSide: 'south', // rotated +90deg Y so local south faces East toward the football field
    signWidth: 7.4,
    signHeight: 1.7,
  });
  b2w.rotation.y = Math.PI / 2;
  b2w.position.set(-21, 0.08, 22);
  scene.add(b2w);
  registerClickable(b2w, 'building2w', 34, 11.5, 9, 5.5);

  // Iconic yellow-roofed covered workshops behind Building 2W (Image 1 & 2)
  const addYellowWorkshop = (x: number, z: number, w: number, d: number) => {
    const wg = new THREE.Group();
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(w, 3.4, d),
      new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.85 })
    );
    b.position.y = 1.7;
    b.castShadow = true;
    wg.add(b);
    const r = new THREE.Mesh(
      createGableRoofGeometry(w + 1.0, d + 1.0, 1.5),
      new THREE.MeshStandardMaterial({ map: yellowRoofTex, color: 0xe2be42, roughness: 0.72, flatShading: true })
    );
    r.position.y = 3.4;
    r.castShadow = true;
    wg.add(r);
    wg.position.set(x, 0.08, z);
    scene.add(wg);
  };
  addYellowWorkshop(-33.5, 25, 11.5, 5.5);
  addYellowWorkshop(-32.5, 34, 6.2, 12);

  // ==================== BEHIND BUILDING 3: โดมจอดรถแบบมีร่ม (Shaded Covered Parking Dome) ====================
  const rearDomeGroup = new THREE.Group();
  const rdW = 12.8;
  const rdD = 15.0;
  const rdLegH = 3.85;

  // Shaded concrete parking slab
  const rdPad = new THREE.Mesh(
    new THREE.BoxGeometry(rdW, 0.06, rdD),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 })
  );
  rdPad.position.y = 0.03;
  rdPad.receiveShadow = true;
  rearDomeGroup.add(rdPad);

  // White parking bay markings (2 rows of 4 car bays facing central N-S aisle)
  const rdLineMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
  const rdBayCount = 4;
  const rdBayStep = 2.55;
  const rdStartZ = -3.85;
  const rdBayLen = 3.6;
  const rdWestX = -3.65;
  const rdEastX = 3.65;

  for (let i = 0; i <= rdBayCount; i++) {
    const bz = rdStartZ + i * rdBayStep;
    for (const bx of [rdWestX, rdEastX]) {
      const ln = new THREE.Mesh(new THREE.BoxGeometry(rdBayLen, 0.02, 0.14), rdLineMat);
      ln.position.set(bx, 0.065, bz);
      rearDomeGroup.add(ln);
    }
  }
  const rdTotalLen = rdBayCount * rdBayStep;
  const rdMidZ = rdStartZ + rdTotalLen / 2;
  for (const ex of [rdWestX - rdBayLen / 2, rdEastX + rdBayLen / 2]) {
    const backLn = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, rdTotalLen + 0.14), rdLineMat);
    backLn.position.set(ex, 0.065, rdMidZ);
    rearDomeGroup.add(backLn);
  }
  // Dashed yellow aisle line running north-south through the covered dome
  const rdDashMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.72 });
  for (let dz = -6.0; dz <= 6.2; dz += 2.1) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 1.05), rdDashMat);
    dash.position.set(0, 0.065, dz);
    rearDomeGroup.add(dash);
  }

  // Steel support columns along West & East edges + arched truss ribs
  const rdSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.44,
    metalness: 0.66,
  });
  for (let i = 0; i <= 4; i++) {
    const pz = -rdD / 2 + 0.9 + (i / 4) * (rdD - 1.8);
    for (const px of [-rdW / 2 + 0.65, rdW / 2 - 0.65]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, rdLegH, 0.28), rdSteelMat);
      col.position.set(px, rdLegH / 2, pz);
      col.castShadow = true;
      rearDomeGroup.add(col);
    }
    // Cross tie-bar underneath vault arch
    const tie = new THREE.Mesh(new THREE.BoxGeometry(rdW - 1.3, 0.16, 0.18), rdSteelMat);
    tie.position.set(0, rdLegH - 0.12, pz);
    rearDomeGroup.add(tie);
  }

  // Curved steel-blue barrel-vault parking dome roof (โดมหลังคาโค้งกันแดดกันฝน)
  const rdVaultR = rdW * 0.64;
  const rdSpan = Math.asin(Math.min(0.95, (rdW / 2 + 0.45) / rdVaultR)) * 2;
  const rdShape = new THREE.Shape();
  const rdSegs = 16;
  const rdThick = 0.26;
  for (let i = 0; i <= rdSegs; i++) {
    const a = Math.PI / 2 - rdSpan / 2 + (i / rdSegs) * rdSpan;
    const x = Math.cos(a) * rdVaultR;
    const y = Math.sin(a) * rdVaultR;
    if (i === 0) rdShape.moveTo(x, y);
    else rdShape.lineTo(x, y);
  }
  for (let i = rdSegs; i >= 0; i--) {
    const a = Math.PI / 2 - rdSpan / 2 + (i / rdSegs) * rdSpan;
    const x = Math.cos(a) * (rdVaultR - rdThick);
    const y = Math.sin(a) * (rdVaultR - rdThick);
    rdShape.lineTo(x, y);
  }
  rdShape.closePath();

  const rdVaultGeo = new THREE.ExtrudeGeometry(rdShape, {
    depth: rdD + 0.8,
    bevelEnabled: false,
  });
  rdVaultGeo.translate(0, 0, -(rdD + 0.8) / 2);
  const rdEdgeY = Math.cos(rdSpan / 2) * rdVaultR;
  rdVaultGeo.translate(0, rdLegH - rdEdgeY, 0);
  rdVaultGeo.computeVertexNormals();

  const rdRoofMat = new THREE.MeshStandardMaterial({
    color: 0x4f7fa3, // Clean sky-steel blue parking dome roof
    roughness: 0.48,
    metalness: 0.22,
    flatShading: true,
  });
  const rdRoof = new THREE.Mesh(rdVaultGeo, rdRoofMat);
  rdRoof.castShadow = true;
  rdRoof.receiveShadow = true;
  rearDomeGroup.add(rdRoof);

  // Subtle decorative trim fascia on North & South arch faces + crisp "โดมจอดรถ" sign on North entrance
  const rdSignMat = new THREE.MeshStandardMaterial({
    map: parkingDomeSignTex,
    emissiveMap: parkingDomeSignTex,
    emissive: 0xdbeafe,
    emissiveIntensity: 0,
    roughness: 0.38,
  });
  registry.signEmissiveMaterials.push(rdSignMat);
  const rdSign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.0), rdSignMat);
  rdSign.rotation.y = Math.PI;
  rdSign.position.set(0, rdLegH + 0.45, -rdD / 2 - 0.45);
  rearDomeGroup.add(rdSign);

  // 6 cute parked cars sheltered comfortably inside the shaded dome
  const rdBayZ = (idx: number) => rdStartZ + (idx + 0.5) * rdBayStep;
  const rdCars: [number, number, number, number][] = [
    [rdWestX, rdBayZ(0), Math.PI / 2, 0xffffff],
    [rdWestX, rdBayZ(2), Math.PI / 2, 0x38bdf8],
    [rdWestX, rdBayZ(3), Math.PI / 2, 0xfacc15],
    [rdEastX, rdBayZ(0), -Math.PI / 2, 0xf87171],
    [rdEastX, rdBayZ(1), -Math.PI / 2, 0x34d399],
    [rdEastX, rdBayZ(3), -Math.PI / 2, 0xe2e8f0],
  ];
  for (const [cx, cz, ry, col] of rdCars) {
    const car = createCuteCar(col, registry, false);
    car.position.set(cx, 0.06, cz);
    car.rotation.y = ry;
    rearDomeGroup.add(car);
  }

  // 3 scooters tucked cleanly near the North entrance inside the shade
  const rdScooterCols = [0xf59e0b, 0xec4899, 0x0ea5e9];
  rdScooterCols.forEach((scCol, i) => {
    const sc = createScooter(scCol);
    sc.rotation.y = 0;
    sc.position.set(-4.2 + i * 1.4, 0.06, -5.75);
    rearDomeGroup.add(sc);
  });

  // Warm overhead dome ceiling lights glowing softly at night
  for (const lz of [-3.8, 1.2, 5.2]) {
    const lmMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffe4a0,
      emissiveIntensity: 0,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.55), lmMat);
    strip.position.set(0, rdLegH + 0.85, lz);
    rearDomeGroup.add(strip);
    registry.domeLightMeshes.push(lmMat);
  }
  const rdPt = new THREE.PointLight(0xffe0b2, 0, 22, 1.35);
  rdPt.position.set(0, rdLegH + 0.25, 0);
  rearDomeGroup.add(rdPt);
  registry.domePointLights.push(rdPt);

  rearDomeGroup.position.set(-34.0, 0.08, 13.5);
  scene.add(rearDomeGroup);
  registerClickable(rearDomeGroup, 'rearParkingDome', rdW + 1, 7.2, rdD + 1, 3.6);

  // ==================== SOUTH: โดมอเนกประสงค์ (Giant Curved Brick-Orange Roof!) ====================
  const domeGroup = new THREE.Group();
  const domeW = 26.5;
  const domeD = 18.0;
  const domeLegH = 5.6;

  // Interior painted sports court floor
  const domeCourt = new THREE.Mesh(
    new THREE.PlaneGeometry(domeW - 0.6, domeD - 0.6),
    new THREE.MeshStandardMaterial({
      map: domeCourtTex,
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  domeCourt.rotation.x = -Math.PI / 2;
  domeCourt.position.y = 0.14;
  domeCourt.receiveShadow = true;
  domeGroup.add(domeCourt);

  // Steel truss columns along North & South perimeter
  const domeSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.68,
  });
  for (let i = 0; i <= 5; i++) {
    const px = -domeW / 2 + 1.1 + (i / 5) * (domeW - 2.2);
    for (const pz of [-domeD / 2 + 0.9, domeD / 2 - 0.9]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, domeLegH, 0.36), domeSteelMat);
      col.position.set(px, domeLegH / 2, pz);
      col.castShadow = true;
      domeGroup.add(col);
    }
    // Cross tie-beam underneath vault
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, domeD - 1.6), domeSteelMat);
    beam.position.set(px, domeLegH - 0.15, 0);
    domeGroup.add(beam);
  }

  // Barrel-vault curved roof in light green (สีเขียวอ่อน)!
  const vaultRadius = domeD * 0.66;
  const vaultSpanAngle = Math.asin(Math.min(0.95, (domeD / 2 + 0.6) / vaultRadius)) * 2;
  const vaultShape = new THREE.Shape();
  const segs = 20;
  const thick = 0.42;

  for (let i = 0; i <= segs; i++) {
    const a = Math.PI / 2 - vaultSpanAngle / 2 + (i / segs) * vaultSpanAngle;
    const x = Math.cos(a) * vaultRadius;
    const y = Math.sin(a) * vaultRadius;
    if (i === 0) vaultShape.moveTo(x, y);
    else vaultShape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = Math.PI / 2 - vaultSpanAngle / 2 + (i / segs) * vaultSpanAngle;
    const x = Math.cos(a) * (vaultRadius - thick);
    const y = Math.sin(a) * (vaultRadius - thick);
    vaultShape.lineTo(x, y);
  }
  vaultShape.closePath();

  const vaultGeo = new THREE.ExtrudeGeometry(vaultShape, {
    depth: domeW + 1.4,
    bevelEnabled: false,
  });
  vaultGeo.translate(0, 0, -(domeW + 1.4) / 2);
  vaultGeo.rotateY(Math.PI / 2);

  // Compute y-offset so eaves sit cleanly on domeLegH
  const edgeY = Math.cos(vaultSpanAngle / 2) * vaultRadius;
  vaultGeo.translate(0, domeLegH - edgeY, 0);
  vaultGeo.computeVertexNormals();

  const domeRoofMat = new THREE.MeshStandardMaterial({
    color: 0x86d692, // Light green (สีเขียวอ่อน)
    roughness: 0.58,
    metalness: 0.08,
    flatShading: true,
  });
  const domeRoof = new THREE.Mesh(vaultGeo, domeRoofMat);
  domeRoof.castShadow = true;
  domeRoof.receiveShadow = true;
  domeGroup.add(domeRoof);

  // Overhead dome court floodlights (glow warmly inside the dome at night!)
  for (const lx of [-8.2, 0, 8.2]) {
    for (const lz of [-4.2, 4.2]) {
      const dmMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xffe4a0,
        emissiveIntensity: 0,
      });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.8), dmMat);
      lamp.position.set(lx, domeLegH + 1.35, lz);
      domeGroup.add(lamp);
      registry.domeLightMeshes.push(dmMat);
    }
  }
  for (const lx of [-6.5, 6.5]) {
    const dPt = new THREE.PointLight(0xffdfb0, 0, 32, 1.3);
    dPt.position.set(lx, domeLegH + 0.5, 0);
    domeGroup.add(dPt);
    registry.domePointLights.push(dPt);
  }

  domeGroup.position.set(5, 0.08, 34);
  scene.add(domeGroup);
  registerClickable(domeGroup, 'dome', domeW + 1, 12, domeD + 1, 6);

  // Small red-roofed utility kiosks & parked cars tucked south of Dome (exact match Image 1 & 2)
  for (let i = 0; i < 2; i++) {
    const k = new THREE.Group();
    const kb = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.3, 2.6),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.82 })
    );
    kb.position.y = 1.15;
    kb.castShadow = true;
    k.add(kb);
    const kr = new THREE.Mesh(
      createHipRoofGeometry(3.8, 3.2, 0.9, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xd94848, roughness: 0.7, flatShading: true })
    );
    kr.position.y = 2.3;
    kr.castShadow = true;
    k.add(kr);
    k.position.set(-4.2 + i * 4.2, 0.08, 45.2);
    scene.add(k);
  }
  for (let i = 0; i < 2; i++) {
    const dc = createCuteCar(i === 0 ? 0xe2e8f0 : 0xf97316, registry, false);
    dc.rotation.y = Math.PI / 2;
    dc.position.set(10.6 + i * 4.6, 0.08, 45.4);
    scene.add(dc);
  }

  // ==================== SOUTH: อาคารเรียน 3 (Bottom Edge E-W, Light-Blue Brick Walls) ====================
  const b3 = buildSchoolBlock({
    width: 44,
    depth: 8.8,
    floors: 3,
    floorHeight: 2.65,
    wallColor: 0xbde0f5,
    wallTexture: lightBlueBrickTex, // Soft light-blue brick wall texture (ผนังอิฐสีฟ้าอ่อน)!
    stripeColor: 0x7fb8db,
    roofTexture: whiteRoofTex,
    roofColor: 0x7b8594, // Clean medium gray tiled roof (หลังคาสีเทา)
    roofHeight: 2.55,
    roofType: 'hip',
    bays: 14,
    registry,
    endStairColor: 0xd5ebf7,
    signTexture: b3SignTex,
    signSide: 'north',
    signWidth: 7.4,
    signHeight: 1.7,
  });
  b3.position.set(-1, 0.08, 54);
  scene.add(b3);
  registerClickable(b3, 'building3', 44, 12, 9.2, 6);

  // ==================== TREES & LANDSCAPING ====================
  const treeCoords: [number, number, number][] = [
    // Lush shade line along north edge of football field (in front of อาคาร 1 & ซุ้มที่นั่ง)
    [-8, -28, 1.05], [-3, -28, 0.95], [2, -28, 1.0], [7, -28, 0.92], [12, -28, 1.05], [17, -28, 0.98],
    // Along East fence next to ซอยสุขาภิบาล 10
    [22.8, -23, 1.0], [22.8, -14, 0.94], [22.8, -5, 1.04], [22.8, 4, 0.92],
    [22.8, 13, 1.02], [22.8, 22, 0.96], [22.8, 31, 1.0], [22.8, 41, 0.95],
    // Between west side plaza and football field (cleared west lot for expanded parking!)
    [-13.5, -24, 1.15], [-11.8, -15.5, 0.85], [-13.8, -8.8, 0.78], [-13.5, 11, 0.95], [-13.5, 25, 0.92],
    // South border trees along อาคารเรียน 3
    [-26, 56, 1.05], [-20, 62.5, 0.95], [-10, 62.5, 1.02], [0, 62.5, 0.94], [10, 62.5, 1.05], [19, 62.5, 0.96],
    // West & North perimeter greenery
    [-40, -54, 1.2], [-44, -42, 1.15], [-46, -28, 1.1], [-46, -12, 1.08],
    [-44, 6, 1.12], [-45, 22, 1.0], [-43, 38, 1.15], [-38, 50, 1.08],
    [-12, -55, 0.95], [16, -56, 1.0], [24, -54, 0.92],
    // Trees framing east side of ซอยสุขาภิบาล 10
    [38, -32, 1.05], [38, -8, 1.0], [38, 18, 1.1], [38, 42, 0.98],
  ];
  treeCoords.forEach(([tx, tz, sc], idx) => {
    const t = createLowPolyTree(idx * 1.7 + 0.5, sc);
    t.position.set(tx, 0, tz);
    scene.add(t);
  });

  // Tropical palm accents by entrance & south corner
  const palmCoords: [number, number, number][] = [
    [22.5, -35.5, 1.05],
    [22.5, -45.5, 0.95],
    [22.5, 49.5, 1.02],
    [-13.5, 43.5, 0.95],
  ];
  for (const [px, pz, sc] of palmCoords) {
    const palm = createPalmTree(sc);
    palm.position.set(px, 0, pz);
    scene.add(palm);
  }

  // ==================== SURROUNDING LOW-POLY NEIGHBORHOOD ====================
  // East side of ซอยสุขาภิบาล 10
  const eastHouses: [number, number, number, number, number, number, number][] = [
    [43, -36, 7.2, 4.5, 8.0, 0xf8fafc, 0x64748b],
    [43.5, -24, 6.8, 5.2, 9.0, 0xfef3c7, 0x92400e],
    [42.8, -12, 7.5, 4.2, 7.8, 0xe0f2fe, 0x475569],
    [44, 0, 8.0, 4.8, 8.4, 0xfdf2f8, 0xb45309],
    [43.2, 13, 7.4, 4.0, 7.5, 0xecfdf5, 0x3b82f6],
    [43.8, 25, 7.8, 4.6, 8.2, 0xf8fafc, 0xc2410c],
    [42.5, 38, 7.2, 4.2, 8.0, 0xfef9c3, 0x64748b],
    [44.2, 50, 8.2, 5.0, 8.6, 0xf1f5f9, 0x9a3412],
    [54, -20, 8.4, 4.6, 8.0, 0xf5f5f4, 0x57534e],
    [55, 8, 8.0, 4.4, 7.8, 0xe2e8f0, 0x475569],
    [54, 34, 8.6, 4.8, 8.4, 0xfef3c7, 0x0f766e],
  ];
  for (const [hx, hz, hw, hh, hd, wc, rc] of eastHouses) {
    const h = createNeighborhoodHouse(hw, hh, hd, wc, rc, registry);
    h.position.set(hx, 0, hz);
    scene.add(h);
  }

  // Far west neighborhood cluster for organic continuity
  const westHouses: [number, number, number, number, number, number, number][] = [
    [-49, 10, 7.6, 4.2, 7.8, 0xf1f5f9, 0x64748b],
    [-48, 26, 7.2, 4.0, 8.4, 0xfef3c7, 0x9a3412],
    [-51, -8, 8.0, 4.6, 8.0, 0xe0f2fe, 0x475569],
    [-49, -24, 7.0, 4.0, 7.5, 0xfdf2f8, 0x7c2d12],
  ];
  for (const [hx, hz, hw, hh, hd, wc, rc] of westHouses) {
    const h = createNeighborhoodHouse(hw, hh, hd, wc, rc, registry);
    h.position.set(hx, 0, hz);
    scene.add(h);
  }

  // Subtle contact shadow pad directly under campus core for gentle grounded feel
  const shadowDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(118, 150),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    })
  );
  shadowDecal.rotation.x = -Math.PI / 2;
  shadowDecal.position.set(0, 0.015, 0);
  scene.add(shadowDecal);

  // Drifting low-poly clouds
  const clouds: { group: THREE.Group; speed: number }[] = [];
  const cloudSpots: [number, number, number, number, number][] = [
    [-52, 44, -46, 1.45, 1.6],
    [22, 48, -58, 1.75, 1.2],
    [58, 42, -8, 1.35, 1.9],
    [-38, 46, 36, 1.6, 1.4],
    [32, 45, 52, 1.25, 1.7],
  ];
  for (const [cx, cy, cz, sc, sp] of cloudSpots) {
    const cl = createLowPolyCloud(sc);
    cl.position.set(cx, cy, cz);
    scene.add(cl);
    clouds.push({ group: cl, speed: sp });
  }

  // ==================== DAY / NIGHT LIGHTING UPDATER ====================
  let currentHour = initialHour;
  let currentNightFactor = getNightFactor(initialHour);

  const applyTimeOfDay = (hour: number) => {
    currentHour = ((hour % 24) + 24) % 24;
    // Find surrounding SKY_STOPS
    let s0 = SKY_STOPS[0];
    let s1 = SKY_STOPS[SKY_STOPS.length - 1];
    for (let i = 0; i < SKY_STOPS.length - 1; i++) {
      if (currentHour >= SKY_STOPS[i].h && currentHour <= SKY_STOPS[i + 1].h) {
        s0 = SKY_STOPS[i];
        s1 = SKY_STOPS[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, s1.h - s0.h);
    const t = THREE.MathUtils.clamp((currentHour - s0.h) / span, 0, 1);

    // Sky & fog
    _tmpColorA.setHex(s0.sky).lerp(_tmpColorB.setHex(s1.sky), t);
    scene.background = _tmpColorA.clone();
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.setHex(s0.fog).lerp(_tmpColorC.setHex(s1.fog), t);
    }

    // Hemisphere fill
    hemiLight.color.setHex(s0.hemiSky).lerp(_tmpColorB.setHex(s1.hemiSky), t);
    hemiLight.groundColor.setHex(s0.hemiGnd).lerp(_tmpColorB.setHex(s1.hemiGnd), t);
    hemiLight.intensity = THREE.MathUtils.lerp(s0.hemiInt, s1.hemiInt, t);

    // Sun/Moon directional light
    sunLight.color.setHex(s0.sun).lerp(_tmpColorB.setHex(s1.sun), t);
    sunLight.intensity = THREE.MathUtils.lerp(s0.sunInt, s1.sunInt, t);

    // Tone mapping exposure
    renderer.toneMappingExposure = THREE.MathUtils.lerp(s0.exp, s1.exp, t);

    // Solar arc position
    const sunAngle = ((currentHour - 6) / 12) * Math.PI; // 0 at 6am, PI/2 at noon, PI at 6pm
    const sx = Math.cos(sunAngle) * 105;
    const sy = Math.sin(sunAngle) * 95;
    const sz = 42;
    if (sy > -8) {
      sunLight.position.set(sx, Math.max(18, sy), sz);
      sunDisc.visible = sy > -2;
      sunDisc.position.set(sx * 1.35, sy * 1.3 + 4, -75);
      moonDisc.visible = false;
    } else {
      // Gentle moonlight arc
      const moonAngle = ((currentHour + 6) % 24) / 12 * Math.PI;
      const mx = Math.cos(moonAngle) * 85;
      const my = Math.max(24, Math.abs(Math.sin(moonAngle)) * 88);
      sunLight.position.set(mx, my, -38);
      sunDisc.visible = false;
      moonDisc.visible = true;
      moonDisc.position.set(mx * 1.25, my * 1.2 + 8, -95);
    }

    // Night intensity ramp
    const nf = getNightFactor(currentHour);
    currentNightFactor = nf;

    starMat.opacity = nf * 0.9;
    scene.environmentIntensity = THREE.MathUtils.lerp(0.55, 0.16, nf);
    rimLight.intensity = THREE.MathUtils.lerp(0.42, 0.22, nf);

    // Soften clouds at night & warm-tint at sunset
    clouds.forEach(({ group }) => {
      group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          child.material.opacity = THREE.MathUtils.lerp(0.92, 0.18, nf);
        }
      });
    });

    // Building windows warm glow
    for (const mat of registry.windowMaterials) {
      mat.emissiveIntensity = nf * 1.65;
    }
    // Streetlamp bulbs & gazebos & gate sign lights
    for (const mat of registry.lampBulbMaterials) {
      mat.emissiveIntensity = THREE.MathUtils.lerp(0.05, 2.5, nf);
    }
    for (const mesh of registry.lampGlowMeshes) {
      if (mesh.material instanceof THREE.MeshBasicMaterial) {
        mesh.material.opacity = nf * (mesh.geometry instanceof THREE.PlaneGeometry ? 0.55 : 0.42);
      }
    }
    for (const pt of registry.lampPointLights) {
      pt.intensity = nf * 22;
    }
    // Multipurpose dome interior floodlights
    for (const mat of registry.domeLightMeshes) {
      mat.emissiveIntensity = nf * 2.4;
    }
    for (const pt of registry.domePointLights) {
      pt.intensity = nf * 32;
    }
    // Football field floodlight masts
    for (const mat of registry.fieldFloodMaterials) {
      mat.emissiveIntensity = nf * 2.0;
    }
    for (const pt of registry.fieldPointLights) {
      pt.intensity = nf * 16;
    }
    // Car headlights, taillights & headlight cone beams
    for (const mat of registry.carHeadlightMaterials) {
      mat.emissiveIntensity = nf * 2.8;
    }
    for (const mat of registry.carTaillightMaterials) {
      mat.emissiveIntensity = nf * 2.2;
    }
    for (const beam of registry.carLightBeams) {
      if (beam.material instanceof THREE.MeshBasicMaterial) {
        beam.material.opacity = nf * 0.24;
      }
    }
    // Thai building signs softly backlit at night
    for (const mat of registry.signEmissiveMaterials) {
      mat.emissiveIntensity = nf * 0.52;
    }
  };

  applyTimeOfDay(initialHour);

  // ==================== CAMERA FLY-TO & SELECTION ====================
  let flying = false;
  const targetCamPos = new THREE.Vector3(...OVERVIEW_CAMERA.position);
  const targetLookAt = new THREE.Vector3(...OVERVIEW_CAMERA.target);
  let selectedId: string | null = null;
  let labelsCallback: ((labels: ProjectedLabel[]) => void) | null = null;

  const locationMap = new Map<string, CampusLocation>();
  CAMPUS_LOCATIONS.forEach((loc) => locationMap.set(loc.id, loc));

  controls.addEventListener('start', () => {
    // Cancel scripted flight immediately so user controls never fight the camera
    flying = false;
  });

  const flyToLocation = (id: string) => {
    const loc = locationMap.get(id);
    if (!loc) return;
    targetCamPos.set(...loc.cameraPos);
    targetLookAt.set(...loc.cameraTarget);
    flying = true;
    selectedId = id;
  };

  const resetView = () => {
    targetCamPos.set(...OVERVIEW_CAMERA.position);
    targetLookAt.set(...OVERVIEW_CAMERA.target);
    flying = true;
    selectedId = null;
  };

  // Raycasting click on 3D buildings (layer 1 proxies only)
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const pointerDownPos = new THREE.Vector2();
  const pointerNdc = new THREE.Vector2();

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos.set(e.clientX, e.clientY);
  };
  const onPointerUp = (e: PointerEvent) => {
    // Only treat as click if drag distance < 6px
    if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(clickableProxies, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.locationId as string | undefined;
      if (id) {
        onSelectBuilding(id);
        flyToLocation(id);
      }
    }
  };
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  // Resize handling
  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  // Pre-compile shaders once on GPU devices
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // ==================== ANIMATION LOOP ====================
  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let elapsed = 0;
  const labelOutput: ProjectedLabel[] = CAMPUS_LOCATIONS.map((loc) => ({
    id: loc.id,
    x: 0,
    y: 0,
    visible: true,
  }));

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  const updateLabelsProjection = () => {
    if (!labelsCallback) return;
    const w = renderer.domElement.clientWidth;
    const h = renderer.domElement.clientHeight;
    for (let i = 0; i < CAMPUS_LOCATIONS.length; i++) {
      const loc = CAMPUS_LOCATIONS[i];
      _projVec.set(loc.labelPosition[0], loc.labelPosition[1], loc.labelPosition[2]);
      _projVec.project(camera);
      const inFront = _projVec.z >= -1 && _projVec.z <= 1;
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;
      const onScreen = inFront && sx > -40 && sx < w + 40 && sy > -40 && sy < h + 40;
      labelOutput[i].x = sx;
      labelOutput[i].y = sy;
      labelOutput[i].visible = onScreen;
    }
    labelsCallback(labelOutput);
  };

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const delta = Math.min(0.08, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += delta;

    // Smooth camera fly-to using exponential damping
    if (flying) {
      const damp = 4.6;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, damp, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, damp, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, damp, delta);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLookAt.x, damp, delta);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookAt.y, damp, delta);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLookAt.z, damp, delta);
      if (
        camera.position.distanceTo(targetCamPos) < 0.25 &&
        controls.target.distanceTo(targetLookAt) < 0.15
      ) {
        flying = false;
      }
    }

    // Gentle Thai flag wave
    const flagAttr = flagGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < flagAttr.count; i++) {
      const bx = flagBasePositions[i * 3];
      const by = flagBasePositions[i * 3 + 1];
      const amp = (bx / 3.3) * 0.28;
      const wave = Math.sin(elapsed * 4.2 - bx * 1.9 + by * 0.4) * amp;
      flagAttr.setZ(i, wave);
    }
    flagAttr.needsUpdate = true;
    flagGeo.computeVertexNormals();

    // Moving low-poly cars along ซอยสุขาภิบาล 10
    for (const c of movingCars) {
      c.z += c.direction * c.speed * delta;
      if (c.z > 82) c.z = -82;
      if (c.z < -82) c.z = 82;
      c.mesh.position.z = c.z;
    }

    // Lazy cloud drift
    for (const cl of clouds) {
      cl.group.position.x += cl.speed * delta;
      if (cl.group.position.x > 95) cl.group.position.x = -95;
    }

    // Gentle subtle pulse on selected night sign or beacon? No, keep lighting serene & steady!
    void selectedId;
    void currentNightFactor;

    controls.update();
    renderer.render(scene, camera);
    updateLabelsProjection();

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  tick();

  return {
    flyToLocation,
    resetView,
    setTimeOfDay: applyTimeOfDay,
    setLabelsCallback: (cb) => {
      labelsCallback = cb;
      updateLabelsProjection();
    },
    setSelectedId: (id) => {
      selectedId = id;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
