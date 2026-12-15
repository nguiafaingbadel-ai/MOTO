import * as THREE from 'three';
import {
  createRealisticHuman,
  poseHumanSeatedOnMoto,
  RealisticHuman,
} from './humans';
import {
  createContactShadowTexture,
  createSpeedometerTexture,
  createTachometerTexture,
} from './textures';

export interface MotorcycleRig {
  root: THREE.Group;
  leanGroup: THREE.Group;
  frontForkGroup: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  speedNeedle: THREE.Mesh;
  rpmNeedle: THREE.Mesh;
  throttleGrip: THREE.Mesh;
  riderHuman: RealisticHuman;
  passengerHuman: RealisticHuman;
  headlightSpot: THREE.SpotLight;
  headlightConeMat: THREE.MeshBasicMaterial;
  headlightLensMat: THREE.MeshStandardMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  leftBlinkerMats: THREE.MeshStandardMaterial[];
  rightBlinkerMats: THREE.MeshStandardMaterial[];
  dashNeutralMat: THREE.MeshStandardMaterial;
  dashBeamMat: THREE.MeshStandardMaterial;
  dashLeftIndMat: THREE.MeshStandardMaterial;
  dashRightIndMat: THREE.MeshStandardMaterial;
  cockpitAnchor: THREE.Object3D;
  chaseAnchor: THREE.Object3D;
  lowAnchor: THREE.Object3D;
  exhaustAnchor: THREE.Object3D;
  setPassengerAppearance: (isFemale: boolean, isStudent: boolean) => void;
  setBikeColorScheme: (tankHex: number, accentHex: number) => void;
  dispose: () => void;
}

function buildSpokedWheel(
  radius: number,
  tireWidth: number,
  tireMat: THREE.Material,
  chromeMat: THREE.Material,
  darkMetalMat: THREE.Material,
  includeBrakeDisc: boolean,
): THREE.Group {
  const wheel = new THREE.Group();

  const tireGeo = new THREE.TorusGeometry(radius - tireWidth * 0.45, tireWidth * 0.48, 14, 30);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  const rimGeo = new THREE.TorusGeometry(radius - tireWidth * 0.85, 0.022, 8, 24);
  rimGeo.rotateY(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, chromeMat);
  wheel.add(rim);

  const hubGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12);
  hubGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubGeo, darkMetalMat));

  const spokeGeo = new THREE.CylinderGeometry(0.004, 0.004, (radius - 0.05) * 2, 5);
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(spokeGeo, chromeMat);
    spoke.rotation.x = (i / 6) * Math.PI;
    wheel.add(spoke);
  }

  if (includeBrakeDisc) {
    const discGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.01, 20);
    discGeo.rotateZ(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, chromeMat);
    disc.position.x = -0.068;
    wheel.add(disc);
  }

  return wheel;
}

/**
 * Shared detailed motorcycle chassis builder used for BOTH the player bike
 * and AI traffic motorcycles so every moto in Douala looks just as real!
 */
export function buildDetailedTrafficMoto(
  tankColorHex: number,
  wearsVest: boolean,
  maxAnisotropy: number,
): { group: THREE.Group; wheels: THREE.Object3D[]; headlightMat: THREE.MeshStandardMaterial; dispose: () => void } {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const paintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: tankColorHex,
      metalness: 0.45,
      roughness: 0.25,
      clearcoat: 0.85,
    }),
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e2229, metalness: 0.72, roughness: 0.42 }),
  );
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.88 }));
  const seatMat = track(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78 }));
  const hlMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.7,
    }),
  );

  const rearWheel = buildSpokedWheel(0.30, 0.095, tireMat, chromeMat, darkMetalMat, false);
  rearWheel.position.set(0, 0.30, 0.65);
  group.add(rearWheel);

  const frontWheel = buildSpokedWheel(0.30, 0.09, tireMat, chromeMat, darkMetalMat, true);
  frontWheel.position.set(0, 0.30, -0.64);
  group.add(frontWheel);

  const engine = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.28, 0.30)), chromeMat);
  engine.position.set(0, 0.38, -0.02);
  group.add(engine);

  const tank = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.22, 0.46)), paintMat);
  tank.position.set(0, 0.79, -0.15);
  tank.castShadow = true;
  group.add(tank);

  const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.12, 0.62)), seatMat);
  seat.position.set(0, 0.76, 0.36);
  seat.castShadow = true;
  group.add(seat);

  const exhaust = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.042, 0.038, 0.56, 10)),
    chromeMat,
  );
  exhaust.rotation.x = Math.PI / 2 - 0.06;
  exhaust.position.set(0.17, 0.30, 0.55);
  group.add(exhaust);

  [-1, 1].forEach((side) => {
    const fork = new THREE.Mesh(track(new THREE.CylinderGeometry(0.021, 0.021, 0.64, 8)), chromeMat);
    fork.position.set(side * 0.10, 0.60, -0.52);
    fork.rotation.x = 0.35;
    group.add(fork);

    const mirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.10, 0.06, 0.02)), darkMetalMat);
    mirror.position.set(side * 0.26, 1.13, -0.35);
    group.add(mirror);
  });

  const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 8)), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.98, -0.34);
  group.add(bar);

  const headlight = new THREE.Mesh(track(new THREE.SphereGeometry(0.095, 12, 10)), hlMat);
  headlight.position.set(0, 0.80, -0.56);
  group.add(headlight);

  const tail = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.11, 0.06, 0.04)),
    track(new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.6 })),
  );
  tail.position.set(0, 0.70, 0.88);
  group.add(tail);

  // Realistic human rider with real eyes + either Benskin vest or "CHAUFFEUR" shirt!
  const rider = createRealisticHuman({
    vest: wearsVest,
    chauffeurLabel: !wearsVest,
    helmet: wearsVest,
    helmetColor: 0xfef08a,
    maxAnisotropy,
  });
  rider.group.position.set(0, 0.06, 0.10);
  poseHumanSeatedOnMoto(rider, false);
  group.add(rider.group);

  return {
    group,
    wheels: [frontWheel, rearWheel],
    headlightMat: hlMat,
    dispose: () => {
      rider.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function createMotoWewa(maxAnisotropy: number): MotorcycleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const paintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      metalness: 0.5,
      roughness: 0.24,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    }),
  );
  const accentYellowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.36,
      metalness: 0.22,
    }),
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.14,
    }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2229,
      metalness: 0.72,
      roughness: 0.42,
    }),
  );
  const engineAlloyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.8,
      roughness: 0.34,
    }),
  );
  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x141518,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const seatLeatherMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.75,
      metalness: 0.05,
    }),
  );
  const mirrorGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      metalness: 0.96,
      roughness: 0.05,
    }),
  );
  const headlightLensMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.8,
      roughness: 0.15,
    }),
  );
  const tailLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.5,
      roughness: 0.25,
    }),
  );

  const leftBlinkerMats: THREE.MeshStandardMaterial[] = [];
  const rightBlinkerMats: THREE.MeshStandardMaterial[] = [];
  const makeBlinkerMat = (isLeft: boolean) => {
    const m = track(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0xf59e0b,
        emissiveIntensity: 0,
        roughness: 0.25,
      }),
    );
    if (isLeft) leftBlinkerMats.push(m);
    else rightBlinkerMats.push(m);
    return m;
  };

  // Contact shadow
  const contactTex = track(createContactShadowTexture());
  const shadowGeo = track(new THREE.PlaneGeometry(1.2, 2.3));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // Rear wheel
  const rearWheel = buildSpokedWheel(0.30, 0.10, tireMat, chromeMat, darkMetalMat, false);
  rearWheel.position.set(0, 0.30, 0.66);
  leanGroup.add(rearWheel);

  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.045, 0.48)), darkMetalMat);
    arm.position.set(side * 0.10, 0.31, 0.44);
    leanGroup.add(arm);

    const shock = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 10)), chromeMat);
    shock.position.set(side * 0.115, 0.49, 0.56);
    shock.rotation.x = 0.34;
    leanGroup.add(shock);
  });

  const frameDownTube = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.026, 0.026, 0.68, 10)),
    darkMetalMat,
  );
  frameDownTube.position.set(0, 0.54, -0.18);
  frameDownTube.rotation.x = -0.58;
  leanGroup.add(frameDownTube);

  const engineBlock = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.28, 0.30)), engineAlloyMat);
  engineBlock.position.set(0, 0.38, -0.02);
  engineBlock.castShadow = true;
  leanGroup.add(engineBlock);

  const cylinderHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.22, 0.18)), darkMetalMat);
  cylinderHead.position.set(0, 0.58, -0.08);
  cylinderHead.rotation.x = -0.18;
  leanGroup.add(cylinderHead);

  const exhaustPipe = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 10)),
    chromeMat,
  );
  exhaustPipe.rotation.x = Math.PI / 2;
  exhaustPipe.position.set(0.16, 0.25, 0.26);
  leanGroup.add(exhaustPipe);

  const muffler = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.048, 0.044, 0.56, 14)),
    chromeMat,
  );
  muffler.rotation.x = Math.PI / 2 - 0.08;
  muffler.position.set(0.175, 0.30, 0.58);
  muffler.castShadow = true;
  leanGroup.add(muffler);

  const exhaustAnchor = new THREE.Object3D();
  exhaustAnchor.position.set(0.175, 0.34, 0.88);
  leanGroup.add(exhaustAnchor);

  [-1, 1].forEach((side) => {
    const peg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8)), tireMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(side * 0.21, 0.33, 0.05);
    leanGroup.add(peg);
  });

  // Fuel Tank
  const tankGroup = new THREE.Group();
  tankGroup.position.set(0, 0.79, -0.15);
  const tankMain = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.21, 0.48)), paintMat);
  tankMain.castShadow = true;
  tankGroup.add(tankMain);

  const tankTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.145, 0.46, 16)), paintMat);
  tankTop.rotation.x = Math.PI / 2;
  tankTop.position.y = 0.04;
  tankGroup.add(tankTop);

  [-1, 1].forEach((side) => {
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.01, 0.05, 0.38)), accentYellowMat);
    stripe.position.set(side * 0.142, 0.01, 0);
    tankGroup.add(stripe);
  });

  const fuelCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.038, 0.025, 16)), chromeMat);
  fuelCap.position.set(0, 0.17, -0.02);
  tankGroup.add(fuelCap);
  leanGroup.add(tankGroup);

  const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.12, 0.64)), seatLeatherMat);
  seat.position.set(0, 0.76, 0.36);
  seat.rotation.x = 0.04;
  seat.castShadow = true;
  leanGroup.add(seat);

  const grabBar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.12, 0.014, 8, 16, Math.PI)),
    chromeMat,
  );
  grabBar.rotation.x = Math.PI / 2;
  grabBar.rotation.z = Math.PI;
  grabBar.position.set(0, 0.79, 0.69);
  leanGroup.add(grabBar);

  const rearFender = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.04, 0.38)), accentYellowMat);
  rearFender.position.set(0, 0.64, 0.78);
  rearFender.rotation.x = 0.42;
  leanGroup.add(rearFender);

  const tailLight = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.06, 0.04)), tailLightMat);
  tailLight.position.set(0, 0.70, 0.89);
  leanGroup.add(tailLight);

  const plate = new THREE.Mesh(track(new THREE.BoxGeometry(0.17, 0.09, 0.012)), accentYellowMat);
  plate.position.set(0, 0.59, 0.94);
  plate.rotation.x = -0.25;
  leanGroup.add(plate);

  [-1, 1].forEach((side) => {
    const rb = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.026, 10, 10)),
      makeBlinkerMat(side === -1),
    );
    rb.position.set(side * 0.13, 0.68, 0.88);
    leanGroup.add(rb);
  });

  // Steerable Front Fork & Cockpit
  const frontForkGroup = new THREE.Group();
  frontForkGroup.position.set(0, 0.88, -0.36);
  leanGroup.add(frontForkGroup);

  const forkVisual = new THREE.Group();
  forkVisual.rotation.x = 0.36;
  frontForkGroup.add(forkVisual);

  [-1, 1].forEach((side) => {
    const upperTube = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.021, 0.021, 0.66, 12)),
      chromeMat,
    );
    upperTube.position.set(side * 0.105, -0.28, 0);
    forkVisual.add(upperTube);

    const lowerSlider = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.028, 0.026, 0.34, 12)),
      darkMetalMat,
    );
    lowerSlider.position.set(side * 0.105, -0.46, 0);
    forkVisual.add(lowerSlider);
  });

  const frontFender = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 16, 1, true, -0.6, 1.2)),
    paintMat,
  );
  frontFender.rotation.z = Math.PI / 2;
  frontFender.rotation.y = Math.PI / 2;
  frontFender.position.set(0, -0.58, 0);
  forkVisual.add(frontFender);

  const frontWheel = buildSpokedWheel(0.30, 0.09, tireMat, chromeMat, darkMetalMat, true);
  frontWheel.position.set(0, -0.62, 0);
  forkVisual.add(frontWheel);

  const headlightHousing = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.105, 16, 14)),
    darkMetalMat,
  );
  headlightHousing.position.set(0, -0.08, -0.10);
  headlightHousing.scale.set(1, 1, 0.85);
  forkVisual.add(headlightHousing);

  const headlightBezel = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.095, 0.012, 10, 24)),
    chromeMat,
  );
  headlightBezel.position.set(0, -0.08, -0.175);
  forkVisual.add(headlightBezel);

  const headlightLens = new THREE.Mesh(track(new THREE.CircleGeometry(0.09, 20)), headlightLensMat);
  headlightLens.rotation.y = Math.PI;
  headlightLens.position.set(0, -0.08, -0.18);
  forkVisual.add(headlightLens);

  [-1, 1].forEach((side) => {
    const fb = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.025, 10, 10)),
      makeBlinkerMat(side === -1),
    );
    fb.position.set(side * 0.16, -0.08, -0.11);
    forkVisual.add(fb);
  });

  // Powerful Night Headlight SpotLight (illuminates up to 90m at night!)
  const headlightSpot = new THREE.SpotLight(0xfffbeb, 3.0, 95, Math.PI / 4.2, 0.42, 1.0);
  headlightSpot.position.set(0, -0.06, -0.2);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -1.6, -24);
  forkVisual.add(spotTarget);
  headlightSpot.target = spotTarget;
  forkVisual.add(headlightSpot);

  const headlightConeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  const coneGeo = track(new THREE.ConeGeometry(2.4, 14, 18, 1, true));
  coneGeo.translate(0, -7, 0);
  coneGeo.rotateX(-Math.PI / 2 - 0.14);
  const headlightCone = new THREE.Mesh(coneGeo, headlightConeMat);
  headlightCone.position.set(0, -0.08, -0.2);
  forkVisual.add(headlightCone);

  // Handlebars, Mirrors, 3D Gauges
  const barGroup = new THREE.Group();
  barGroup.position.set(0, 0.08, 0.02);
  frontForkGroup.add(barGroup);

  const barCenter = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 12)),
    chromeMat,
  );
  barCenter.rotation.z = Math.PI / 2;
  barGroup.add(barCenter);

  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.013, 0.013, 0.28, 12)),
      chromeMat,
    );
    wing.rotation.z = Math.PI / 2 + side * 0.14;
    wing.rotation.y = side * -0.22;
    wing.position.set(side * 0.24, 0.025, 0.03);
    barGroup.add(wing);

    const grip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.019, 0.019, 0.13, 12)),
      tireMat,
    );
    grip.rotation.z = Math.PI / 2 + side * 0.14;
    grip.rotation.y = side * -0.22;
    grip.position.set(side * 0.31, 0.036, 0.045);
    barGroup.add(grip);

    const lever = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.01, 0.016)), chromeMat);
    lever.position.set(side * 0.28, 0.025, -0.015);
    lever.rotation.y = side * -0.28;
    barGroup.add(lever);

    const stalk = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 8)),
      darkMetalMat,
    );
    stalk.position.set(side * 0.23, 0.11, 0.01);
    stalk.rotation.z = side * -0.25;
    barGroup.add(stalk);

    const mirrorHousing = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.065, 0.022)),
      darkMetalMat,
    );
    mirrorHousing.position.set(side * 0.27, 0.19, 0.015);
    mirrorHousing.rotation.y = side * 0.18;
    barGroup.add(mirrorHousing);

    const mirrorFace = new THREE.Mesh(track(new THREE.PlaneGeometry(0.098, 0.054)), mirrorGlassMat);
    mirrorFace.position.set(side * 0.27, 0.19, 0.028);
    mirrorFace.rotation.y = side * 0.18;
    barGroup.add(mirrorFace);
  });

  const throttleGrip = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.02, 0.02, 0.13, 12)),
    tireMat,
  );
  throttleGrip.rotation.z = Math.PI / 2 + 0.14;
  throttleGrip.rotation.y = -0.22;
  throttleGrip.position.set(0.31, 0.036, 0.045);
  barGroup.add(throttleGrip);

  // Dual 3D Instrument Cluster
  const clusterGroup = new THREE.Group();
  clusterGroup.position.set(0, 0.075, -0.075);
  clusterGroup.rotation.x = -0.62;
  barGroup.add(clusterGroup);

  clusterGroup.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.11, 0.035)), darkMetalMat));

  const speedTex = track(createSpeedometerTexture(maxAnisotropy));
  const tachTex = track(createTachometerTexture(maxAnisotropy));

  const speedPod = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.052, 0.048, 0.045, 24)),
    chromeMat,
  );
  speedPod.rotation.x = Math.PI / 2;
  speedPod.position.set(-0.06, 0.005, 0.01);
  clusterGroup.add(speedPod);

  const speedFace = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.046, 24)),
    track(new THREE.MeshBasicMaterial({ map: speedTex })),
  );
  speedFace.position.set(-0.06, 0.005, 0.034);
  clusterGroup.add(speedFace);

  const needleGeo = track(new THREE.BoxGeometry(0.0035, 0.036, 0.002));
  needleGeo.translate(0, 0.014, 0);
  const needleMat = track(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  const speedNeedle = new THREE.Mesh(needleGeo, needleMat);
  speedNeedle.position.set(-0.06, 0.005, 0.037);
  speedNeedle.rotation.z = (135 * Math.PI) / 180;
  clusterGroup.add(speedNeedle);

  const tachPod = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.052, 0.048, 0.045, 24)),
    chromeMat,
  );
  tachPod.rotation.x = Math.PI / 2;
  tachPod.position.set(0.06, 0.005, 0.01);
  clusterGroup.add(tachPod);

  const tachFace = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.046, 24)),
    track(new THREE.MeshBasicMaterial({ map: tachTex })),
  );
  tachFace.position.set(0.06, 0.005, 0.034);
  clusterGroup.add(tachFace);

  const rpmNeedle = new THREE.Mesh(needleGeo, needleMat);
  rpmNeedle.position.set(0.06, 0.005, 0.037);
  rpmNeedle.rotation.z = (135 * Math.PI) / 180;
  clusterGroup.add(rpmNeedle);

  const makeLedMat = (base: number) =>
    track(new THREE.MeshStandardMaterial({ color: base, emissive: base, emissiveIntensity: 0 }));

  const dashNeutralMat = makeLedMat(0x22c55e);
  const dashBeamMat = makeLedMat(0x3b82f6);
  const dashLeftIndMat = makeLedMat(0x22c55e);
  const dashRightIndMat = makeLedMat(0x22c55e);

  const ledGeo = track(new THREE.CircleGeometry(0.006, 10));
  const addLed = (x: number, y: number, mat: THREE.Material) => {
    const led = new THREE.Mesh(ledGeo, mat);
    led.position.set(x, y, 0.022);
    clusterGroup.add(led);
  };
  addLed(-0.015, 0.042, dashLeftIndMat);
  addLed(0.015, 0.042, dashRightIndMat);
  addLed(0, 0.024, dashNeutralMat);
  addLed(0, -0.038, dashBeamMat);

  // Realistic Player Rider WITH HELMET & REAL EYES + Benskin Vest
  const riderHuman = createRealisticHuman({
    vest: true,
    helmet: true,
    helmetColor: 0xf8fafc,
    maxAnisotropy,
  });
  riderHuman.group.position.set(0, 0.05, 0.12);
  poseHumanSeatedOnMoto(riderHuman, false);
  leanGroup.add(riderHuman.group);

  // Realistic Passenger (hidden until boarding completes!)
  const passengerHuman = createRealisticHuman({
    vest: false,
    shirtHex: 0x2563eb,
    helmet: false,
    maxAnisotropy,
  });
  passengerHuman.group.position.set(0, 0.06, 0.44);
  poseHumanSeatedOnMoto(passengerHuman, true);
  passengerHuman.group.visible = false;
  leanGroup.add(passengerHuman.group);

  const setPassengerAppearance = (isFemale: boolean, isStudent: boolean) => {
    const mat = passengerHuman.torsoMesh.material as THREE.MeshStandardMaterial;
    if (isStudent) mat.color.setHex(0xbae6fd);
    else if (isFemale) mat.color.setHex(0xe11d48);
    else mat.color.setHex(0x2563eb);
  };

  const cockpitAnchor = new THREE.Object3D();
  cockpitAnchor.position.set(0, 1.34, -0.04);
  leanGroup.add(cockpitAnchor);

  const chaseAnchor = new THREE.Object3D();
  chaseAnchor.position.set(0, 2.0, 4.0);
  root.add(chaseAnchor);

  const lowAnchor = new THREE.Object3D();
  lowAnchor.position.set(0.68, 0.62, 1.65);
  leanGroup.add(lowAnchor);

  return {
    root,
    leanGroup,
    frontForkGroup,
    frontWheel,
    rearWheel,
    speedNeedle,
    rpmNeedle,
    throttleGrip,
    riderHuman,
    passengerHuman,
    headlightSpot,
    headlightConeMat,
    headlightLensMat,
    tailLightMat,
    leftBlinkerMats,
    rightBlinkerMats,
    dashNeutralMat,
    dashBeamMat,
    dashLeftIndMat,
    dashRightIndMat,
    cockpitAnchor,
    chaseAnchor,
    lowAnchor,
    exhaustAnchor,
    setPassengerAppearance,
    setBikeColorScheme: (tankHex: number, accentHex: number) => {
      paintMat.color.setHex(tankHex);
      accentYellowMat.color.setHex(accentHex);
    },
    dispose: () => {
      riderHuman.dispose();
      passengerHuman.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
