import * as THREE from 'three';
import { DOUALA_STOPS, StopLocation } from '../types/game';
import {
  animateHumanWalk,
  ChicOutfitStyle,
  createRealisticHuman,
  RealisticHuman,
  resetHumanPose,
} from './humans';
import { buildDetailedTrafficMoto } from './motorcycle';
import {
  createAsphaltNormalTexture,
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createBusAgencyTexture,
  createSideRoadDirtTexture,
  createSpeedBumpTexture,
  createUrbanGrassGroundTexture,
} from './textures';

export interface RoadSample {
  u: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
}

export interface SpeedBumpZone {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  halfWidth: number;
  halfLength: number;
  height: number;
}

export interface PuddleZone {
  pos: THREE.Vector3;
  radius: number;
  mesh: THREE.Mesh;
}

export interface TrafficLightNode {
  u: number;
  pos: THREE.Vector3;
  phaseOffset: number;
  redMesh: THREE.Mesh;
  amberMesh: THREE.Mesh;
  greenMesh: THREE.Mesh;
  state: 'green' | 'amber' | 'red';
}

export interface TrafficVehicle {
  kind: 'taxi' | 'bus' | 'moto' | 'pickup' | 'truck' | 'cargo';
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  u: number;
  laneOffset: number;
  targetLaneOffset: number;
  direction: 1 | -1;
  baseSpeedMs: number;
  currentSpeedMs: number;
  halfWidth: number;
  halfLength: number;
  pos: THREE.Vector3;
  yaw: number;
  bounceVel: number;
  bounceY: number;
  splashTimer: number;
  hornCooldown: number;
}

export interface CrossingPedestrian {
  human: RealisticHuman;
  mode: 'sidewalk' | 'crosswalk';
  u: number;
  lat: number;
  dir: 1 | -1;
  speed: number;
  walkPhase: number;
  lightIdx: number;
  waitingAtCurb: boolean;
}

export interface StopVisual {
  stop: StopLocation;
  pos: THREE.Vector3;
  waitPos: THREE.Vector3;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  waitingHuman: RealisticHuman;
}

export interface BrokenMotoEntity {
  group: THREE.Group;
  driver: RealisticHuman;
  pos: THREE.Vector3;
  yaw: number;
  driverName: string;
  active: boolean;
  blinkerMats: THREE.MeshStandardMaterial[];
}

export interface GroundInfo {
  y: number;
  surface: 'asphalt' | 'mud' | 'puddle' | 'bump' | 'hill';
  onMainRoad: boolean;
  u: number;
  sampleIdx: number;
  latOffset: number;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  closestPos: THREE.Vector3;
}

export interface DoualaWorld {
  group: THREE.Group;
  roadLength: number;
  roadWidth: number;
  samples: RoadSample[];
  puddles: PuddleZone[];
  traffic: TrafficVehicle[];
  stops: StopVisual[];
  fuelStationPos: THREE.Vector3;
  fuelPumpHomePos: THREE.Vector3;
  fuelAttendant: RealisticHuman;
  foodStallPos: THREE.Vector3;
  carWashPos: THREE.Vector3;
  momoKioskPos: THREE.Vector3;
  marketStandPos: THREE.Vector3;
  roadOutline: Array<{ x: number; z: number }>;
  garageBayPos: THREE.Vector3;
  policeCheckpointPos: THREE.Vector3;
  introSpotPos: THREE.Vector3;
  introFriends: RealisticHuman[];
  brokenMoto: BrokenMotoEntity;
  roadMat: THREE.MeshStandardMaterial;
  airplaneGroup: THREE.Group;
  getGroundInfoAt: (x: number, z: number, hintIdx?: number) => GroundInfo;
  updateWorld: (
    dt: number,
    elapsed: number,
    isNight: boolean,
    isRaining: boolean,
    playerPos: THREE.Vector3,
    onVehicleSplash: (pos: THREE.Vector3) => void,
    onVehicleHorn: (isBus: boolean, dist: number) => void,
  ) => void;
  spawnBrokenMoto: (avoidU: number) => void;
  getDistrictAtPos: (x: number, z: number, u: number) => string;
  dispose: () => void;
}

/**
 * Sculpted aerodynamic 3D sedan taxi using ExtrudeGeometry (NO boxy rectangles!)
 */
function buildSculptedYellowTaxi(
  taxiYellowMat: THREE.Material,
  darkGlassMat: THREE.Material,
  tireMat: THREE.Material,
  chromeMat: THREE.Material,
  bumperMat: THREE.Material,
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  geoList: THREE.BufferGeometry[];
} {
  const geoList: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  // Side silhouette profile (X = along car length -2.2 front .. +2.2 rear, Y = height)
  const shape = new THREE.Shape();
  shape.moveTo(-2.15, 0.28);
  shape.lineTo(-2.18, 0.62); // Front bumper
  shape.lineTo(-1.95, 0.78); // Hood front
  shape.lineTo(-1.05, 0.88); // Base of windshield
  shape.lineTo(-0.48, 1.38); // Windshield top
  shape.lineTo(0.88, 1.38); // Roofline
  shape.lineTo(1.52, 0.94); // Rear window slope
  shape.lineTo(2.12, 0.90); // Trunk lip
  shape.lineTo(2.16, 0.34); // Rear bumper
  shape.closePath();

  const extrudeSettings = {
    depth: 1.66,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  };
  const bodyGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  // Rotate so X-axis profile becomes Z-axis car length (-Z = front) & center on X
  bodyGeo.translate(0, 0, -0.83);
  bodyGeo.rotateY(-Math.PI / 2);
  geoList.push(bodyGeo);

  const hull = new THREE.Mesh(bodyGeo, taxiYellowMat);
  hull.castShadow = true;
  bodyGroup.add(hull);

  // Recessed tinted cabin side & front/rear glass
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-0.98, 0.90);
  glassShape.lineTo(-0.46, 1.32);
  glassShape.lineTo(0.84, 1.32);
  glassShape.lineTo(1.42, 0.92);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: 1.70,
    bevelEnabled: false,
  });
  glassGeo.translate(0, 0, -0.85);
  glassGeo.rotateY(-Math.PI / 2);
  geoList.push(glassGeo);
  bodyGroup.add(new THREE.Mesh(glassGeo, darkGlassMat));

  // Front grille, front/rear dark bumpers, side mirrors & taxi roof light
  const grilleGeo = new THREE.BoxGeometry(1.12, 0.22, 0.08);
  const bumperGeo = new THREE.BoxGeometry(1.82, 0.18, 0.16);
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.10, 0.12);
  geoList.push(grilleGeo, bumperGeo, mirrorGeo);

  const grille = new THREE.Mesh(grilleGeo, chromeMat);
  grille.position.set(0, 0.56, -2.20);
  bodyGroup.add(grille);

  const frontBumper = new THREE.Mesh(bumperGeo, bumperMat);
  frontBumper.position.set(0, 0.34, -2.18);
  bodyGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(bumperGeo, bumperMat);
  rearBumper.position.set(0, 0.36, 2.15);
  bodyGroup.add(rearBumper);

  [-0.95, 0.95].forEach((mx) => {
    const mir = new THREE.Mesh(mirrorGeo, taxiYellowMat);
    mir.position.set(mx, 0.92, -0.75);
    bodyGroup.add(mir);
  });

  const roofSignGeo = new THREE.BoxGeometry(0.52, 0.15, 0.22);
  geoList.push(roofSignGeo);
  const sign = new THREE.Mesh(
    roofSignGeo,
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.45 }),
  );
  sign.position.set(0, 1.50, -0.05);
  bodyGroup.add(sign);

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.5,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
  });
  const lightGeo = new THREE.BoxGeometry(0.32, 0.14, 0.06);
  geoList.push(lightGeo);

  [-0.66, 0.66].forEach((lx) => {
    const hl = new THREE.Mesh(lightGeo, headlightMat);
    hl.position.set(lx, 0.62, -2.18);
    bodyGroup.add(hl);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(lx, 0.68, 2.16);
    bodyGroup.add(tl);
  });

  // 4 realistic sculpted wheels with alloy rims
  const tireGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.23, 14);
  rimGeo.rotateZ(Math.PI / 2);
  geoList.push(tireGeo, rimGeo);

  [
    [-0.86, -1.32],
    [0.86, -1.32],
    [-0.86, 1.32],
    [0.86, 1.32],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Group();
    w.position.set(wx, 0.32, wz);
    w.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, chromeMat));
    group.add(w);
    wheels.push(w);
  });

  return { group, bodyGroup, wheels, headlightMat, geoList };
}

/**
 * Sculpted aerodynamic Intercity Bus (Touristique, Finexs, Buca, General)
 */
function buildSculptedAgencyBus(
  liveryTex: THREE.Texture,
  isVip: boolean,
  tireMat: THREE.Material,
  darkGlassMat: THREE.Material,
  chromeMat: THREE.Material,
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  geoList: THREE.BufferGeometry[];
} {
  const geoList: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  const sideMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    roughness: isVip ? 0.22 : 0.58,
    metalness: isVip ? 0.28 : 0.08,
    clearcoat: isVip ? 0.85 : 0.15,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 });

  // Curved coach nose + beveled roofline using ExtrudeGeometry
  const busShape = new THREE.Shape();
  busShape.moveTo(-4.3, 0.45);
  busShape.lineTo(-4.42, 1.15);
  busShape.lineTo(-4.15, 2.75); // Sloped aerodynamic windshield!
  busShape.lineTo(-3.8, 3.05);
  busShape.lineTo(4.2, 3.05);
  busShape.lineTo(4.35, 2.85);
  busShape.lineTo(4.35, 0.48);
  busShape.closePath();

  const busGeo = new THREE.ExtrudeGeometry(busShape, {
    depth: 2.28,
    bevelEnabled: true,
    bevelThickness: 0.10,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  busGeo.translate(0, 0, -1.14);
  busGeo.rotateY(-Math.PI / 2);
  geoList.push(busGeo);

  const hull = new THREE.Mesh(busGeo, sideMat);
  hull.castShadow = true;
  bodyGroup.add(hull);

  // Panoramic angled front windshield + roof AC pods
  const frontGlassGeo = new THREE.BoxGeometry(2.14, 1.32, 0.12);
  const acPodGeo = new THREE.BoxGeometry(1.5, 0.28, 2.2);
  geoList.push(frontGlassGeo, acPodGeo);

  const frontGlass = new THREE.Mesh(frontGlassGeo, darkGlassMat);
  frontGlass.position.set(0, 2.02, -4.32);
  frontGlass.rotation.x = -0.16;
  bodyGroup.add(frontGlass);

  const ac1 = new THREE.Mesh(acPodGeo, roofMat);
  ac1.position.set(0, 3.22, -0.8);
  const ac2 = new THREE.Mesh(acPodGeo, roofMat);
  ac2.position.set(0, 3.22, 1.8);
  bodyGroup.add(ac1, ac2);

  // Long bus side mirrors
  const mirArmGeo = new THREE.BoxGeometry(0.32, 0.06, 0.08);
  const mirHeadGeo = new THREE.BoxGeometry(0.12, 0.34, 0.14);
  geoList.push(mirArmGeo, mirHeadGeo);
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(mirArmGeo, chromeMat);
    arm.position.set(side * 1.24, 2.1, -4.25);
    const head = new THREE.Mesh(mirHeadGeo, darkGlassMat);
    head.position.set(side * 1.38, 1.98, -4.32);
    bodyGroup.add(arm, head);
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.6,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.75,
  });
  const lGeo = new THREE.BoxGeometry(0.38, 0.20, 0.08);
  geoList.push(lGeo);

  [-0.86, 0.86].forEach((x) => {
    const hl = new THREE.Mesh(lGeo, headlightMat);
    hl.position.set(x, 0.85, -4.44);
    bodyGroup.add(hl);
    const tl = new THREE.Mesh(lGeo, tailMat);
    tl.position.set(x, 0.96, 4.44);
    bodyGroup.add(tl);
  });

  const wGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 16);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.29, 12);
  rGeo.rotateZ(Math.PI / 2);
  geoList.push(wGeo, rGeo);

  [
    [-1.08, -2.55],
    [1.08, -2.55],
    [-1.08, 2.45],
    [1.08, 2.45],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Group();
    w.position.set(wx, 0.46, wz);
    w.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rGeo, chromeMat));
    group.add(w);
    wheels.push(w);
  });

  return { group, bodyGroup, wheels, headlightMat, geoList };
}

/**
 * Sculpted Double-Cab 4x4 Pick-up (Hilux style common in Douala)
 */
function buildSculptedPickup4x4(
  paintHex: number,
  darkGlassMat: THREE.Material,
  tireMat: THREE.Material,
  chromeMat: THREE.Material,
  bumperMat: THREE.Material,
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  geoList: THREE.BufferGeometry[];
} {
  const geoList: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.3,
    metalness: 0.25,
    clearcoat: 0.7,
  });

  const shape = new THREE.Shape();
  shape.moveTo(-2.4, 0.38);
  shape.lineTo(-2.42, 0.92); // Front grille/hood
  shape.lineTo(-1.35, 1.05); // Base windshield
  shape.lineTo(-0.85, 1.68); // Cab roof front
  shape.lineTo(0.45, 1.68); // Cab roof back
  shape.lineTo(0.55, 1.08); // Rear cargo bed top
  shape.lineTo(2.38, 1.08); // Tailgate
  shape.lineTo(2.4, 0.42);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.89);
  bodyGeo.rotateY(-Math.PI / 2);
  geoList.push(bodyGeo);
  const hull = new THREE.Mesh(bodyGeo, paintMat);
  hull.castShadow = true;
  bodyGroup.add(hull);

  const glassGeo = new THREE.BoxGeometry(1.66, 0.56, 1.48);
  const bumperGeo = new THREE.BoxGeometry(1.92, 0.2, 0.18);
  const rollBarGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8);
  geoList.push(glassGeo, bumperGeo, rollBarGeo);

  const cabinGlass = new THREE.Mesh(glassGeo, darkGlassMat);
  cabinGlass.position.set(0, 1.35, -0.25);
  bodyGroup.add(cabinGlass);

  const fb = new THREE.Mesh(bumperGeo, bumperMat);
  fb.position.set(0, 0.44, -2.44);
  const rb = new THREE.Mesh(bumperGeo, bumperMat);
  rb.position.set(0, 0.46, 2.42);
  bodyGroup.add(fb, rb);

  [-0.78, 0.78].forEach((rx) => {
    const bar = new THREE.Mesh(rollBarGeo, chromeMat);
    bar.rotation.x = 0.35;
    bar.position.set(rx, 1.38, 0.85);
    bodyGroup.add(bar);
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.5,
  });
  const lGeo = new THREE.BoxGeometry(0.32, 0.16, 0.06);
  geoList.push(lGeo);
  [-0.7, 0.7].forEach((lx) => {
    const hl = new THREE.Mesh(lGeo, headlightMat);
    hl.position.set(lx, 0.78, -2.43);
    bodyGroup.add(hl);
  });

  const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 12);
  rimGeo.rotateZ(Math.PI / 2);
  geoList.push(tireGeo, rimGeo);

  [
    [-0.92, -1.48],
    [0.92, -1.48],
    [-0.92, 1.48],
    [0.92, 1.48],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Group();
    w.position.set(wx, 0.38, wz);
    w.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, chromeMat));
    group.add(w);
    wheels.push(w);
  });

  return { group, bodyGroup, wheels, headlightMat, geoList };
}

/**
 * Sculpted Delivery Truck / Camion Urbain
 */
function buildSculptedDeliveryTruck(
  cabHex: number,
  darkGlassMat: THREE.Material,
  tireMat: THREE.Material,
  chromeMat: THREE.Material,
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  geoList: THREE.BufferGeometry[];
} {
  const geoList: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  const cabMat = new THREE.MeshStandardMaterial({ color: cabHex, roughness: 0.45 });
  const cargoMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });

  const cabShape = new THREE.Shape();
  cabShape.moveTo(-3.1, 0.45);
  cabShape.lineTo(-3.15, 1.45);
  cabShape.lineTo(-2.75, 2.38);
  cabShape.lineTo(-1.35, 2.38);
  cabShape.lineTo(-1.35, 0.48);
  cabShape.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 2.04,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  cabGeo.translate(0, 0, -1.02);
  cabGeo.rotateY(-Math.PI / 2);
  geoList.push(cabGeo);
  const cabMesh = new THREE.Mesh(cabGeo, cabMat);
  cabMesh.castShadow = true;
  bodyGroup.add(cabMesh);

  const cargoGeo = new THREE.BoxGeometry(2.18, 2.1, 4.35);
  const wsGeo = new THREE.BoxGeometry(1.92, 0.78, 0.1);
  geoList.push(cargoGeo, wsGeo);

  const cargo = new THREE.Mesh(cargoGeo, cargoMat);
  cargo.position.set(0, 1.75, 0.95);
  cargo.castShadow = true;
  bodyGroup.add(cargo);

  const ws = new THREE.Mesh(wsGeo, darkGlassMat);
  ws.position.set(0, 1.88, -2.96);
  ws.rotation.x = -0.28;
  bodyGroup.add(ws);

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.55,
  });
  const lGeo = new THREE.BoxGeometry(0.32, 0.18, 0.06);
  geoList.push(lGeo);
  [-0.78, 0.78].forEach((lx) => {
    const hl = new THREE.Mesh(lGeo, headlightMat);
    hl.position.set(lx, 0.76, -3.16);
    bodyGroup.add(hl);
  });

  const wGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.28, 16);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.29, 12);
  rGeo.rotateZ(Math.PI / 2);
  geoList.push(wGeo, rGeo);

  [
    [-1.02, -2.2],
    [1.02, -2.2],
    [-1.02, 1.9],
    [1.02, 1.9],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Group();
    w.position.set(wx, 0.44, wz);
    w.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rGeo, chromeMat));
    group.add(w);
    wheels.push(w);
  });

  return { group, bodyGroup, wheels, headlightMat, geoList };
}

/**
 * Moto-Cargo Tricycle (3-wheel utility moto popular in Douala markets!)
 */
function buildMotoCargoTricycle(
  colorHex: number,
  tireMat: THREE.Material,
  chromeMat: THREE.Material,
  maxAnisotropy: number,
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  geoList: THREE.BufferGeometry[];
  rider: RealisticHuman;
} {
  const geoList: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45 });
  const bedFloorGeo = new THREE.BoxGeometry(1.18, 0.12, 1.35);
  const sideWallGeo = new THREE.BoxGeometry(0.08, 0.45, 1.35);
  const backWallGeo = new THREE.BoxGeometry(1.18, 0.45, 0.08);
  const frontStemGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8);
  const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.65, 8);
  geoList.push(bedFloorGeo, sideWallGeo, backWallGeo, frontStemGeo, barGeo);

  const bed = new THREE.Mesh(bedFloorGeo, bodyMat);
  bed.position.set(0, 0.42, 0.58);
  bodyGroup.add(bed);

  [-0.55, 0.55].forEach((sx) => {
    const sw = new THREE.Mesh(sideWallGeo, bodyMat);
    sw.position.set(sx, 0.66, 0.58);
    bodyGroup.add(sw);
  });
  const bw = new THREE.Mesh(backWallGeo, bodyMat);
  bw.position.set(0, 0.66, 1.22);
  bodyGroup.add(bw);

  const stem = new THREE.Mesh(frontStemGeo, chromeMat);
  stem.position.set(0, 0.72, -0.82);
  stem.rotation.x = 0.25;
  bodyGroup.add(stem);

  const bar = new THREE.Mesh(barGeo, chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.05, -0.72);
  bodyGroup.add(bar);

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.65,
  });
  const hlGeo = new THREE.SphereGeometry(0.09, 10, 10);
  geoList.push(hlGeo);
  const hl = new THREE.Mesh(hlGeo, headlightMat);
  hl.position.set(0, 0.84, -0.92);
  bodyGroup.add(hl);

  const wGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 14);
  wGeo.rotateZ(Math.PI / 2);
  geoList.push(wGeo);

  [
    [0, -0.92],
    [-0.56, 0.62],
    [0.56, 0.62],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Group();
    w.position.set(wx, 0.28, wz);
    w.add(new THREE.Mesh(wGeo, tireMat));
    group.add(w);
    wheels.push(w);
  });

  const rider = createRealisticHuman({
    chauffeurLabel: true,
    helmet: false,
    maxAnisotropy,
  });
  rider.group.position.set(0, 0.08, -0.35);
  rider.leftArmPivot.rotation.x = 1.05;
  rider.rightArmPivot.rotation.x = 1.05;
  rider.leftLegPivot.rotation.x = 1.1;
  rider.rightLegPivot.rotation.x = 1.1;
  bodyGroup.add(rider.group);

  return { group, bodyGroup, wheels, headlightMat, geoList, rider };
}

export function createDoualaWorld(maxAnisotropy: number): DoualaWorld {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const roadWidth = 15.6;

  // Smooth Douala 4-lane Avenue (NO roundabout, smooth flowing curves)
  const waypoints = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -240),
    new THREE.Vector3(105, 0, -455),
    new THREE.Vector3(310, 0, -520),
    new THREE.Vector3(485, 0, -410),
    new THREE.Vector3(545, 0, -180),
    new THREE.Vector3(515, 0, 95),
    new THREE.Vector3(415, 0, 325),
    new THREE.Vector3(240, 2.4, 430),
    new THREE.Vector3(82, 7.4, 365),
    new THREE.Vector3(-12, 2.6, 220),
    new THREE.Vector3(0, 0, 110),
  ];

  const curve = new THREE.CatmullRomCurve3(waypoints, true, 'catmullrom', 0.45);
  const roadLength = curve.getLength();

  const sampleCount = 720; // Finer sampling for ultra-smooth road elevation
  const samples: RoadSample[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < sampleCount; i++) {
    const u = i / sampleCount;
    const pos = curve.getPointAt(u);
    pos.y = Math.max(0, pos.y);
    samples.push({ u, pos, tangent: new THREE.Vector3(), right: new THREE.Vector3() });
  }
  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 1 + sampleCount) % sampleCount].pos;
    const next = samples[(i + 1) % sampleCount].pos;
    samples[i].tangent.subVectors(next, prev).normalize();
    samples[i].right.crossVectors(samples[i].tangent, up).normalize();
  }

  // Base Urban Terrain with carved Wouri Riverbed channel so water renders cleanly under Pont du Wouri
  const groundTex = track(createUrbanGrassGroundTexture(maxAnisotropy));
  const groundGeo = track(new THREE.PlaneGeometry(2400, 2400, 96, 96));
  groundGeo.rotateX(-Math.PI / 2);
  const gPosAttr = groundGeo.attributes.position;
  for (let i = 0; i < gPosAttr.count; i++) {
    const wx = gPosAttr.getX(i) + 240;
    const wz = gPosAttr.getZ(i) - 40;
    // Wouri river channel crosses beneath the central bridge span (x in 18..208, z in 250..560)
    if (wx > -10 && wx < 238 && wz > 235 && wz < 580) {
      const dxBank = Math.max(0, Math.min(wx - 12, 214 - wx));
      const dzBank = Math.max(0, Math.min(wz - 255, 560 - wz));
      const edgeDist = Math.min(dxBank, dzBank);
      const t = THREE.MathUtils.clamp(edgeDist / 28, 0, 1);
      gPosAttr.setY(i, -2.5 * Math.sin(t * Math.PI * 0.5));
    }
  }
  groundGeo.computeVertexNormals();
  const groundMat = track(new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92 }));
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set(240, -0.1, -40);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Wouri River (clean visible water surface inside the carved river channel)
  const riverGeo = track(new THREE.PlaneGeometry(245, 340));
  riverGeo.rotateX(-Math.PI / 2);
  const riverMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e4d54,
      roughness: 0.10,
      metalness: 0.35,
      clearcoat: 0.9,
    }),
  );
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.position.set(112, -0.25, 405);
  group.add(riverMesh);

  // Branching Quartiers Difficiles & Climbable Hills
  const hillCenter = new THREE.Vector3(-125, 0, -290);
  const hillRadius = 68;
  const hillPeak = 8.4;

  const sideDirtTex = track(createSideRoadDirtTexture(maxAnisotropy));
  const sideRoadMat = track(new THREE.MeshStandardMaterial({ map: sideDirtTex, roughness: 0.95 }));

  const hillGeo = track(new THREE.PlaneGeometry(160, 160, 32, 32));
  hillGeo.rotateX(-Math.PI / 2);
  const hPos = hillGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const vx = hPos.getX(i);
    const vz = hPos.getZ(i);
    const d = Math.hypot(vx, vz);
    const h = d < hillRadius ? hillPeak * Math.pow(Math.cos((d / hillRadius) * (Math.PI / 2)), 1.6) : 0;
    hPos.setY(i, h - 0.1);
  }
  hillGeo.computeVertexNormals();
  const hillMesh = new THREE.Mesh(hillGeo, sideRoadMat);
  hillMesh.position.copy(hillCenter);
  hillMesh.receiveShadow = true;
  group.add(hillMesh);

  const branch1Geo = track(new THREE.PlaneGeometry(185, 9.5, 24, 1));
  branch1Geo.rotateX(-Math.PI / 2);
  const b1Pos = branch1Geo.attributes.position;
  for (let i = 0; i < b1Pos.count; i++) {
    const wx = -92 + b1Pos.getX(i);
    const wz = -290 + b1Pos.getZ(i);
    const d = Math.hypot(wx - hillCenter.x, wz - hillCenter.z);
    const h = d < hillRadius ? hillPeak * Math.pow(Math.cos((d / hillRadius) * (Math.PI / 2)), 1.6) : 0;
    b1Pos.setY(i, h + 0.04);
  }
  branch1Geo.computeVertexNormals();
  const branch1 = new THREE.Mesh(branch1Geo, sideRoadMat);
  branch1.position.set(-92, 0, -290);
  branch1.receiveShadow = true;
  group.add(branch1);

  const hill2Center = new THREE.Vector3(590, 0, 210);
  const hill2Radius = 52;
  const hill2Peak = 5.6;

  const branch2Geo = track(new THREE.PlaneGeometry(150, 9.5, 20, 1));
  branch2Geo.rotateX(-Math.PI / 2);
  const b2Pos = branch2Geo.attributes.position;
  for (let i = 0; i < b2Pos.count; i++) {
    const wx = 530 + b2Pos.getX(i);
    const wz = 210 + b2Pos.getZ(i);
    const d = Math.hypot(wx - hill2Center.x, wz - hill2Center.z);
    const h = d < hill2Radius ? hill2Peak * Math.pow(Math.cos((d / hill2Radius) * (Math.PI / 2)), 1.6) : 0;
    b2Pos.setY(i, h + 0.04);
  }
  branch2Geo.computeVertexNormals();
  const branch2 = new THREE.Mesh(branch2Geo, sideRoadMat);
  branch2.position.set(530, 0, 210);
  branch2.receiveShadow = true;
  group.add(branch2);

  // Main 4-Lane Asphalt Avenue with PBR Normal Map (Graphics Mod quality!)
  const roadPositions: number[] = [];
  const roadNormals: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  for (let i = 0; i <= sampleCount; i++) {
    const s = samples[i % sampleCount];
    const halfW = roadWidth * 0.5;
    const leftPt = s.pos.clone().addScaledVector(s.right, -halfW);
    const rightPt = s.pos.clone().addScaledVector(s.right, halfW);

    roadPositions.push(leftPt.x, leftPt.y + 0.03, leftPt.z);
    roadPositions.push(rightPt.x, rightPt.y + 0.03, rightPt.z);
    roadNormals.push(0, 1, 0, 0, 1, 0);

    const vCoord = i / sampleCount;
    roadUvs.push(0, vCoord, 1, vCoord);

    if (i < sampleCount) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      roadIndices.push(a, b, c, b, d, c);
    }
  }

  const roadGeo = track(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);

  const asphaltTex = track(createAsphaltTexture(maxAnisotropy));
  const asphaltNormal = track(createAsphaltNormalTexture(maxAnisotropy));
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: asphaltTex,
      normalMap: asphaltNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.78,
      metalness: 0.06,
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Continuous Swept Pont du Wouri Structure (Box-Girder Deck, Sidewalks, Jersey Parapets, Piers & Pylons!)
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0xa3b0bf, roughness: 0.84 }));
  const bridgeSidewalkMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 }));
  const bridgeSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.32 }));
  const bridgeCableMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.35 }));

  const bridgeStartIdx = Math.floor(sampleCount * 0.67);
  const bridgeEndIdx = Math.floor(sampleCount * 0.95);
  const bHalfW = roadWidth * 0.5;

  // Helper to build smooth continuous swept quad strips following exact curved & sloped bridge samples
  const buildSweptBridgeStrip = (
    profiles: Array<{ lat: number; dy: number }>,
    mat: THREE.Material,
  ) => {
    const posArr: number[] = [];
    const idxArr: number[] = [];
    const ringLen = profiles.length;
    const count = bridgeEndIdx - bridgeStartIdx + 1;
    for (let k = 0; k < count; k++) {
      const s = samples[(bridgeStartIdx + k) % sampleCount];
      for (let p = 0; p < ringLen; p++) {
        const pt = profiles[p];
        posArr.push(
          s.pos.x + s.right.x * pt.lat,
          s.pos.y + pt.dy,
          s.pos.z + s.right.z * pt.lat,
        );
      }
      if (k < count - 1) {
        const r0 = k * ringLen;
        const r1 = (k + 1) * ringLen;
        for (let p = 0; p < ringLen - 1; p++) {
          idxArr.push(r0 + p, r0 + p + 1, r1 + p, r0 + p + 1, r1 + p + 1, r1 + p);
        }
      }
    }
    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    geo.setIndex(idxArr);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
  };

  // Continuous Underside Concrete Box Girder (strictly below asphalt y + 0.03 -> outward/downward normals!)
  buildSweptBridgeStrip(
    [
      { lat: bHalfW + 1.55, dy: -0.01 },
      { lat: bHalfW + 1.05, dy: -0.92 },
      { lat: -bHalfW - 1.05, dy: -0.92 },
      { lat: -bHalfW - 1.55, dy: -0.01 },
    ],
    concreteMat,
  );

  // Smooth Concrete Sidewalks & Jersey Parapets on Left & Right Sides
  [-1, 1].forEach((side) => {
    const profile =
      side === 1
        ? [
            { lat: bHalfW, dy: 0.03 },
            { lat: bHalfW + 0.15, dy: 0.18 },
            { lat: bHalfW + 1.15, dy: 0.18 },
            { lat: bHalfW + 1.32, dy: 1.12 },
            { lat: bHalfW + 1.62, dy: 1.12 },
            { lat: bHalfW + 1.62, dy: -0.02 },
          ]
        : [
            { lat: -bHalfW - 1.62, dy: -0.02 },
            { lat: -bHalfW - 1.62, dy: 1.12 },
            { lat: -bHalfW - 1.32, dy: 1.12 },
            { lat: -bHalfW - 1.15, dy: 0.18 },
            { lat: -bHalfW - 0.15, dy: 0.18 },
            { lat: -bHalfW, dy: 0.03 },
          ];
    buildSweptBridgeStrip(profile, bridgeSidewalkMat);

    // Continuous Steel Guardrail Top Bar along Parapet
    const railProfile =
      side === 1
        ? [
            { lat: bHalfW + 1.40, dy: 1.24 },
            { lat: bHalfW + 1.54, dy: 1.24 },
            { lat: bHalfW + 1.54, dy: 1.34 },
            { lat: bHalfW + 1.40, dy: 1.34 },
          ]
        : [
            { lat: -bHalfW - 1.54, dy: 1.34 },
            { lat: -bHalfW - 1.40, dy: 1.34 },
            { lat: -bHalfW - 1.40, dy: 1.24 },
            { lat: -bHalfW - 1.54, dy: 1.24 },
          ];
    buildSweptBridgeStrip(railProfile, bridgeSteelMat);
  });

  // Solid River Piers extending deep into the Wouri riverbed + Pier Cap Beams
  const bridgeCapGeo = track(new THREE.BoxGeometry(roadWidth + 2.0, 0.72, 1.35));
  for (let i = bridgeStartIdx + 6; i <= bridgeEndIdx - 6; i += 12) {
    const s = samples[i % sampleCount];
    if (s.pos.y < 1.15) continue;
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

    const cap = new THREE.Mesh(bridgeCapGeo, concreteMat);
    cap.position.set(s.pos.x, s.pos.y - 1.18, s.pos.z);
    cap.rotation.y = yaw;
    group.add(cap);

    const colHeight = s.pos.y + 1.6;
    const colGeo = track(new THREE.CylinderGeometry(0.62, 0.76, colHeight, 12));
    [-5.4, 5.4].forEach((sideX) => {
      const pillar = new THREE.Mesh(colGeo, concreteMat);
      const pPt = s.pos.clone().addScaledVector(s.right, sideX);
      pillar.position.set(pPt.x, s.pos.y - 1.2 - colHeight * 0.5, pPt.z);
      group.add(pillar);
    });
  }

  // Iconic Twin Cable-Stayed Pylons at Center Span of Pont du Wouri
  let apexIdx = bridgeStartIdx;
  let maxBridgeY = -999;
  for (let i = bridgeStartIdx; i <= bridgeEndIdx; i++) {
    if (samples[i].pos.y > maxBridgeY) {
      maxBridgeY = samples[i].pos.y;
      apexIdx = i;
    }
  }
  const pylonIndices = [apexIdx - 12, apexIdx + 12];
  const pylonLegGeo = track(new THREE.BoxGeometry(1.1, 13.5, 1.4));
  const pylonBeamGeo = track(new THREE.BoxGeometry(roadWidth + 4.4, 1.0, 1.2));
  pylonIndices.forEach((pIdx) => {
    const s = samples[pIdx];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const pylonGroup = new THREE.Group();
    pylonGroup.position.copy(s.pos);
    pylonGroup.rotation.y = yaw;

    [-1, 1].forEach((side) => {
      const leg = new THREE.Mesh(pylonLegGeo, concreteMat);
      leg.position.set(side * (bHalfW + 1.5), 6.5, 0);
      leg.castShadow = true;
      pylonGroup.add(leg);

      // Diagonal Steel Stay Cables anchored onto exact curved parapet samples!
      [-1, 1].forEach((dirSample) => {
        [3, 6, 9].forEach((sampleOffset, cIdx) => {
          const sDeck = samples[(pIdx + dirSample * sampleOffset + sampleCount) % sampleCount];
          const topWorld = s.pos
            .clone()
            .addScaledVector(s.right, side * (bHalfW + 1.5))
            .add(new THREE.Vector3(0, 11.8 - cIdx * 1.35, 0));
          const deckWorld = sDeck.pos
            .clone()
            .addScaledVector(sDeck.right, side * (bHalfW + 1.46))
            .add(new THREE.Vector3(0, 1.08, 0));
          const cableLen = topWorld.distanceTo(deckWorld);
          const cable = new THREE.Mesh(
            track(new THREE.CylinderGeometry(0.05, 0.05, cableLen, 6)),
            bridgeCableMat,
          );
          cable.position.copy(topWorld).add(deckWorld).multiplyScalar(0.5);
          cable.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            deckWorld.clone().sub(topWorld).normalize(),
          );
          group.add(cable);
        });
      });
    });

    const topBeam = new THREE.Mesh(pylonBeamGeo, concreteMat);
    topBeam.position.set(0, 12.6, 0);
    pylonGroup.add(topBeam);
    group.add(pylonGroup);
  });

  // Only 3 well-spaced Speed Bumps (Dos d'âne) with smooth cosine ride-over!
  const speedBumps: SpeedBumpZone[] = [];
  const bumpTex = track(createSpeedBumpTexture(maxAnisotropy));
  const bumpMat = track(new THREE.MeshStandardMaterial({ map: bumpTex, roughness: 0.75 }));
  const bumpGeo = track(
    new THREE.CylinderGeometry(0.24, 0.24, roadWidth - 0.6, 12, 1, false, 0, Math.PI),
  );
  bumpGeo.rotateZ(Math.PI / 2);
  bumpGeo.scale(1, 1, 4.5);

  [0.08, 0.39, 0.65].forEach((u) => {
    const s = samples[Math.floor(u * sampleCount) % sampleCount];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const mesh = new THREE.Mesh(bumpGeo, bumpMat);
    mesh.position.set(s.pos.x, s.pos.y + 0.03, s.pos.z);
    mesh.rotation.y = yaw;
    mesh.receiveShadow = true;
    group.add(mesh);

    speedBumps.push({
      pos: s.pos.clone(),
      tangent: s.tangent.clone(),
      halfWidth: roadWidth * 0.48,
      halfLength: 1.15,
      height: 0.24,
    });
  });

  // Reflective Puddles
  const puddles: PuddleZone[] = [];
  const makePuddleMat = (isStagnant: boolean) =>
    track(
      new THREE.MeshPhysicalMaterial({
        color: isStagnant ? 0x4b4232 : 0x2b4052,
        roughness: 0.04,
        metalness: 0.45,
        clearcoat: 1.0,
        transparent: true,
        opacity: isStagnant ? 0.9 : 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );

  const puddleSpecs: Array<{ pos: THREE.Vector3; r: number; stagnant: boolean }> = [
    { pos: new THREE.Vector3(-42, 0, -290), r: 4.0, stagnant: true },
    { pos: new THREE.Vector3(-75, 2.2, -291), r: 4.5, stagnant: true },
    { pos: new THREE.Vector3(515, 0, 210), r: 4.2, stagnant: true },
    { pos: new THREE.Vector3(555, 1.5, 209), r: 4.6, stagnant: true },
  ];
  [0.12, 0.25, 0.30, 0.56].forEach((u, idx) => {
    const s = samples[Math.floor(u * sampleCount) % sampleCount];
    const lat = idx % 2 === 0 ? 3.2 : -3.4;
    puddleSpecs.push({
      pos: s.pos.clone().addScaledVector(s.right, lat),
      r: 2.5,
      stagnant: false,
    });
  });
  puddleSpecs.forEach((ps) => {
    const pMesh = new THREE.Mesh(
      track(new THREE.CircleGeometry(ps.r, 20)),
      makePuddleMat(ps.stagnant),
    );
    pMesh.rotation.x = -Math.PI / 2;
    pMesh.scale.set(1.15, 1.65, 1);
    pMesh.position.set(ps.pos.x, ps.pos.y + 0.055, ps.pos.z);
    group.add(pMesh);
    puddles.push({ pos: ps.pos, radius: ps.r * 1.25, mesh: pMesh });
  });

  // Traffic Lights + Zebra Crosswalks
  const trafficLights: TrafficLightNode[] = [];
  const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 }));
  const boxMat = track(new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.5 }));
  const stripeWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -1 }),
  );

  [0.10, 0.37, 0.55].forEach((u, idx) => {
    const s = samples[Math.floor(u * sampleCount) % sampleCount];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

    for (let lat = -6.2; lat <= 6.2; lat += 1.6) {
      const strip = new THREE.Mesh(track(new THREE.PlaneGeometry(0.95, 2.8)), stripeWhiteMat);
      const p = s.pos.clone().addScaledVector(s.right, lat);
      strip.rotation.x = -Math.PI / 2;
      strip.rotation.z = yaw;
      strip.position.set(p.x, p.y + 0.042, p.z);
      group.add(strip);
    }

    const postPos = s.pos.clone().addScaledVector(s.right, roadWidth * 0.5 + 0.8);
    const gantry = new THREE.Group();
    gantry.position.copy(postPos);
    gantry.rotation.y = yaw;

    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 10)), poleMat);
    post.position.y = 2.6;
    gantry.add(post);

    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(5.5, 0.14, 0.14)), poleMat);
    arm.position.set(-2.5, 5.1, 0);
    gantry.add(arm);

    const signalBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 1.15, 0.36)), boxMat);
    signalBox.position.set(-2.6, 4.75, 0);
    gantry.add(signalBox);

    const makeAspect = (y: number, col: number) => {
      const m = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.13, 10, 10)),
        track(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.1 })),
      );
      m.position.set(-2.6, y, 0.17);
      gantry.add(m);
      return m;
    };

    const redMesh = makeAspect(5.1, 0xef4444);
    const amberMesh = makeAspect(4.75, 0xf59e0b);
    const greenMesh = makeAspect(4.4, 0x22c55e);

    group.add(gantry);
    trafficLights.push({
      u,
      pos: s.pos.clone(),
      phaseOffset: idx * 7.0,
      redMesh,
      amberMesh,
      greenMesh,
      state: 'green',
    });
  });

  // Buildings, Bus Agencies, Kiosks, Chic Clothing Sellers
  const buildingWindowMats: THREE.MeshStandardMaterial[] = [];
  const facadeSpecs: Array<[string, string, string]> = [
    ['#c9bfae', '#15803d', 'PHARMACIE BONAMOUSSADI'],
    ['#cbd5e1', '#b91c1c', 'SUPERMARCHE DOUALA'],
    ['#dfd1be', '#ca8a04', 'ALIMENTATION MAKEPE'],
    ['#cbd5e1', '#1d4ed8', 'BOUTIQUE ELECTRONIQUE'],
    ['#d8dee6', '#0f766e', 'CENTRE COMMERCIAL AKWA'],
    ['#c4c8cf', '#7c2d12', 'BANQUE DU CAMEROUN'],
  ];
  const buildingMats = facadeSpecs.map(([bg, acc, lbl]) => {
    const m = track(
      new THREE.MeshStandardMaterial({
        map: track(createBuildingFacadeTexture(bg, acc, lbl, maxAnisotropy)),
        roughness: 0.85,
        emissive: 0xfef3c7,
        emissiveIntensity: 0,
      }),
    );
    buildingWindowMats.push(m);
    return m;
  });
  const roofMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 }));
  const buildingGeo = track(new THREE.BoxGeometry(11.5, 1, 12.5));

  for (let i = 0; i < sampleCount; i += 8) {
    const u = i / sampleCount;
    if (u > 0.65 && u < 0.95) continue;
    if (Math.abs(u - 0.115) < 0.025 || Math.abs(u - 0.59) < 0.025) continue;

    const s = samples[i];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

    [-1, 1].forEach((side, sIdx) => {
      const height = 9 + ((i * 7 + sIdx * 5) % 18);
      const bMat = buildingMats[(i + sIdx) % buildingMats.length];
      const bldg = new THREE.Mesh(buildingGeo, [bMat, bMat, roofMat, roofMat, bMat, bMat]);
      const dist = 16.5 + ((i * 3) % 5);
      const pos = s.pos.clone().addScaledVector(s.right, side * dist);
      bldg.scale.set(1, height, 1);
      bldg.position.set(pos.x, height * 0.5 - 0.1, pos.z);
      bldg.rotation.y = yaw;
      bldg.castShadow = true;
      bldg.receiveShadow = true;
      group.add(bldg);
    });
  }

  // Named Bus Agencies + Sculpted Parked Coaches
  const agencySpecs = [
    { u: 0.25, side: 1 as const, name: 'TOURISTIQUE EXPRESS', body: '#b91c1c', stripe: '#f8fafc', vip: true },
    { u: 0.45, side: -1 as const, name: 'FINEXS VOYAGES', body: '#1d4ed8', stripe: '#facc15', vip: true },
    { u: 0.62, side: 1 as const, name: 'BUCA VOYAGES', body: '#15803d', stripe: '#ffffff', vip: false },
    { u: 0.96, side: -1 as const, name: 'GENERAL EXPRESS', body: '#ea580c', stripe: '#ffffff', vip: false },
  ];
  const agencyCoachTextures = agencySpecs.map((ag) => ({
    ...ag,
    tex: track(createBusAgencyTexture(ag.body, ag.stripe, ag.name, ag.vip, maxAnisotropy)),
  }));

  const darkGlassMat = track(new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.1, metalness: 0.85 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.9 }));
  const chromeMat = track(new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.9, roughness: 0.2 }));
  const bumperMat = track(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 }));

  agencyCoachTextures.forEach((ag) => {
    const s = samples[Math.floor(ag.u * sampleCount) % sampleCount];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const agGroup = new THREE.Group();
    const pos = s.pos.clone().addScaledVector(s.right, ag.side * 12.8);
    agGroup.position.copy(pos);
    agGroup.rotation.y = yaw;

    const terminalMat = track(
      new THREE.MeshStandardMaterial({
        map: track(createBuildingFacadeTexture('#e2e8f0', ag.body, ag.name, maxAnisotropy)),
        roughness: 0.72,
      }),
    );
    const term = new THREE.Mesh(track(new THREE.BoxGeometry(8, 5.2, 16)), terminalMat);
    term.position.set(ag.side * 3.5, 2.6, 0);
    term.castShadow = true;
    agGroup.add(term);

    const parkedBus = buildSculptedAgencyBus(ag.tex, ag.vip, tireMat, darkGlassMat, chromeMat);
    parkedBus.geoList.forEach(track);
    parkedBus.group.position.set(-ag.side * 2.2, 0, 0);
    agGroup.add(parkedBus.group);

    group.add(agGroup);
  });

  // Garage Repair Bay (u = 0.045, Bonamoussadi right shoulder for towing!)
  const garageSample = samples[Math.floor(0.045 * sampleCount)];
  const garageYaw = Math.atan2(-garageSample.tangent.x, -garageSample.tangent.z);
  const garageGroup = new THREE.Group();
  garageGroup.position.copy(garageSample.pos).addScaledVector(garageSample.right, 11.4);
  garageGroup.rotation.y = garageYaw;
  const garageSignMat = track(
    new THREE.MeshStandardMaterial({
      map: track(createBuildingFacadeTexture('#cbd5e1', '#f59e0b', 'GARAGE MOTO EXPRESS', maxAnisotropy)),
      roughness: 0.75,
    }),
  );
  const garageBldg = new THREE.Mesh(track(new THREE.BoxGeometry(7, 4.2, 10)), garageSignMat);
  garageBldg.position.set(2.8, 2.1, 0);
  garageGroup.add(garageBldg);
  group.add(garageGroup);

  const garageBayPos = garageSample.pos.clone().addScaledVector(garageSample.right, 6.2);

  // Kiosques & Chic Clothing Sellers
  const kioskColors = [0xeab308, 0xdc2626, 0x2563eb, 0x16a34a];
  const clothColors = [0xef4444, 0xfacc15, 0x3b82f6, 0xec4899, 0x10b981, 0xf97316];
  const chicOutfits: ChicOutfitStyle[] = [
    'pagne_gold',
    'pagne_emerald',
    'pagne_royal',
    'blazer_navy',
    'polo_stripe',
    'boubou_white',
  ];

  for (let i = 5; i < sampleCount; i += 16) {
    const u = i / sampleCount;
    if (u > 0.65 && u < 0.95) continue;
    const s = samples[i];
    const side = i % 32 === 5 ? 1 : -1;
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const kPos = s.pos.clone().addScaledVector(s.right, side * 9.8);

    const kiosk = new THREE.Group();
    kiosk.position.copy(kPos);
    kiosk.rotation.y = yaw;
    const kBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.4, 2.3, 2.6)),
      track(new THREE.MeshStandardMaterial({ color: kioskColors[i % kioskColors.length], roughness: 0.68 })),
    );
    kBody.position.y = 1.15;
    kiosk.add(kBody);

    const kRoof = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.9, 0.18, 3.1)),
      track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })),
    );
    kRoof.position.y = 2.4;
    kiosk.add(kRoof);
    group.add(kiosk);

    if (i % 32 === 5) {
      const rackPos = s.pos.clone().addScaledVector(s.right, side * 9.3).addScaledVector(s.tangent, 3.2);
      const rack = new THREE.Group();
      rack.position.copy(rackPos);
      rack.rotation.y = yaw;

      const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8)), poleMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.y = 1.55;
      rack.add(bar);

      [-1.1, 1.1].forEach((zOff) => {
        const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8)), poleMat);
        leg.position.set(0, 0.8, zOff);
        rack.add(leg);
      });

      for (let c = 0; c < 6; c++) {
        const shirt = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.14, 0.65, 0.34)),
          track(new THREE.MeshStandardMaterial({ color: clothColors[(i + c) % clothColors.length], roughness: 0.8 })),
        );
        shirt.position.set(0, 1.18, -0.95 + c * 0.38);
        rack.add(shirt);
      }

      const seller = createRealisticHuman({
        isFemale: true,
        outfitStyle: chicOutfits[i % chicOutfits.length],
        hasHandbag: false,
        maxAnisotropy,
      });
      seller.group.position.set(side * 0.7, 0, 0);
      seller.group.rotation.y = side * Math.PI * 0.5;
      rack.add(seller.group);
      group.add(rack);
    }
  }

  // Calibrated Streetlamps (warm night glow, no glare!)
  const lampBulbMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.08 }),
  );
  for (let i = 0; i < sampleCount; i += 14) {
    const s = samples[i];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const side = (i / 14) % 2 === 0 ? 1 : -1;
    const onBridge = i >= bridgeStartIdx && i <= bridgeEndIdx;
    const p = s.pos
      .clone()
      .addScaledVector(s.right, side * (roadWidth * 0.5 + (onBridge ? 1.45 : 0.6)));

    const lamp = new THREE.Group();
    lamp.position.copy(p);
    if (onBridge) lamp.position.y += 0.9;
    lamp.rotation.y = yaw;
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.11, 6.5, 8)), poleMat);
    pole.position.y = 3.25;
    lamp.add(pole);
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.1, 0.1)), poleMat);
    arm.position.set(-side * 0.85, 6.45, 0);
    lamp.add(arm);
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 8, 8)), lampBulbMat);
    bulb.position.set(-side * 1.6, 6.32, 0);
    lamp.add(bulb);
    group.add(lamp);
  }

  // Tropical Palm Trees
  const palmPositions: Array<{ x: number; y: number; z: number; scale: number }> = [];
  for (let i = 3; i < sampleCount; i += 7) {
    const u = i / sampleCount;
    if (u > 0.65 && u < 0.95) continue;
    const s = samples[i];
    const side = i % 14 === 3 ? -1 : 1;
    const pt = s.pos.clone().addScaledVector(s.right, side * (11.5 + (i % 3)));
    palmPositions.push({ x: pt.x, y: pt.y, z: pt.z, scale: 0.9 + ((i * 11) % 30) / 100 });
  }
  const trunkGeo = track(new THREE.CylinderGeometry(0.16, 0.28, 6.4, 7));
  trunkGeo.translate(0, 3.2, 0);
  const trunkInst = new THREE.InstancedMesh(
    trunkGeo,
    track(new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 })),
    palmPositions.length,
  );
  const crownGeo = track(new THREE.ConeGeometry(2.6, 1.6, 7));
  crownGeo.translate(0, 6.6, 0);
  const crownInst = new THREE.InstancedMesh(
    crownGeo,
    track(new THREE.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.85 })),
    palmPositions.length,
  );
  const dummy = new THREE.Object3D();
  palmPositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y - 0.1, p.z);
    dummy.scale.setScalar(p.scale);
    dummy.rotation.y = idx;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    crownInst.setMatrixAt(idx, dummy.matrix);
  });
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  group.add(trunkInst, crownInst);

  // Rare Police Checkpoint (Sculpted Police Sedan!)
  const policeSample = samples[Math.floor(0.48 * sampleCount)];
  const policeYaw = Math.atan2(-policeSample.tangent.x, -policeSample.tangent.z);
  const policeGroup = new THREE.Group();
  policeGroup.position.copy(policeSample.pos);
  policeGroup.rotation.y = policeYaw;

  const coneMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }));
  [0, 3.5, 7].forEach((zOff) => {
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.22, 0.65, 10)), coneMat);
    cone.position.set(5.4, 0.34, zOff);
    policeGroup.add(cone);
  });

  const policeBodyMat = track(
    new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.25, clearcoat: 0.8 }),
  );
  const policeCar = buildSculptedYellowTaxi(
    policeBodyMat,
    darkGlassMat,
    tireMat,
    chromeMat,
    bumperMat,
  );
  policeCar.geoList.forEach(track);
  policeCar.group.position.set(8.8, 0, 2.0);
  policeGroup.add(policeCar.group);

  const policeOfficer = createRealisticHuman({ isPolice: true, maxAnisotropy });
  policeOfficer.group.position.set(6.4, 0, 1.5);
  policeOfficer.group.rotation.y = Math.PI * 0.5;
  policeGroup.add(policeOfficer.group);
  group.add(policeGroup);
  const policeCheckpointPos = policeSample.pos.clone();

  // Intro Hangout Spot & 2 Friends talking with the player at start (Bonamoussadi)
  const introSample = samples[sampleCount - 4];
  const introSpotPos = introSample.pos.clone().addScaledVector(introSample.right, 6.4);
  const introFriends: RealisticHuman[] = [];
  const friend1 = createRealisticHuman({
    outfitStyle: 'polo_stripe',
    maxAnisotropy,
  });
  friend1.group.position.copy(introSpotPos).addScaledVector(introSample.right, 1.15).addScaledVector(introSample.tangent, 0.65);
  friend1.group.rotation.y = Math.atan2(friend1.group.position.x - introSpotPos.x, friend1.group.position.z - introSpotPos.z);
  group.add(friend1.group);
  introFriends.push(friend1);

  const friend2 = createRealisticHuman({
    outfitStyle: 'boubou_white',
    maxAnisotropy,
  });
  friend2.group.position.copy(introSpotPos).addScaledVector(introSample.right, 0.95).addScaledVector(introSample.tangent, -0.75);
  friend2.group.rotation.y = Math.atan2(friend2.group.position.x - introSpotPos.x, friend2.group.position.z - introSpotPos.z);
  group.add(friend2.group);
  introFriends.push(friend2);

  // Station-Service + Real Walking Attendant
  const fuelSample = samples[Math.floor(0.31 * sampleCount)];
  const fuelYaw = Math.atan2(-fuelSample.tangent.x, -fuelSample.tangent.z);
  const fuelGroup = new THREE.Group();
  const fuelStationCenter = fuelSample.pos.clone().addScaledVector(fuelSample.right, 11.2);
  fuelGroup.position.copy(fuelStationCenter);
  fuelGroup.rotation.y = fuelYaw;

  const canopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.5, 0.6, 14)),
    track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })),
  );
  canopy.position.set(0, 4.4, 0);
  fuelGroup.add(canopy);
  [-2.5, 2.5].forEach((pz) => {
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 4.2, 10)), concreteMat);
    pillar.position.set(0, 2.1, pz);
    fuelGroup.add(pillar);
    const pump = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.75, 1.55, 0.75)),
      track(new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.45 })),
    );
    pump.position.set(-1.3, 0.77, pz);
    fuelGroup.add(pump);
  });
  group.add(fuelGroup);

  const fuelStationPos = fuelSample.pos.clone().addScaledVector(fuelSample.right, 6.4);
  const fuelPumpHomePos = fuelSample.pos.clone().addScaledVector(fuelSample.right, 9.2);

  const fuelAttendant = createRealisticHuman({ isAttendant: true, maxAnisotropy });
  fuelAttendant.group.position.copy(fuelPumpHomePos);
  fuelAttendant.group.rotation.y = fuelYaw + Math.PI * 0.5;
  group.add(fuelAttendant.group);

  // Stand de Braise & Beignets "Chez Tantie" (u = 0.21, Makepe)
  const foodSample = samples[Math.floor(0.21 * sampleCount)];
  const foodYaw = Math.atan2(-foodSample.tangent.x, -foodSample.tangent.z);
  const foodStallPos = foodSample.pos.clone().addScaledVector(foodSample.right, 6.4);
  const foodGroup = new THREE.Group();
  foodGroup.position.copy(foodSample.pos).addScaledVector(foodSample.right, 9.6);
  foodGroup.rotation.y = foodYaw;

  const grillBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.5, 0.85, 0.85)),
    track(new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.75, metalness: 0.5 })),
  );
  grillBody.position.set(0, 0.43, -0.6);
  foodGroup.add(grillBody);

  const emberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xf97316,
      emissiveIntensity: 1.5,
      roughness: 0.5,
    }),
  );
  const embers = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.08, 0.68)), emberMat);
  embers.position.set(0, 0.86, -0.6);
  foodGroup.add(embers);

  const foodPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 8)), concreteMat);
  foodPole.position.set(0.6, 1.35, 0.9);
  foodGroup.add(foodPole);

  const foodUmbrella = new THREE.Mesh(
    track(new THREE.ConeGeometry(1.9, 0.65, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })),
  );
  foodUmbrella.position.set(0.6, 2.7, 0.9);
  foodGroup.add(foodUmbrella);

  const foodSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 1.1, 2.8)),
    track(
      new THREE.MeshStandardMaterial({
        map: track(createBuildingFacadeTexture('#fef3c7', '#dc2626', 'BRAISE CHEZ TANTIE', maxAnisotropy)),
        roughness: 0.7,
      }),
    ),
  );
  foodSign.position.set(1.4, 2.1, 0.2);
  foodGroup.add(foodSign);

  const foodVendor = createRealisticHuman({
    isFemale: true,
    outfitStyle: 'pagne_emerald',
    maxAnisotropy,
  });
  foodVendor.group.position.set(-0.6, 0, -0.5);
  foodVendor.group.rotation.y = Math.PI * 0.5;
  foodGroup.add(foodVendor.group);
  group.add(foodGroup);

  // Laverie Auto-Moto Douala (u = 0.28)
  const washSample = samples[Math.floor(0.28 * sampleCount)];
  const washYaw = Math.atan2(-washSample.tangent.x, -washSample.tangent.z);
  const carWashPos = washSample.pos.clone().addScaledVector(washSample.right, -6.4);
  const washGroup = new THREE.Group();
  washGroup.position.copy(washSample.pos).addScaledVector(washSample.right, -10.2);
  washGroup.rotation.y = washYaw;

  const washCanopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 0.28, 6.8)),
    track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })),
  );
  washCanopy.position.set(0, 3.6, 0);
  washGroup.add(washCanopy);

  [-2.4, 2.4].forEach((wz) => {
    const wp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 3.5, 8)), concreteMat);
    wp.position.set(-2.2, 1.75, wz);
    washGroup.add(wp);
  });

  const drumMat = track(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 }));
  [-1.3, -0.4].forEach((dz) => {
    const drum = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12)), drumMat);
    drum.position.set(-1.5, 0.52, dz);
    washGroup.add(drum);
  });

  const washSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 1.15, 4.4)),
    track(
      new THREE.MeshStandardMaterial({
        map: track(createBuildingFacadeTexture('#e0f2fe', '#0284c7', 'LAVERIE AUTO-MOTO', maxAnisotropy)),
        roughness: 0.65,
      }),
    ),
  );
  washSign.position.set(-2.4, 3.9, 0);
  washGroup.add(washSign);

  const washAttendant = createRealisticHuman({
    outfitStyle: 'polo_stripe',
    maxAnisotropy,
  });
  washAttendant.group.position.set(0.6, 0, 0.8);
  washAttendant.group.rotation.y = -Math.PI * 0.5;
  washGroup.add(washAttendant.group);
  group.add(washGroup);

  // Kiosque Mobile Money Douala (u = 0.43, MTN MoMo / Orange Money)
  const momoSample = samples[Math.floor(0.43 * sampleCount)];
  const momoYaw = Math.atan2(-momoSample.tangent.x, -momoSample.tangent.z);
  const momoKioskPos = momoSample.pos.clone().addScaledVector(momoSample.right, 6.4);
  const momoGroup = new THREE.Group();
  momoGroup.position.copy(momoSample.pos).addScaledVector(momoSample.right, 9.8);
  momoGroup.rotation.y = momoYaw;

  const momoBooth = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 2.35, 2.4)),
    track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 })),
  );
  momoBooth.position.y = 1.18;
  momoGroup.add(momoBooth);

  const momoSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 1.0, 2.5)),
    track(
      new THREE.MeshStandardMaterial({
        map: track(createBuildingFacadeTexture('#facc15', '#ea580c', 'MOBILE MONEY MOTO', maxAnisotropy)),
        roughness: 0.6,
      }),
    ),
  );
  momoSign.position.set(-1.12, 2.1, 0);
  momoGroup.add(momoSign);

  const momoAgent = createRealisticHuman({
    isFemale: true,
    outfitStyle: 'pagne_gold',
    maxAnisotropy,
  });
  momoAgent.group.position.set(-1.6, 0, 0.4);
  momoAgent.group.rotation.y = -Math.PI * 0.5;
  momoGroup.add(momoAgent.group);
  group.add(momoGroup);

  // Stand Marché Central & Pièces Moto (u = 0.58)
  const marketSample = samples[Math.floor(0.58 * sampleCount)];
  const marketYaw = Math.atan2(-marketSample.tangent.x, -marketSample.tangent.z);
  const marketStandPos = marketSample.pos.clone().addScaledVector(marketSample.right, -6.4);
  const marketGroup = new THREE.Group();
  marketGroup.position.copy(marketSample.pos).addScaledVector(marketSample.right, -10.0);
  marketGroup.rotation.y = marketYaw;

  const marketRoof = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.2, 0.22, 5.2)),
    track(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 })),
  );
  marketRoof.position.set(0, 3.1, 0);
  marketGroup.add(marketRoof);

  const marketSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 1.05, 4.0)),
    track(
      new THREE.MeshStandardMaterial({
        map: track(createBuildingFacadeTexture('#fef08a', '#15803d', 'MARCHE & PIECES', maxAnisotropy)),
        roughness: 0.65,
      }),
    ),
  );
  marketSign.position.set(2.0, 2.75, 0);
  marketGroup.add(marketSign);

  const spareTireGeo = track(new THREE.TorusGeometry(0.32, 0.1, 8, 16));
  const spareTireMat = track(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 }));
  [-1.2, -0.4, 0.4].forEach((tz) => {
    const tire = new THREE.Mesh(spareTireGeo, spareTireMat);
    tire.position.set(1.2, 0.45, tz);
    tire.rotation.y = Math.PI * 0.4;
    marketGroup.add(tire);
  });

  const marketVendor = createRealisticHuman({
    outfitStyle: 'boubou_white',
    maxAnisotropy,
  });
  marketVendor.group.position.set(1.4, 0, 1.4);
  marketVendor.group.rotation.y = Math.PI * 0.5;
  marketGroup.add(marketVendor.group);
  group.add(marketGroup);

  // Commercial Douala Billboards
  const billboardSpecs: Array<{ u: number; side: 1 | -1; bg: string; accent: string; label: string }> = [
    { u: 0.14, side: 1, bg: '#facc15', accent: '#18181b', label: 'MTN CAMEROUN 4G' },
    { u: 0.33, side: -1, bg: '#f97316', accent: '#18181b', label: 'ORANGE MONEY DOUALA' },
    { u: 0.51, side: 1, bg: '#0f172a', accent: '#eab308', label: 'EXPRESS UNION TRANSFERT' },
    { u: 0.61, side: -1, bg: '#b91c1c', accent: '#fef08a', label: 'BRASSERIES DU CAMEROUN' },
  ];
  billboardSpecs.forEach((bb) => {
    const s = samples[Math.floor(bb.u * sampleCount) % sampleCount];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const bGroup = new THREE.Group();
    bGroup.position.copy(s.pos).addScaledVector(s.right, bb.side * 12.2);
    bGroup.rotation.y = yaw;

    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.28, 7.2, 8)), poleMat);
    leg.position.y = 3.6;
    bGroup.add(leg);

    const panel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 3.2, 7.6)),
      track(
        new THREE.MeshStandardMaterial({
          map: track(createBuildingFacadeTexture(bb.bg, bb.accent, bb.label, maxAnisotropy)),
          roughness: 0.5,
        }),
      ),
    );
    panel.position.y = 7.4;
    bGroup.add(panel);
    group.add(bGroup);
  });

  // Passenger Stops with Chic Diverse Men & Women PNJs
  const stops: StopVisual[] = DOUALA_STOPS.map((stop, idx) => {
    const s = samples[Math.floor(stop.u * sampleCount) % sampleCount];
    const stopPos = s.pos.clone().addScaledVector(s.right, stop.side * 6.0);
    const waitPos = s.pos.clone().addScaledVector(s.right, stop.side * 8.4);

    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8)), concreteMat);
    pole.position.set(waitPos.x, waitPos.y + 1.25, waitPos.z);
    group.add(pole);

    const umbrella = new THREE.Mesh(
      track(new THREE.ConeGeometry(1.55, 0.65, 8)),
      track(new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xfacc15 : 0xdc2626, roughness: 0.6 })),
    );
    umbrella.position.set(waitPos.x, waitPos.y + 2.55, waitPos.z);
    group.add(umbrella);

    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      }),
    );
    const ringMesh = new THREE.Mesh(track(new THREE.RingGeometry(1.6, 2.2, 28)), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(stopPos.x, stopPos.y + 0.06, stopPos.z);
    group.add(ringMesh);

    const isFemale = idx % 2 === 1;
    const waitingHuman = createRealisticHuman({
      isFemale,
      outfitStyle: chicOutfits[idx % chicOutfits.length],
      hasHandbag: isFemale,
      maxAnisotropy,
    });
    waitingHuman.group.position.set(waitPos.x - s.right.x * 0.8, waitPos.y, waitPos.z - s.right.z * 0.8);
    waitingHuman.group.rotation.y = Math.atan2(s.right.x, s.right.z);
    waitingHuman.group.visible = false;
    group.add(waitingHuman.group);

    return { stop, pos: stopPos, waitPos, ringMesh, ringMat, waitingHuman };
  });

  // Broken-Down Moto Needing Help (Repair Engine OR Tow to Garage!)
  const brokenMotoBuilt = buildDetailedTrafficMoto(0x0284c7, false, maxAnisotropy);
  const brokenDriver = createRealisticHuman({
    vest: true,
    helmet: false,
    outfitStyle: 'polo_stripe',
    maxAnisotropy,
  });
  // Hide seated driver on broken bike and place standing driver waving beside it!
  brokenMotoBuilt.group.children.forEach((ch) => {
    if (ch.position.z > 0.08 && ch.position.z < 0.14) ch.visible = false;
  });
  const brokenGroup = new THREE.Group();
  brokenGroup.add(brokenMotoBuilt.group);
  brokenDriver.group.position.set(0.95, 0, 0.1);
  brokenDriver.group.rotation.y = Math.PI * 0.35;
  brokenGroup.add(brokenDriver.group);

  const bmBlinkMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
  );
  const bmHazard = new THREE.Mesh(track(new THREE.SphereGeometry(0.06, 8, 8)), bmBlinkMat);
  bmHazard.position.set(0, 0.95, 0.85);
  brokenGroup.add(bmHazard);
  group.add(brokenGroup);

  const brokenMoto: BrokenMotoEntity = {
    group: brokenGroup,
    driver: brokenDriver,
    pos: new THREE.Vector3(),
    yaw: 0,
    driverName: 'Oumarou',
    active: true,
    blinkerMats: [bmBlinkMat],
  };

  const spawnBrokenMoto = (avoidU: number) => {
    const targetU = (avoidU + 0.16 + Math.random() * 0.25) % 1;
    const s = samples[Math.floor(targetU * sampleCount) % sampleCount];
    brokenMoto.pos.copy(s.pos).addScaledVector(s.right, 6.2);
    brokenMoto.yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    brokenMoto.group.position.copy(brokenMoto.pos);
    brokenMoto.group.rotation.y = brokenMoto.yaw;
    brokenMoto.driver.group.visible = true;
    brokenMoto.active = true;
    const names = ['Oumarou', 'Ibrahim', 'Kévin', 'Fabrice', 'Serge'];
    brokenMoto.driverName = names[Math.floor(Math.random() * names.length)];
  };
  spawnBrokenMoto(0.02);

  // Sculpted Living Traffic (Taxis, Agency Coaches, Motos, Pick-ups, Trucks, Moto-Cargo)
  const taxiYellowMat = track(
    new THREE.MeshPhysicalMaterial({ color: 0xeab308, roughness: 0.26, metalness: 0.2, clearcoat: 0.85 }),
  );
  const traffic: TrafficVehicle[] = [];
  const vehicleHeadlightMats: THREE.MeshStandardMaterial[] = [];
  const extraTrafficDisposables: Array<{ dispose: () => void }> = [];

  const totalTraffic = 32;
  for (let i = 0; i < totalTraffic; i++) {
    const u = (0.04 + i / totalTraffic) % 1;
    const direction: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const isOuter = i % 4 < 2;
    const laneOffset = direction * (isOuter ? 5.1 : 2.1);

    let kind: TrafficVehicle['kind'] = 'taxi';
    let built: {
      group: THREE.Group;
      bodyGroup: THREE.Group;
      wheels: THREE.Object3D[];
      headlightMat: THREE.MeshStandardMaterial;
    };
    let hw = 0.95;
    let hl = 2.25;
    let spd = 12.0;

    if (i % 7 === 1) {
      kind = 'bus';
      const ag = agencyCoachTextures[i % agencyCoachTextures.length];
      const b = buildSculptedAgencyBus(ag.tex, ag.vip, tireMat, darkGlassMat, chromeMat);
      b.geoList.forEach(track);
      built = b;
      hw = 1.2;
      hl = 4.5;
      spd = ag.vip ? 18.0 : 14.5;
    } else if (i % 7 === 3) {
      kind = 'pickup';
      const pickupCols = [0xf1f5f9, 0x334155, 0x166534, 0x78350f];
      const p = buildSculptedPickup4x4(
        pickupCols[i % pickupCols.length],
        darkGlassMat,
        tireMat,
        chromeMat,
        bumperMat,
      );
      p.geoList.forEach(track);
      built = p;
      hw = 1.02;
      hl = 2.48;
      spd = 14.5;
    } else if (i % 11 === 5) {
      kind = 'truck';
      const tr = buildSculptedDeliveryTruck(
        i % 2 === 0 ? 0x1d4ed8 : 0xc2410c,
        darkGlassMat,
        tireMat,
        chromeMat,
      );
      tr.geoList.forEach(track);
      built = tr;
      hw = 1.15;
      hl = 3.25;
      spd = 10.8;
    } else if (i % 9 === 4) {
      kind = 'cargo';
      const cg = buildMotoCargoTricycle(
        i % 2 === 0 ? 0x15803d : 0xb91c1c,
        tireMat,
        chromeMat,
        maxAnisotropy,
      );
      cg.geoList.forEach(track);
      extraTrafficDisposables.push(cg.rider);
      built = cg;
      hw = 0.62;
      hl = 1.25;
      spd = 10.5;
    } else if (i % 3 === 2) {
      kind = 'moto';
      const wearsVest = i % 2 === 0;
      const motoColors = [0xb91c1c, 0x16a34a, 0x1d4ed8, 0x18181b];
      const mBuilt = buildDetailedTrafficMoto(
        motoColors[i % motoColors.length],
        wearsVest,
        maxAnisotropy,
      );
      extraTrafficDisposables.push(mBuilt);
      built = {
        group: mBuilt.group,
        bodyGroup: mBuilt.group,
        wheels: mBuilt.wheels,
        headlightMat: mBuilt.headlightMat,
      };
      hw = 0.45;
      hl = 1.05;
      spd = 14.2 + (i % 3);
    } else {
      kind = 'taxi';
      const t = buildSculptedYellowTaxi(taxiYellowMat, darkGlassMat, tireMat, chromeMat, bumperMat);
      t.geoList.forEach(track);
      built = t;
      hw = 0.95;
      hl = 2.25;
      spd = 12.0 + (i % 3) * 1.5;
    }

    vehicleHeadlightMats.push(built.headlightMat);
    group.add(built.group);
    traffic.push({
      kind,
      group: built.group,
      bodyGroup: built.bodyGroup,
      wheels: built.wheels,
      headlightMat: built.headlightMat,
      u,
      laneOffset,
      targetLaneOffset: laneOffset,
      direction,
      baseSpeedMs: spd,
      currentSpeedMs: spd,
      halfWidth: hw,
      halfLength: hl,
      pos: new THREE.Vector3(),
      yaw: 0,
      bounceVel: 0,
      bounceY: 0,
      splashTimer: 0,
      hornCooldown: 3 + Math.random() * 8,
    });
  }

  // Chic, Natural-Walking Pedestrians (Distinct Male & Female Chic Outfits)
  const pedestrians: CrossingPedestrian[] = [];
  for (let i = 0; i < 18; i++) {
    const isCross = i < 6;
    const lightIdx = i % trafficLights.length;
    const isFemale = i % 2 === 1;
    const human = createRealisticHuman({
      isFemale,
      outfitStyle: chicOutfits[i % chicOutfits.length],
      hasHandbag: isFemale,
      maxAnisotropy,
    });
    group.add(human.group);
    pedestrians.push({
      human,
      mode: isCross ? 'crosswalk' : 'sidewalk',
      u: isCross ? trafficLights[lightIdx].u : (i * 0.065 + 0.03) % 1,
      lat: isCross ? (i % 2 === 0 ? -8.4 : 8.4) : i % 2 === 0 ? 8.5 : -8.5,
      dir: i % 2 === 0 ? 1 : -1,
      speed: isCross ? 1.35 : 1.12,
      walkPhase: i * 1.1,
      lightIdx,
      waitingAtCurb: false,
    });
  }

  // Occasional Airplane
  const airplaneGroup = new THREE.Group();
  const planeBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.1, 1.0, 14, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.4, roughness: 0.3 })),
  );
  planeBody.rotation.x = Math.PI / 2;
  airplaneGroup.add(planeBody);
  const wings = new THREE.Mesh(
    track(new THREE.BoxGeometry(15, 0.25, 2.8)),
    track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.3 })),
  );
  wings.position.set(0, 0, -0.5);
  airplaneGroup.add(wings);
  const tailFin = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.25, 2.8, 2.2)),
    track(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 })),
  );
  tailFin.position.set(0, 1.5, 5.8);
  airplaneGroup.add(tailFin);
  airplaneGroup.visible = false;
  group.add(airplaneGroup);

  // Animated Flock of Birds over Douala & Wouri
  const birdsGroup = new THREE.Group();
  const birdWingMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }));
  const birdWings: Array<{ left: THREE.Mesh; right: THREE.Mesh; phase: number }> = [];
  const wingGeo = track(new THREE.BoxGeometry(0.75, 0.05, 0.24));
  for (let b = 0; b < 7; b++) {
    const bird = new THREE.Group();
    bird.position.set(
      (b - 3) * 3.2,
      (b % 3) * 1.4,
      Math.abs(b - 3) * 2.5,
    );
    const lWing = new THREE.Mesh(wingGeo, birdWingMat);
    lWing.position.x = -0.35;
    const rWing = new THREE.Mesh(wingGeo, birdWingMat);
    rWing.position.x = 0.35;
    bird.add(lWing, rWing);
    birdsGroup.add(bird);
    birdWings.push({ left: lWing, right: rWing, phase: b * 0.85 });
  }
  group.add(birdsGroup);

  // Compact Road Outline for Live GPS Mini-Radar
  const roadOutline: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < sampleCount; i += 15) {
    roadOutline.push({ x: Math.round(samples[i].pos.x), z: Math.round(samples[i].pos.z) });
  }

  // SMOOTH CONTINUOUS GROUND HEIGHT QUERY (Zero discrete sample pops!)
  const _deltaVec = new THREE.Vector3();
  const _interpPos = new THREE.Vector3();
  const _interpTan = new THREE.Vector3();
  const _interpRight = new THREE.Vector3();

  const getGroundInfoAt = (x: number, z: number, hintIdx?: number): GroundInfo => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx !== undefined) {
      for (let offset = -24; offset <= 24; offset++) {
        const idx = (hintIdx + offset + sampleCount) % sampleCount;
        const p = samples[idx].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }

    if (bestDistSq > 2200 || hintIdx === undefined) {
      bestDistSq = Infinity;
      for (let idx = 0; idx < sampleCount; idx++) {
        const p = samples[idx].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }

    // Continuous projection between neighboring samples so Y NEVER steps!
    const sCurr = samples[bestIdx];
    _deltaVec.set(x - sCurr.pos.x, 0, z - sCurr.pos.z);
    const segLen = roadLength / sampleCount;
    const alongFromCurr = _deltaVec.dot(sCurr.tangent);

    let i0 = bestIdx;
    let i1 = (bestIdx + 1) % sampleCount;
    let alpha = alongFromCurr / segLen;
    if (alongFromCurr < 0) {
      i0 = (bestIdx - 1 + sampleCount) % sampleCount;
      i1 = bestIdx;
      alpha = 1 + alongFromCurr / segLen;
    }
    alpha = THREE.MathUtils.clamp(alpha, 0, 1);

    const s0 = samples[i0];
    const s1 = samples[i1];
    _interpPos.lerpVectors(s0.pos, s1.pos, alpha);
    _interpTan.lerpVectors(s0.tangent, s1.tangent, alpha).normalize();
    _interpRight.lerpVectors(s0.right, s1.right, alpha).normalize();

    _deltaVec.set(x - _interpPos.x, 0, z - _interpPos.z);
    const latOffset = _deltaVec.dot(_interpRight);

    let y = _interpPos.y;
    let surface: GroundInfo['surface'] = 'asphalt';
    const onMainRoad = Math.abs(latOffset) <= roadWidth * 0.5 + 0.6;

    // Climbable hills
    const dHill1 = Math.hypot(x - hillCenter.x, z - hillCenter.z);
    if (dHill1 < hillRadius) {
      const t = dHill1 / hillRadius;
      const h = hillPeak * Math.pow(Math.cos(t * (Math.PI / 2)), 1.6);
      y = Math.max(y, h);
      surface = h > 0.6 ? 'hill' : 'mud';
    }

    const dHill2 = Math.hypot(x - hill2Center.x, z - hill2Center.z);
    if (dHill2 < hill2Radius) {
      const t = dHill2 / hill2Radius;
      const h = hill2Peak * Math.pow(Math.cos(t * (Math.PI / 2)), 1.6);
      y = Math.max(y, h);
      surface = h > 0.6 ? 'hill' : 'mud';
    }

    const onBranch1 = x < -8 && x > -190 && Math.abs(z + 290) < 6;
    const onBranch2 = x > 455 && x < 620 && Math.abs(z - 210) < 6;
    if ((onBranch1 || onBranch2) && surface === 'asphalt') {
      surface = 'mud';
    }

    // Only 3 smooth cosine speed bumps
    if (onMainRoad) {
      for (let i = 0; i < speedBumps.length; i++) {
        const b = speedBumps[i];
        const dx = x - b.pos.x;
        const dz = z - b.pos.z;
        const projAlong = dx * b.tangent.x + dz * b.tangent.z;
        if (Math.abs(projAlong) < b.halfLength && Math.abs(latOffset) < b.halfWidth) {
          const norm = projAlong / b.halfLength;
          y += b.height * Math.cos(norm * (Math.PI / 2));
          surface = 'bump';
          break;
        }
      }
    }

    for (let i = 0; i < puddles.length; i++) {
      const pd = puddles[i];
      if ((x - pd.pos.x) ** 2 + (z - pd.pos.z) ** 2 < pd.radius * pd.radius) {
        surface = 'puddle';
        break;
      }
    }

    return {
      y,
      surface,
      onMainRoad,
      u: sCurr.u,
      sampleIdx: bestIdx,
      latOffset,
      tangent: _interpTan.clone(),
      right: _interpRight.clone(),
      closestPos: _interpPos.clone(),
    };
  };

  const updateWorld = (
    dt: number,
    elapsed: number,
    isNight: boolean,
    isRaining: boolean,
    playerPos: THREE.Vector3,
    onVehicleSplash: (pos: THREE.Vector3) => void,
    onVehicleHorn: (isBus: boolean, dist: number) => void,
  ) => {
    for (let i = 0; i < trafficLights.length; i++) {
      const tl = trafficLights[i];
      const t = (elapsed + tl.phaseOffset) % 20;
      if (t < 10) tl.state = 'green';
      else if (t < 12.5) tl.state = 'amber';
      else tl.state = 'red';

      (tl.redMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = tl.state === 'red' ? 2.2 : 0.08;
      (tl.amberMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = tl.state === 'amber' ? 2.2 : 0.08;
      (tl.greenMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = tl.state === 'green' ? 2.2 : 0.08;
    }

    lampBulbMat.emissiveIntensity = isNight ? 1.8 : 0.08;
    for (let i = 0; i < buildingWindowMats.length; i++) {
      buildingWindowMats[i].emissiveIntensity = isNight ? 0.22 : 0;
    }
    for (let i = 0; i < vehicleHeadlightMats.length; i++) {
      vehicleHeadlightMats[i].emissiveIntensity = isNight ? 1.8 : 0.4;
    }

    roadMat.roughness = isRaining ? 0.24 : 0.78;
    roadMat.metalness = isRaining ? 0.32 : 0.06;

    // Subtle Wouri River Water Shimmer & Food/Wash Vendor Idle Animation
    riverMat.roughness = 0.09 + Math.sin(elapsed * 1.7) * 0.04;
    emberMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 5.2) * 0.4;
    foodVendor.rightArmPivot.rotation.x = 0.35 + Math.sin(elapsed * 2.2) * 0.14;
    washAttendant.rightArmPivot.rotation.x = 0.25 + Math.cos(elapsed * 1.9) * 0.12;
    momoAgent.rightArmPivot.rotation.x = 0.3 + Math.sin(elapsed * 2.5) * 0.16;
    marketVendor.rightArmPivot.rotation.x = 0.4 + Math.cos(elapsed * 2.1) * 0.14;

    // Broken Moto Blinking & Driver Waving
    if (brokenMoto.active) {
      const blink = Math.floor(elapsed * 2.5) % 2 === 0 ? 2.0 : 0.1;
      brokenMoto.blinkerMats.forEach((m) => (m.emissiveIntensity = blink));
      brokenMoto.driver.rightArmPivot.rotation.x = 2.1 + Math.sin(elapsed * 5.0) * 0.4;
    }

    // Update Traffic AI
    for (let i = 0; i < traffic.length; i++) {
      const tv = traffic[i];
      let targetSpeed = tv.baseSpeedMs;

      for (let l = 0; l < trafficLights.length; l++) {
        const tl = trafficLights[l];
        if (tl.state === 'green') continue;
        const du = tv.direction === 1 ? (tl.u - tv.u + 1) % 1 : (tv.u - tl.u + 1) % 1;
        const distM = du * roadLength;
        if (distM > tv.halfLength + 1.5 && distM < tv.halfLength + 19) {
          targetSpeed = 0;
          break;
        }
      }

      for (let j = 0; j < traffic.length; j++) {
        if (i === j) continue;
        const other = traffic[j];
        if (other.direction !== tv.direction) continue;
        if (Math.abs(other.laneOffset - tv.laneOffset) > 1.7) continue;

        const du = tv.direction === 1 ? (other.u - tv.u + 1) % 1 : (tv.u - other.u + 1) % 1;
        const distM = du * roadLength;
        const safeGap = tv.halfLength + other.halfLength + 4.5;
        if (distM > 0 && distM < safeGap + 12) {
          if (tv.kind === 'bus' && distM > safeGap + 1.5) {
            const altLane =
              Math.abs(tv.laneOffset) > 3.5 ? tv.direction * 2.1 : tv.direction * 5.1;
            let laneFree = true;
            for (let k = 0; k < traffic.length; k++) {
              if (k === i) continue;
              const o2 = traffic[k];
              if (o2.direction !== tv.direction) continue;
              if (Math.abs(o2.laneOffset - altLane) > 1.6) continue;
              const d2 = Math.abs(((o2.u - tv.u + 1.5) % 1) - 0.5) * roadLength;
              if (d2 < 14) {
                laneFree = false;
                break;
              }
            }
            if (laneFree) {
              tv.targetLaneOffset = altLane;
            } else {
              targetSpeed = Math.min(targetSpeed, other.currentSpeedMs * 0.9);
            }
          } else {
            targetSpeed = distM < safeGap ? 0 : Math.min(targetSpeed, other.currentSpeedMs * 0.85);
          }
        }
      }

      // Occasional AI Horns near player or when slowing behind traffic!
      tv.hornCooldown -= dt;
      const distToPlayer = tv.pos.distanceTo(playerPos);
      if (tv.hornCooldown <= 0 && distToPlayer < 26 && (targetSpeed < tv.baseSpeedMs * 0.5 || Math.random() < 0.25)) {
        tv.hornCooldown = 7 + Math.random() * 11;
        onVehicleHorn(tv.kind === 'bus', distToPlayer);
      }

      tv.currentSpeedMs = THREE.MathUtils.damp(tv.currentSpeedMs, targetSpeed, 4.5, dt);
      tv.laneOffset = THREE.MathUtils.damp(tv.laneOffset, tv.targetLaneOffset, 3.2, dt);

      tv.u = (tv.u + (tv.direction * tv.currentSpeedMs * dt) / roadLength + 1) % 1;
      const fIdx = tv.u * sampleCount;
      const i0 = Math.floor(fIdx) % sampleCount;
      const i1 = (i0 + 1) % sampleCount;
      const alpha = fIdx - Math.floor(fIdx);
      const s0 = samples[i0];
      const s1 = samples[i1];

      tv.pos.lerpVectors(s0.pos, s1.pos, alpha);
      const rightX = THREE.MathUtils.lerp(s0.right.x, s1.right.x, alpha);
      const rightZ = THREE.MathUtils.lerp(s0.right.z, s1.right.z, alpha);
      tv.pos.x += rightX * tv.laneOffset;
      tv.pos.z += rightZ * tv.laneOffset;

      const tanX = THREE.MathUtils.lerp(s0.tangent.x, s1.tangent.x, alpha) * tv.direction;
      const tanZ = THREE.MathUtils.lerp(s0.tangent.z, s1.tangent.z, alpha) * tv.direction;
      tv.yaw = Math.atan2(-tanX, -tanZ);

      if (tv.splashTimer > 0) tv.splashTimer -= dt;
      if (tv.currentSpeedMs > 4.0) {
        for (let p = 0; p < puddles.length; p++) {
          const pd = puddles[p];
          if ((tv.pos.x - pd.pos.x) ** 2 + (tv.pos.z - pd.pos.z) ** 2 < pd.radius * pd.radius && tv.splashTimer <= 0) {
            tv.bounceVel += 1.2;
            tv.splashTimer = 0.28;
            onVehicleSplash(tv.pos);
            break;
          }
        }
        if (isRaining && tv.splashTimer <= 0 && tv.currentSpeedMs > 11) {
          tv.splashTimer = 0.35;
          onVehicleSplash(tv.pos);
        }
      }

      const bForce = -52 * tv.bounceY - 8.5 * tv.bounceVel;
      tv.bounceVel += bForce * dt;
      tv.bounceY = THREE.MathUtils.clamp(tv.bounceY + tv.bounceVel * dt, -0.12, 0.14);

      tv.group.position.copy(tv.pos);
      tv.group.rotation.y = tv.yaw;
      tv.bodyGroup.position.y = tv.bounceY;

      for (let w = 0; w < tv.wheels.length; w++) {
        tv.wheels[w].rotation.x -= tv.currentSpeedMs * dt * 2.5;
      }
    }

    // Smooth Natural Pedestrian Walking (Sidewalks & Crosswalks)
    for (let i = 0; i < pedestrians.length; i++) {
      const ped = pedestrians[i];
      if (ped.mode === 'crosswalk') {
        const tl = trafficLights[ped.lightIdx];
        const canCross = tl.state === 'red';
        const onRoad = Math.abs(ped.lat) < 7.8;

        if (canCross || onRoad) {
          ped.waitingAtCurb = false;
          ped.lat += ped.dir * ped.speed * dt;
          ped.walkPhase += ped.speed * dt * 4.4;
          animateHumanWalk(ped.human, ped.walkPhase, 0.36);

          if (ped.dir === 1 && ped.lat >= 8.6) {
            ped.lat = 8.6;
            ped.dir = -1;
          } else if (ped.dir === -1 && ped.lat <= -8.6) {
            ped.lat = -8.6;
            ped.dir = 1;
          }
        } else {
          ped.waitingAtCurb = true;
          resetHumanPose(ped.human);
        }

        const s = samples[Math.floor(ped.u * sampleCount) % sampleCount];
        ped.human.group.position.copy(s.pos).addScaledVector(s.right, ped.lat);
        // Face across street toward target curb
        ped.human.group.rotation.y = Math.atan2(-s.right.x * ped.dir, -s.right.z * ped.dir);
      } else {
        ped.u = (ped.u + (ped.dir * ped.speed * dt) / roadLength + 1) % 1;
        ped.walkPhase += ped.speed * dt * 4.2;
        animateHumanWalk(ped.human, ped.walkPhase, 0.34);

        const fIdx = ped.u * sampleCount;
        const i0 = Math.floor(fIdx) % sampleCount;
        const i1 = (i0 + 1) % sampleCount;
        const alpha = fIdx - Math.floor(fIdx);
        const s0 = samples[i0];
        const s1 = samples[i1];

        _interpPos.lerpVectors(s0.pos, s1.pos, alpha);
        _interpRight.lerpVectors(s0.right, s1.right, alpha).normalize();
        _interpTan.lerpVectors(s0.tangent, s1.tangent, alpha).normalize();

        ped.human.group.position.copy(_interpPos).addScaledVector(_interpRight, ped.lat);
        ped.human.group.rotation.y = Math.atan2(-_interpTan.x * ped.dir, -_interpTan.z * ped.dir);
      }
    }

    // Occasional Airplane & Soaring Bird Flock
    const planeCycle = elapsed % 45;
    if (planeCycle < 16) {
      airplaneGroup.visible = true;
      const pT = planeCycle / 16;
      airplaneGroup.position.set(-220 + pT * 920, 145, -180 + pT * 120);
      airplaneGroup.rotation.y = -Math.PI * 0.44;
    } else {
      airplaneGroup.visible = false;
    }

    const birdAngle = elapsed * 0.13;
    birdsGroup.position.set(
      95 + Math.cos(birdAngle) * 145,
      36 + Math.sin(elapsed * 0.55) * 3.5,
      140 + Math.sin(birdAngle) * 165,
    );
    birdsGroup.rotation.y = -birdAngle;
    for (let b = 0; b < birdWings.length; b++) {
      const flap = Math.sin(elapsed * 7.5 + birdWings[b].phase) * 0.55;
      birdWings[b].left.rotation.z = flap;
      birdWings[b].right.rotation.z = -flap;
    }
  };

  const getDistrictAtPos = (x: number, z: number, u: number): string => {
    if (x < -15 && Math.abs(z + 290) < 75) return 'Quartier Makepe Missoke (Colline)';
    if (x > 460 && Math.abs(z - 210) < 75) return 'Quartier Mabanda (Zone difficile)';
    if (u < 0.14 || u >= 0.93) return 'Bonamoussadi';
    if (u < 0.28) return 'Makepe';
    if (u < 0.45) return 'Carrefour Ndokoti';
    if (u < 0.65) return 'Boulevard Akwa';
    if (u < 0.78) return 'Carrefour Deido';
    return 'Pont du Wouri';
  };

  return {
    group,
    roadLength,
    roadWidth,
    samples,
    puddles,
    traffic,
    stops,
    fuelStationPos,
    fuelPumpHomePos,
    fuelAttendant,
    foodStallPos,
    carWashPos,
    momoKioskPos,
    marketStandPos,
    roadOutline,
    garageBayPos,
    policeCheckpointPos,
    introSpotPos,
    introFriends,
    brokenMoto,
    roadMat,
    airplaneGroup,
    getGroundInfoAt,
    updateWorld,
    spawnBrokenMoto,
    getDistrictAtPos,
    dispose: () => {
      stops.forEach((s) => s.waitingHuman.dispose());
      pedestrians.forEach((p) => p.human.dispose());
      introFriends.forEach((f) => f.dispose());
      extraTrafficDisposables.forEach((d) => d.dispose());
      fuelAttendant.dispose();
      foodVendor.dispose();
      washAttendant.dispose();
      momoAgent.dispose();
      marketVendor.dispose();
      policeOfficer.dispose();
      brokenDriver.dispose();
      brokenMotoBuilt.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
