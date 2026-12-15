import * as THREE from 'three';
import { createChauffeurShirtTexture, createChicFabricTexture } from './textures';

export type ChicOutfitStyle =
  | 'pagne_gold'
  | 'pagne_emerald'
  | 'pagne_royal'
  | 'blazer_navy'
  | 'polo_stripe'
  | 'boubou_white';

export interface HumanOptions {
  skinHex?: number;
  shirtHex?: number;
  pantsHex?: number;
  outfitStyle?: ChicOutfitStyle;
  vest?: boolean;
  chauffeurLabel?: boolean;
  helmet?: boolean;
  helmetColor?: number;
  isPolice?: boolean;
  isAttendant?: boolean;
  isFemale?: boolean;
  isStudent?: boolean;
  hasHandbag?: boolean;
  maxAnisotropy?: number;
}

export interface RealisticHuman {
  group: THREE.Group;
  headGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  nozzleMesh?: THREE.Group;
  dispose: () => void;
}

const SKIN_TONES = [0x4b2e1c, 0x5c3a24, 0x6e472c, 0x7b5236, 0x3f2617];

export function createRealisticHuman(opts: HumanOptions = {}): RealisticHuman {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const skinColor =
    opts.skinHex ?? SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)];
  const pantsColor = opts.isPolice
    ? 0x172554
    : opts.isAttendant
      ? 0x1e293b
      : opts.isStudent
        ? 0x1e3a8a
        : opts.pantsHex ?? 0x18181b;

  let shirtColor = opts.shirtHex ?? 0x2563eb;
  if (opts.vest) shirtColor = 0xfacc15;
  if (opts.isPolice) shirtColor = 0x1e3a8a;
  if (opts.isAttendant) shirtColor = 0xdc2626;
  if (opts.isStudent) shirtColor = 0xe0f2fe;

  const skinMat = track(new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.78 }));
  const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.88 }));

  let torsoMat: THREE.MeshStandardMaterial;
  let outfitTex: THREE.CanvasTexture | null = null;
  if (opts.chauffeurLabel) {
    outfitTex = track(
      createChauffeurShirtTexture('#1d4ed8', 'CHAUFFEUR', opts.maxAnisotropy ?? 4),
    );
    torsoMat = track(new THREE.MeshStandardMaterial({ map: outfitTex, roughness: 0.7 }));
  } else if (opts.outfitStyle) {
    outfitTex = track(createChicFabricTexture(opts.outfitStyle, opts.maxAnisotropy ?? 4));
    torsoMat = track(new THREE.MeshStandardMaterial({ map: outfitTex, roughness: 0.68 }));
  } else {
    torsoMat = track(new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.68 }));
  }

  const group = new THREE.Group();

  // Pelvis / Skirt or Trousers
  if (opts.isFemale && opts.outfitStyle) {
    // Chic flared skirt / pagne wrap
    const skirtMat = outfitTex
      ? track(new THREE.MeshStandardMaterial({ map: outfitTex, roughness: 0.7 }))
      : pantsMat;
    const skirt = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.135, 0.21, 0.48, 14)),
      skirtMat,
    );
    skirt.position.y = 0.72;
    skirt.castShadow = true;
    group.add(skirt);
  } else {
    const pelvis = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.14, 0.19)), pantsMat);
    pelvis.position.y = 0.88;
    group.add(pelvis);
  }

  // Torso
  const torsoRadiusTop = opts.isFemale ? 0.132 : 0.158;
  const torsoRadiusBottom = opts.isFemale ? 0.12 : 0.135;
  const torsoMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(torsoRadiusTop, torsoRadiusBottom, 0.50, 14)),
    torsoMat,
  );
  torsoMesh.position.y = 1.19;
  torsoMesh.castShadow = true;
  group.add(torsoMesh);

  if (opts.vest) {
    const stripeMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x334155, roughness: 0.3 }),
    );
    const stripe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.145, 0.06, 14)), stripeMat);
    stripe.position.y = 1.14;
    group.add(stripe);
  }

  // Neck
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.055, 0.09, 10)), skinMat);
  neck.position.y = 1.45;
  group.add(neck);

  // Head with REAL EYES (sclera, brown/black iris, eyelids, eyebrows, nose, lips)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.58, 0);
  group.add(headGroup);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.122, 16, 14)), skinMat);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const scleraMat = track(new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.2 }));
  const irisMat = track(new THREE.MeshStandardMaterial({ color: 0x1c120c, roughness: 0.15 }));
  const pupilMat = track(new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.1 }));
  const scleraGeo = track(new THREE.SphereGeometry(0.021, 10, 10));
  const irisGeo = track(new THREE.SphereGeometry(0.013, 8, 8));
  const pupilGeo = track(new THREE.SphereGeometry(0.008, 8, 8));

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(scleraGeo, scleraMat);
    eye.position.set(side * 0.043, 0.018, -0.106);
    eye.scale.set(1.05, 0.72, 0.55);
    headGroup.add(eye);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(side * 0.043, 0.018, -0.115);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(side * 0.043, 0.018, -0.121);
    headGroup.add(pupil);

    const brow = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.007, 0.012)), hairMat);
    brow.position.set(side * 0.043, 0.043, -0.112);
    headGroup.add(brow);
  });

  const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.034, 0.026)), skinMat);
  nose.position.set(0, -0.006, -0.122);
  headGroup.add(nose);

  const lipsMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.isFemale ? 0x7f1d1d : 0x3b1f16,
      roughness: 0.6,
    }),
  );
  const mouth = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.011, 0.01)), lipsMat);
  mouth.position.set(0, -0.052, -0.112);
  headGroup.add(mouth);

  if (opts.helmet) {
    const helmetMat = track(
      new THREE.MeshPhysicalMaterial({
        color: opts.helmetColor ?? 0xf8fafc,
        roughness: 0.18,
        clearcoat: 0.85,
      }),
    );
    const shell = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.146, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68)),
      helmetMat,
    );
    shell.rotation.x = 0.15;
    shell.castShadow = true;
    headGroup.add(shell);

    const visor = new THREE.Mesh(
      track(
        new THREE.CylinderGeometry(
          0.148,
          0.148,
          0.072,
          16,
          1,
          true,
          Math.PI * 0.68,
          Math.PI * 0.64,
        ),
      ),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          roughness: 0.1,
          metalness: 0.65,
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide,
        }),
      ),
    );
    visor.position.y = 0.01;
    headGroup.add(visor);
  } else if (opts.isPolice) {
    const cap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.135, 0.13, 0.09, 14)),
      track(new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.6 })),
    );
    cap.position.y = 0.095;
    headGroup.add(cap);
    const brim = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 0.015, 0.12)),
      track(new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.5 })),
    );
    brim.position.set(0, 0.06, -0.11);
    headGroup.add(brim);
  } else {
    const hair = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      hairMat,
    );
    hair.position.y = 0.012;
    headGroup.add(hair);
    if (opts.isFemale) {
      const bun = new THREE.Mesh(track(new THREE.SphereGeometry(0.058, 10, 10)), hairMat);
      bun.position.set(0, 0.06, 0.115);
      headGroup.add(bun);
    }
  }

  // Articulated Arms
  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.19, 1.40, 0);

    const sleeve = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.042, 0.036, 0.24, 10)),
      torsoMat,
    );
    sleeve.position.y = -0.12;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const forearm = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.034, 0.030, 0.24, 10)),
      skinMat,
    );
    forearm.position.y = -0.34;
    pivot.add(forearm);

    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 8, 8)), skinMat);
    hand.position.y = -0.47;
    pivot.add(hand);

    group.add(pivot);
    return pivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  if (opts.hasHandbag && opts.isFemale) {
    const bag = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.20, 0.22)),
      track(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.45 })),
    );
    bag.position.set(0.04, -0.49, -0.02);
    rightArmPivot.add(bag);
  }

  let nozzleMesh: THREE.Group | undefined;
  if (opts.isAttendant) {
    nozzleMesh = new THREE.Group();
    nozzleMesh.position.set(0, -0.47, -0.08);
    const gun = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 0.12, 0.16)),
      track(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 })),
    );
    const spout = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8)),
      track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 })),
    );
    spout.rotation.x = Math.PI / 2;
    spout.position.set(0, 0.02, -0.16);
    nozzleMesh.add(gun, spout);
    nozzleMesh.visible = false;
    rightArmPivot.add(nozzleMesh);
  }

  // Articulated Legs
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.082, 0.84, 0);

    const legMat = opts.isFemale && opts.outfitStyle ? skinMat : pantsMat;
    const leg = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.056, 0.042, 0.78, 10)),
      legMat,
    );
    leg.position.y = -0.39;
    leg.castShadow = true;
    pivot.add(leg);

    const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.055, 0.185)), shoeMat);
    foot.position.set(0, -0.80, -0.04);
    pivot.add(foot);

    group.add(pivot);
    return pivot;
  };

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);

  return {
    group,
    headGroup,
    torsoMesh,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    nozzleMesh,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function animateHumanWalk(human: RealisticHuman, walkPhase: number, strideAmp = 0.38): void {
  const s = Math.sin(walkPhase) * strideAmp;
  human.leftLegPivot.rotation.x = s;
  human.rightLegPivot.rotation.x = -s;
  human.leftArmPivot.rotation.x = -s * 0.65;
  human.rightArmPivot.rotation.x = s * 0.65;
  // Subtle natural vertical hip bob
  human.torsoMesh.position.y = 1.19 + Math.abs(Math.cos(walkPhase)) * 0.022;
}

export function poseHumanSeatedOnMoto(human: RealisticHuman, isPassenger: boolean): void {
  human.leftLegPivot.rotation.x = 1.05;
  human.rightLegPivot.rotation.x = 1.05;
  human.leftLegPivot.rotation.z = -0.18;
  human.rightLegPivot.rotation.z = 0.18;
  if (isPassenger) {
    human.leftArmPivot.rotation.x = 0.65;
    human.rightArmPivot.rotation.x = 0.65;
    human.leftArmPivot.rotation.z = -0.12;
    human.rightArmPivot.rotation.z = 0.12;
  } else {
    human.leftArmPivot.rotation.x = 1.05;
    human.rightArmPivot.rotation.x = 1.05;
    human.leftArmPivot.rotation.z = 0.16;
    human.rightArmPivot.rotation.z = -0.16;
  }
}

export function poseHumanRepairing(human: RealisticHuman, phase: number): void {
  human.leftLegPivot.rotation.x = 0.65;
  human.rightLegPivot.rotation.x = 0.45;
  human.leftArmPivot.rotation.x = 0.85 + Math.sin(phase) * 0.25;
  human.rightArmPivot.rotation.x = 0.95 - Math.sin(phase) * 0.25;
}

export function animateHumanTalkGesture(human: RealisticHuman, phase: number): void {
  human.leftLegPivot.rotation.set(0, 0, 0.04);
  human.rightLegPivot.rotation.set(0, 0, -0.04);
  human.rightArmPivot.rotation.x = 0.55 + Math.sin(phase * 1.4) * 0.32;
  human.rightArmPivot.rotation.z = -0.15 + Math.cos(phase * 1.1) * 0.14;
  human.leftArmPivot.rotation.x = 0.32 + Math.cos(phase * 1.2) * 0.2;
  human.leftArmPivot.rotation.z = 0.12;
  human.headGroup.rotation.y = Math.sin(phase * 0.9) * 0.18;
  human.headGroup.rotation.x = Math.sin(phase * 1.6) * 0.07;
}

export function animateHumanPunch(human: RealisticHuman, swingT: number): void {
  // swingT in [0..1]
  const ext = Math.sin(swingT * Math.PI);
  human.leftLegPivot.rotation.set(-0.28, 0, 0.08);
  human.rightLegPivot.rotation.set(0.32, 0, -0.08);
  human.rightArmPivot.rotation.x = 1.55 * ext + 0.35;
  human.rightArmPivot.rotation.z = -0.1;
  human.leftArmPivot.rotation.x = 0.95;
  human.leftArmPivot.rotation.z = 0.22;
  human.torsoMesh.rotation.y = -0.35 * ext;
}

export function animateHumanBlock(human: RealisticHuman): void {
  human.leftLegPivot.rotation.set(-0.18, 0, 0.1);
  human.rightLegPivot.rotation.set(0.18, 0, -0.1);
  human.leftArmPivot.rotation.set(1.45, 0, -0.38);
  human.rightArmPivot.rotation.set(1.45, 0, 0.38);
  human.torsoMesh.rotation.y = 0;
}

export function animateHumanStagger(human: RealisticHuman, intensity: number): void {
  human.torsoMesh.rotation.x = -0.22 * intensity;
  human.headGroup.rotation.x = -0.35 * intensity;
  human.leftArmPivot.rotation.set(0.4, 0, 0.45 * intensity);
  human.rightArmPivot.rotation.set(0.4, 0, -0.45 * intensity);
}

export function poseHumanKnockedOut(human: RealisticHuman): void {
  human.group.rotation.x = -Math.PI / 2 + 0.12;
  human.group.position.y = 0.16;
  human.leftArmPivot.rotation.set(0.4, 0, 0.65);
  human.rightArmPivot.rotation.set(0.2, 0, -0.65);
  human.leftLegPivot.rotation.set(0.1, 0, 0.15);
  human.rightLegPivot.rotation.set(-0.1, 0, -0.15);
}

export function resetHumanPose(human: RealisticHuman): void {
  human.group.rotation.x = 0;
  human.group.rotation.z = 0;
  human.headGroup.rotation.set(0, 0, 0);
  human.torsoMesh.rotation.set(0, 0, 0);
  human.leftLegPivot.rotation.set(0, 0, 0);
  human.rightLegPivot.rotation.set(0, 0, 0);
  human.leftArmPivot.rotation.set(0, 0, 0);
  human.rightArmPivot.rotation.set(0, 0, 0);
  human.torsoMesh.position.y = 1.19;
}

