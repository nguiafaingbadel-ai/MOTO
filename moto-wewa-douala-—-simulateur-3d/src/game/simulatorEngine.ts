import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  BIKE_MODELS,
  BikeModelId,
  BikeUpgrades,
  BrawlState,
  BrokenMotoHelp,
  CameraViewMode,
  ChronoChallenge,
  ClientOffer,
  ControlInputs,
  DOUALA_STOPS,
  EventCinematicState,
  GearMode,
  GraphicsQuality,
  IntroCinematicState,
  PassengerMission,
  PassengerProfileType,
  ParcelDelivery,
  RadarDynamicSnapshot,
  StopLocation,
  TelemetrySnapshot,
} from '../types/game';
import { MotoAudioEngine } from './audio';
import { createDoualaWorld, StopVisual } from './doualaWorld';
import {
  animateHumanBlock,
  animateHumanPunch,
  animateHumanStagger,
  animateHumanTalkGesture,
  animateHumanWalk,
  createRealisticHuman,
  poseHumanKnockedOut,
  poseHumanRepairing,
  RealisticHuman,
  resetHumanPose,
} from './humans';
import { createMotoWewa } from './motorcycle';

const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _worldAnchor = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();
const _ropeP1 = new THREE.Vector3();
const _ropeP2 = new THREE.Vector3();
const _ropeMid = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _skyDay = new THREE.Color(0x9dc4e2);
const _skySunset = new THREE.Color(0xd97745);
const _skyNight = new THREE.Color(0x091020);
const _skyRain = new THREE.Color(0x5b6c7a);
const _skyCurr = new THREE.Color();
const _skyTop = new THREE.Color(0x3b82c4);
const _skyTopColor = new THREE.Color();
const _skyTopNight = new THREE.Color(0x040712);
const _skyTopSunset = new THREE.Color(0x4c1d4b);
const _skyTopRain = new THREE.Color(0x334155);
const _sunDirVec = new THREE.Vector3(0.4, 0.7, 0.3);
const _exhaustPos = new THREE.Vector3();
const _rearWheelWorld = new THREE.Vector3();
const _frontWheelWorld = new THREE.Vector3();
const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpColor = new THREE.Color();

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface MissionTemplate {
  name: string;
  profile: PassengerProfileType;
  isFemale: boolean;
  isStudent: boolean;
  dialogue: string;
}

const PASSENGER_TEMPLATES: MissionTemplate[] = [
  {
    name: 'Clarisse',
    profile: 'femme_travail',
    isFemale: true,
    isStudent: false,
    dialogue: '« Bonjour chef ! Je cours à mon comptoir au marché, les clientes m’attendent déjà depuis 7h. »',
  },
  {
    name: 'Sandrine',
    profile: 'femme_travail',
    isFemale: true,
    isStudent: false,
    dialogue: '« Merci mon frère. Avec les dossiers à la banque à Akwa aujourd’hui, la journée va être longue ! »',
  },
  {
    name: 'Jean-Paul',
    profile: 'homme_vie',
    isFemale: false,
    isStudent: false,
    dialogue: '« La vie à Douala c’est le courage, patron ! Je rentre voir la famille après le chantier. »',
  },
  {
    name: 'Moussa',
    profile: 'homme_vie',
    isFemale: false,
    isStudent: false,
    dialogue: '« Doucement sur les dos d’âne frère, mon dos a déjà souffert au port ce matin. »',
  },
  {
    name: 'Brice',
    profile: 'eleve_ecole',
    isFemale: false,
    isStudent: true,
    dialogue: '« Patron accélère un peu stp, j’ai interrogation de mathématiques au lycée ! »',
  },
  {
    name: 'Aïcha',
    profile: 'eleve_ecole',
    isFemale: true,
    isStudent: true,
    dialogue: '« On prépare le baccalauréat cette année, je ne dois surtout pas rater le cours de physique. »',
  },
];

const RUDE_LINES = [
  (price: number) =>
    `« Petit motoman là, prends ${price} F ou dégage ! Tu conduis même comme un apprenti ! »`,
  (price: number) =>
    `« Eh wanda ! ${price} F c’est déjà trop pour ta petite moto là, tu veux discuter quoi ? »`,
  (price: number) =>
    `« Ne me fatigue pas mon petit, c’est ${price} F ! Si tu ne veux pas travailler, laisse la route ! »`,
];

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface ParticleItem {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  isDust: boolean;
}

interface MudChunkItem {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  rotVel: THREE.Vector3;
  scale: number;
  groundY: number;
  life: number;
  maxLife: number;
}

export interface SimulatorCallbacks {
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onEventToast: (message: string) => void;
  onWebGLContextLost: (lost: boolean) => void;
}

export class MotoSimulatorEngine {
  private container: HTMLElement;
  private callbacks: SimulatorCallbacks;
  private audio = new MotoAudioEngine();

  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;

  private isSoftwareGl = false;
  private graphicsQuality: GraphicsQuality = 'medium';
  private graphicsModEnabled = true;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private lastHudEmit = 0;

  private moto!: ReturnType<typeof createMotoWewa>;
  private onFootHuman!: RealisticHuman;
  private towRopeMesh!: THREE.Mesh;
  private world!: ReturnType<typeof createDoualaWorld>;

  // Rain, Wheel Dust & 3D Mud Projection particle systems
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private rainSplashTimer = 0;
  private particleSpriteTex!: THREE.CanvasTexture;
  private splashParticles: ParticleItem[] = [];
  private splashPoints!: THREE.Points;
  private splashPosArray!: Float32Array;
  private splashColorArray!: Float32Array;
  private dustPoints!: THREE.Points;
  private dustPosArray!: Float32Array;
  private dustColorArray!: Float32Array;
  private mudChunks: MudChunkItem[] = [];
  private mudChunksMesh!: THREE.InstancedMesh;
  private wheelParticleTimer = 0;
  private smokeParticles: ParticleItem[] = [];
  private smokePoints!: THREE.Points;
  private smokePosArray!: Float32Array;
  private smokeEmitTimer = 0;

  // Procedural Atmospheric Sky Dome
  private skyDome!: THREE.Mesh;
  private skyUniforms!: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunIntensity: { value: number };
    uNightFactor: { value: number };
    uFlash: { value: number };
  };

  // Player Profile & Moto Wewa Bike Model
  private playerName = 'Motoman';
  private selectedBikeId: BikeModelId = 'sanili125';
  private radioPlaying = false;

  // Intro Cinematic State
  private cinematicMode: 'splash_idle' | 'playing' | 'none' = 'splash_idle';
  private cinematicTimer = 0;
  private introParkedPos = new THREE.Vector3();
  private introParkedYaw = 0;

  // Bike Physics State
  private pos = new THREE.Vector3(0, 0, -6);
  private yaw = 0;
  private speedMs = 0;
  private gear = 1;
  private gearMode: GearMode = 'auto';
  private rpm = 1450;
  private fuel = 92;
  private energy = 100;
  private dirtLevel = 12;
  private condition = 100;
  private engineTemp = 78;
  private steerDamped = 0;
  private leanAngle = 0;
  private pitchAngle = 0;
  private wheelieAngle = 0;
  private wheelieHoldTime = 0;
  private wheelieActive = false;
  private suspOffset = 0;
  private suspVel = 0;
  private roadSampleHint = 0;
  private totalMeters = 0;

  // On-Foot Walking State
  private isOnFoot = false;
  private playerPos = new THREE.Vector3();
  private playerYaw = 0;
  private playerWalkPhase = 0;

  // Optional Waiting Client, Offer Negotiation, Parcels & Street Brawl State
  private waitingStopIdx = 0;
  private waitingTemplate: MissionTemplate = PASSENGER_TEMPLATES[0];
  private pendingOffer: ClientOffer | null = null;
  private activeMission: PassengerMission | null = null;
  private parcelMission: ParcelDelivery | null = null;
  private offerCooldown = 0;
  private boardingWalkPhase = 0;
  private clientSpeech: string | null = null;
  private speechTimer = 0;

  private brawlState: BrawlState | null = null;
  private brawlStopVisual: StopVisual | null = null;
  private playerPunchTimer = 0;
  private oppPunchTimer = 0;
  private oppAttackCooldown = 1.4;
  private playerStaggerTimer = 0;
  private oppStaggerTimer = 0;
  private koShowTimer = 0;
  private heavyCooldown = 0;
  private brawlCombo = 0;

  // Police Checkpoint & Near-miss bonus
  private policeCooldown = 0;
  private policeAlert: string | null = null;
  private policeAlertTimer = 0;
  private nearMissCooldown = 0;

  // Fuel Attendant State
  private attendantWalkPhase = 0;
  private refuelingActive = false;

  // Broken Moto Rescue State
  private brokenMotoState: 'waiting_help' | 'repairing' | 'towing' = 'waiting_help';
  private repairingTimer = 0;

  // Settings & Upgrades
  private steeringSensitivity = 0.20;
  private cameraMode: CameraViewMode = 'cockpit';
  private screenTiltEnabled = true;
  private gyroTiltEnabled = false;
  private gyroSteerValue = 0;
  private upgrades: BikeUpgrades = {
    engineLevel: 1,
    tiresLevel: 1,
    suspensionLevel: 1,
    brakesLevel: 1,
  };

  private moneyFcfa = 1500;
  private momoBalanceFcfa = 0;
  private tripsCompleted = 0;

  // Dynamic Event Cutscenes & Chrono Challenge
  private eventCinematic: {
    kind: 'wouri' | 'fuel' | 'wash' | 'ko';
    title: string;
    subtitle: string;
    timer: number;
    duration: number;
  } | null = null;
  private wouriCutsceneShown = false;
  private fuelCutscenePlayed = false;
  private chronoChallenge: ChronoChallenge | null = null;

  // 30-Minute Day/Night Cycle & Automatic Heavy Rain
  private timeOfDayHours = 14.5;
  private isRaining = false;
  private rainIntensity = 0;
  private weatherCycleTimer = 95;
  private screenWaterLevel = 0;
  private lightningFlash = 0;
  private thunderTimer = 14;
  private hazardCooldown = 0;
  private lastHazardMsg: string | null = null;
  private hazardTimer = 0;

  // Inputs
  private inputs: ControlInputs = {
    throttle: 0,
    brake: 0,
    steerLeft: 0,
    steerRight: 0,
    analogSteer: 0,
    headlights: true,
    blinkerLeft: false,
    blinkerRight: false,
    horn: false,
    wheelie: false,
  };
  private keys: Record<string, boolean> = {};

  private currentCamPos = new THREE.Vector3(0, 1.5, 2);
  private currentCamLook = new THREE.Vector3(0, 1.0, -10);
  private camInitialized = false;

  constructor(
    container: HTMLElement,
    callbacks: SimulatorCallbacks,
    initialSave?: {
      playerName?: string;
      selectedBikeId?: BikeModelId;
      moneyFcfa?: number;
      momoBalanceFcfa?: number;
      tripsCompleted?: number;
      condition?: number;
      upgrades?: BikeUpgrades;
      steeringSensitivity?: number;
      graphicsQuality?: GraphicsQuality;
      graphicsModEnabled?: boolean;
    },
  ) {
    this.container = container;
    this.callbacks = callbacks;
    if (initialSave) {
      if (initialSave.playerName) this.playerName = initialSave.playerName;
      if (initialSave.selectedBikeId) this.selectedBikeId = initialSave.selectedBikeId;
      if (typeof initialSave.moneyFcfa === 'number') this.moneyFcfa = initialSave.moneyFcfa;
      if (typeof initialSave.momoBalanceFcfa === 'number') {
        this.momoBalanceFcfa = initialSave.momoBalanceFcfa;
      }
      if (typeof initialSave.tripsCompleted === 'number') this.tripsCompleted = initialSave.tripsCompleted;
      if (typeof initialSave.condition === 'number') this.condition = initialSave.condition;
      if (initialSave.upgrades) this.upgrades = { ...initialSave.upgrades };
      if (typeof initialSave.steeringSensitivity === 'number') {
        this.steeringSensitivity = initialSave.steeringSensitivity;
      }
      if (initialSave.graphicsQuality) this.graphicsQuality = initialSave.graphicsQuality;
      if (typeof initialSave.graphicsModEnabled === 'boolean') {
        this.graphicsModEnabled = initialSave.graphicsModEnabled;
      }
    }

    this.initThree();
    this.initWeatherParticles();
    this.spawnNextWaitingClient(0);
    this.setupHangoutPose();
    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  private getActiveBikeSpec() {
    return BIKE_MODELS.find((b) => b.id === this.selectedBikeId) ?? BIKE_MODELS[0];
  }

  private initThree(): void {
    this.isSoftwareGl = detectSoftwareWebGL();
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.graphicsModEnabled ? 0.94 : 0.88;
    this.applyGraphicsQuality(this.graphicsQuality);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = _skyDay.clone();
    this.scene.fog = new THREE.FogExp2(_skyDay.getHex(), 0.0022);

    this.skyUniforms = {
      uTopColor: { value: _skyTop.clone() },
      uHorizonColor: { value: _skyDay.clone() },
      uSunDir: { value: _sunDirVec.clone() },
      uSunIntensity: { value: 1.0 },
      uNightFactor: { value: 0.0 },
      uFlash: { value: 0.0 },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform float uSunIntensity;
        uniform float uNightFactor;
        uniform float uFlash;
        varying vec3 vDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float corona = pow(sunDot, 16.0) * 0.42 * uSunIntensity;
          float disc = smoothstep(0.9965, 0.9992, sunDot) * 1.45 * uSunIntensity;
          col += vec3(1.0, 0.88, 0.68) * (corona + disc);
          if (uNightFactor > 0.05 && dir.y > 0.06) {
            float star = step(0.9965, hash(floor(dir * 260.0)));
            col += vec3(0.85, 0.92, 1.0) * star * uNightFactor * smoothstep(0.06, 0.25, dir.y);
          }
          col += vec3(0.75, 0.85, 1.0) * uFlash * 0.65;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(540, 24, 16), skyMat);
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.08, 720);

    this.hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x3b4a33, 0.56);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 1.35);
    this.sunLight.position.set(45, 72, 30);
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 160;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.world = createDoualaWorld(maxAnisotropy);
    this.scene.add(this.world.group);

    this.moto = createMotoWewa(maxAnisotropy);
    const spec = this.getActiveBikeSpec();
    this.moto.setBikeColorScheme(spec.tankColorHex, spec.accentColorHex);

    const startProj = this.world.getGroundInfoAt(0, -6);
    this.roadSampleHint = startProj.sampleIdx;
    this.introParkedPos.copy(this.world.introSpotPos).addScaledVector(startProj.right, -1.6);
    this.introParkedYaw = Math.atan2(-startProj.tangent.x, -startProj.tangent.z);

    this.pos.copy(this.introParkedPos);
    this.yaw = this.introParkedYaw;
    this.moto.root.position.copy(this.pos);
    this.moto.root.rotation.y = this.yaw;
    this.scene.add(this.moto.root);

    this.onFootHuman = createRealisticHuman({
      vest: true,
      helmet: true,
      helmetColor: 0xf8fafc,
      maxAnisotropy,
    });
    this.scene.add(this.onFootHuman.group);

    const ropeGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 8);
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
    this.towRopeMesh = new THREE.Mesh(ropeGeo, ropeMat);
    this.towRopeMesh.visible = false;
    this.scene.add(this.towRopeMesh);

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.24, 0.35, 0.88);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private setupHangoutPose(): void {
    // Player stands talking with friends next to parked moto
    this.pos.copy(this.introParkedPos);
    this.yaw = this.introParkedYaw;
    this.leanAngle = 0.14;
    this.moto.riderHuman.group.visible = false;

    this.playerPos.copy(this.world.introSpotPos);
    const f1 = this.world.introFriends[0];
    this.playerYaw = Math.atan2(
      -(f1.group.position.x - this.playerPos.x),
      -(f1.group.position.z - this.playerPos.z),
    );
    this.onFootHuman.group.position.copy(this.playerPos);
    this.onFootHuman.group.rotation.y = this.playerYaw;
    this.onFootHuman.group.visible = true;
    this.world.introFriends.forEach((f) => (f.group.visible = true));
  }

  private initWeatherParticles(): void {
    const rainCount = 1750;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 56;
      const ry = Math.random() * 26;
      const rz = (Math.random() - 0.5) * 56;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.16;
      this.rainPositions[idx + 4] = ry + 1.15;
      this.rainPositions[idx + 5] = rz - 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.58,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    this.particleSpriteTex = createSoftParticleTexture();

    const splashCount = 220;
    const dustCount = 260;
    this.splashPosArray = new Float32Array(splashCount * 3);
    this.splashColorArray = new Float32Array(splashCount * 3);
    this.dustPosArray = new Float32Array(dustCount * 3);
    this.dustColorArray = new Float32Array(dustCount * 3);

    for (let i = 0; i < splashCount + dustCount; i++) {
      this.splashParticles.push({
        active: false,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        isDust: i >= splashCount,
      });
    }

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.splashPosArray, 3));
    sGeo.setAttribute('color', new THREE.BufferAttribute(this.splashColorArray, 3));
    this.splashPoints = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({
        size: 0.36,
        map: this.particleSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.splashPoints.frustumCulled = false;
    this.scene.add(this.splashPoints);

    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPosArray, 3));
    dGeo.setAttribute('color', new THREE.BufferAttribute(this.dustColorArray, 3));
    this.dustPoints = new THREE.Points(
      dGeo,
      new THREE.PointsMaterial({
        size: 0.85,
        map: this.particleSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.54,
        depthWrite: false,
      }),
    );
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);

    // 3D Instanced Mud Clods flung by tires on rough & muddy Douala sections
    const mudCount = 140;
    const mudGeo = new THREE.DodecahedronGeometry(0.055, 0);
    const mudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.04,
    });
    this.mudChunksMesh = new THREE.InstancedMesh(mudGeo, mudMat, mudCount);
    this.mudChunksMesh.frustumCulled = false;
    this.mudChunksMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    _tmpMat4.makeScale(0, 0, 0);
    for (let i = 0; i < mudCount; i++) {
      this.mudChunks.push({
        active: false,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        scale: 1,
        groundY: 0,
        life: 0,
        maxLife: 0.7,
      });
      this.mudChunksMesh.setMatrixAt(i, _tmpMat4);
      _tmpColor.setHex(i % 2 === 0 ? 0x4a2e1b : 0x5c3a21);
      this.mudChunksMesh.setColorAt(i, _tmpColor);
    }
    this.mudChunksMesh.instanceMatrix.needsUpdate = true;
    if (this.mudChunksMesh.instanceColor) this.mudChunksMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.mudChunksMesh);

    const smokeCount = 64;
    this.smokePosArray = new Float32Array(smokeCount * 3);
    for (let i = 0; i < smokeCount; i++) {
      this.smokeParticles.push({
        active: false,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.65,
        isDust: true,
      });
      this.smokePosArray[i * 3 + 1] = -999;
    }
    const smkGeo = new THREE.BufferGeometry();
    smkGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePosArray, 3));
    this.smokePoints = new THREE.Points(
      smkGeo,
      new THREE.PointsMaterial({
        color: 0xcbd5e1,
        size: 0.42,
        map: this.particleSpriteTex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    this.smokePoints.frustumCulled = false;
    this.scene.add(this.smokePoints);
  }

  private emitExhaustSmoke(origin: THREE.Vector3): void {
    for (let i = 0; i < this.smokeParticles.length; i++) {
      const p = this.smokeParticles[i];
      if (!p.active) {
        p.active = true;
        p.pos.copy(origin);
        p.vel.set(
          Math.sin(this.yaw) * (1.2 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.4,
          0.65 + Math.random() * 0.45,
          Math.cos(this.yaw) * (1.2 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.4,
        );
        p.life = 0;
        p.maxLife = 0.55 + Math.random() * 0.25;
        break;
      }
    }
  }

  private emitParticles(
    origin: THREE.Vector3,
    isDust: boolean,
    count = 4,
    muddySpray = false,
    backwardSpeed = 0,
  ): void {
    let spawned = 0;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    let sIdx = 0;
    let dIdx = 0;

    for (let i = 0; i < this.splashParticles.length; i++) {
      const p = this.splashParticles[i];
      if (!p.active && p.isDust === isDust && spawned < count) {
        p.active = true;
        p.pos.set(
          origin.x + (Math.random() - 0.5) * 0.24,
          origin.y + (isDust ? 0.12 : 0.16),
          origin.z + (Math.random() - 0.5) * 0.24,
        );

        if (isDust) {
          const backPush = backwardSpeed * (0.18 + Math.random() * 0.14);
          p.vel.set(
            sinY * backPush + (Math.random() - 0.5) * 2.2,
            1.1 + Math.random() * 1.4,
            cosY * backPush + (Math.random() - 0.5) * 2.2,
          );
          p.maxLife = 0.72 + Math.random() * 0.35;
          // Rich Cameroon laterite dust palette
          const shade = 0.82 + Math.random() * 0.28;
          this.dustColorArray[dIdx * 3] = Math.min(1, 0.72 * shade);
          this.dustColorArray[dIdx * 3 + 1] = Math.min(1, 0.49 * shade);
          this.dustColorArray[dIdx * 3 + 2] = Math.min(1, 0.31 * shade);
        } else {
          const backPush = backwardSpeed * (0.28 + Math.random() * 0.18);
          p.vel.set(
            sinY * backPush + (Math.random() - 0.5) * 3.1,
            1.8 + Math.random() * 2.8,
            cosY * backPush + (Math.random() - 0.5) * 3.1,
          );
          p.maxLife = 0.44 + Math.random() * 0.18;
          if (muddySpray) {
            const shade = 0.75 + Math.random() * 0.35;
            this.splashColorArray[sIdx * 3] = 0.44 * shade;
            this.splashColorArray[sIdx * 3 + 1] = 0.30 * shade;
            this.splashColorArray[sIdx * 3 + 2] = 0.18 * shade;
          } else {
            this.splashColorArray[sIdx * 3] = 0.86;
            this.splashColorArray[sIdx * 3 + 1] = 0.94;
            this.splashColorArray[sIdx * 3 + 2] = 0.99;
          }
        }
        p.life = 0;
        spawned++;
      }

      if (p.isDust) dIdx++;
      else sIdx++;
    }

    if (isDust) {
      this.dustPoints.geometry.attributes.color.needsUpdate = true;
    } else {
      this.splashPoints.geometry.attributes.color.needsUpdate = true;
    }
  }

  private emitMudChunks(origin: THREE.Vector3, groundY: number, speed: number, count = 3): void {
    let spawned = 0;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const kickSpeed = Math.max(2.5, speed * 0.55);

    for (let i = 0; i < this.mudChunks.length && spawned < count; i++) {
      const m = this.mudChunks[i];
      if (!m.active) {
        m.active = true;
        m.pos.set(
          origin.x + (Math.random() - 0.5) * 0.16,
          groundY + 0.14,
          origin.z + (Math.random() - 0.5) * 0.16,
        );
        m.vel.set(
          sinY * kickSpeed * (0.7 + Math.random() * 0.6) + (Math.random() - 0.5) * 2.1,
          2.2 + Math.random() * Math.min(3.8, kickSpeed * 0.45),
          cosY * kickSpeed * (0.7 + Math.random() * 0.6) + (Math.random() - 0.5) * 2.1,
        );
        m.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        m.rotVel.set(
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18,
        );
        m.scale = 0.55 + Math.random() * 0.95;
        m.groundY = groundY;
        m.life = 0;
        m.maxLife = 0.55 + Math.random() * 0.35;
        spawned++;
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('deviceorientation', this.onDeviceOrientation);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (!this.gyroTiltEnabled || e.gamma === null) return;
    const normalized = THREE.MathUtils.clamp(-e.gamma / 38, -1, 1);
    this.gyroSteerValue = Math.abs(normalized) < 0.08 ? 0 : normalized;
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebGLContextLost(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onWebGLContextLost(false);
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (document.activeElement?.tagName === 'INPUT') return;
    this.audio.init();
    this.keys[e.code] = true;

    if (this.cinematicMode === 'playing') {
      if (e.code === 'Space' || e.code === 'Enter') this.skipCinematic();
      return;
    }

    if (this.eventCinematic && (e.code === 'Space' || e.code === 'Enter')) {
      this.skipEventCinematic();
      return;
    }

    if (this.brawlState?.active) {
      if (e.code === 'KeyJ' || e.code === 'Space') this.brawlAttack();
      else if (e.code === 'KeyL') this.brawlHeavyAttack();
      else if (e.code === 'KeyK') this.brawlSetBlocking(true);
      return;
    }

    if (e.code === 'KeyC') this.cycleCamera();
    else if (e.code === 'KeyF') this.toggleOnFoot();
    else if (e.code === 'KeyL') this.toggleHeadlights();
    else if (e.code === 'KeyZ') this.toggleBlinker('left');
    else if (e.code === 'KeyX') this.toggleBlinker('right');
    else if (e.code === 'KeyE') this.shiftGear(1);
    else if (e.code === 'KeyQ') this.shiftGear(-1);
    else if (e.code === 'KeyH') this.inputs.horn = true;
    else if (e.code === 'KeyR') this.resetToRoad();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (e.code === 'KeyH') this.inputs.horn = false;
    if (e.code === 'KeyK' && this.brawlState?.active) this.brawlSetBlocking(false);
  };

  // Public Controls API
  public startAdventure(playerName: string): void {
    this.playerName = playerName.trim() || 'Motoman';
    this.audio.init();
    this.setupHangoutPose();
    this.cinematicMode = 'playing';
    this.cinematicTimer = 0;
  }

  public skipCinematic(): void {
    if (this.cinematicMode === 'none') return;
    this.cinematicMode = 'none';
    this.onFootHuman.group.visible = false;
    this.isOnFoot = false;
    this.leanAngle = 0;
    this.speedMs = 0;

    const proj = this.world.getGroundInfoAt(0, -6);
    this.roadSampleHint = proj.sampleIdx;
    this.pos.copy(proj.closestPos).addScaledVector(proj.right, 2.4);
    this.pos.y = proj.y;
    this.yaw = Math.atan2(-proj.tangent.x, -proj.tangent.z);
    this.moto.root.position.copy(this.pos);
    this.moto.root.rotation.y = this.yaw;
    this.camInitialized = false;
    this.callbacks.onEventToast(`À vous les commandes, ${this.playerName} !`);
  }

  public selectBikeModel(bikeId: BikeModelId, newMoneyFcfa?: number): void {
    this.selectedBikeId = bikeId;
    if (typeof newMoneyFcfa === 'number') this.moneyFcfa = newMoneyFcfa;
    const spec = this.getActiveBikeSpec();
    this.moto.setBikeColorScheme(spec.tankColorHex, spec.accentColorHex);
  }

  public setRadioEnabled(enabled: boolean): void {
    this.radioPlaying = enabled;
    this.audio.setRadioEnabled(enabled);
  }

  public unlockAudio(): void {
    this.audio.init();
  }

  public setTouchInput(partial: Partial<ControlInputs>): void {
    this.audio.init();
    Object.assign(this.inputs, partial);
  }

  public setSteeringSensitivity(val: number): void {
    this.steeringSensitivity = THREE.MathUtils.clamp(val, 0.08, 0.7);
  }

  public setScreenTiltEnabled(enabled: boolean): void {
    this.screenTiltEnabled = enabled;
  }

  public setGyroTiltEnabled(enabled: boolean): void {
    this.gyroTiltEnabled = enabled;
    if (!enabled) this.gyroSteerValue = 0;
  }

  public setGraphicsModEnabled(enabled: boolean): void {
    this.graphicsModEnabled = enabled;
    if (this.renderer) {
      this.renderer.toneMappingExposure = enabled ? 0.94 : 0.88;
    }
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    if (!this.renderer) return;
    if (this.isSoftwareGl || quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
    }
  }

  public toggleOnFoot(): void {
    if (this.cinematicMode !== 'none' || this.brawlState?.active) return;
    this.audio.init();
    if (this.repairingTimer > 0) {
      this.callbacks.onEventToast('Réparation en cours...');
      return;
    }

    if (!this.isOnFoot) {
      if (Math.abs(this.speedMs) > 2.8) {
        this.callbacks.onEventToast('Ralentissez avant de descendre de la moto !');
        return;
      }
      this.isOnFoot = true;
      this.speedMs = 0;
      this.leanAngle = 0.14;
      this.moto.riderHuman.group.visible = false;

      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      this.playerPos.set(this.pos.x - rx * 0.95, this.pos.y, this.pos.z - rz * 0.95);
      this.playerYaw = this.yaw;
      this.onFootHuman.group.position.copy(this.playerPos);
      this.onFootHuman.group.rotation.y = this.playerYaw;
      resetHumanPose(this.onFootHuman);
      this.onFootHuman.group.visible = true;
      this.camInitialized = false;
      this.callbacks.onEventToast('Vous êtes descendu(e) de la moto.');
    } else {
      if (this.playerPos.distanceTo(this.pos) > 3.8) {
        this.callbacks.onEventToast('Rapprochez-vous de votre moto pour remonter !');
        return;
      }
      this.isOnFoot = false;
      this.onFootHuman.group.visible = false;
      this.leanAngle = 0;
      this.camInitialized = false;
      this.callbacks.onEventToast('Vous êtes remonté(e) sur la moto.');
    }
  }

  // Optional Client Negotiation & Refusal API
  public acceptOffer(): void {
    if (!this.pendingOffer) return;
    const off = this.pendingOffer;
    const tpl = this.waitingTemplate;
    this.activeMission = {
      id: off.id,
      passengerName: off.passengerName,
      profile: off.profile,
      dialogue: tpl.dialogue,
      pickupStop: off.pickupStop,
      dropoffStop: off.dropoffStop,
      fareFcfa: off.proposedFcfa,
      distanceMeters: off.distanceMeters,
      status: 'boarding',
    };
    this.boardingWalkPhase = 0;
    this.pendingOffer = null;
    this.moto.setPassengerAppearance(tpl.isFemale, tpl.isStudent);
    this.callbacks.onEventToast(`${off.passengerName} accepte (${off.proposedFcfa} FCFA) et monte !`);
  }

  public negotiateOffer(): void {
    if (!this.pendingOffer) return;
    const off = this.pendingOffer;
    off.negotiationRound++;

    if (off.negotiationRound === 1) {
      const targetPrice = off.proposedFcfa + 150;
      const roll = Math.random();
      if (roll < 0.62) {
        off.proposedFcfa = targetPrice;
        off.isRude = false;
        off.canFight = false;
        off.message = `« D’accord ${this.playerName}, va pour ${targetPrice} FCFA, on démarre ! »`;
      } else if (roll < 0.84) {
        off.proposedFcfa = off.proposedFcfa + 100;
        off.message = `« Patron fais un effort, je peux monter jusqu’à ${off.proposedFcfa} FCFA max. »`;
      } else {
        off.isRude = true;
        off.canFight = true;
        off.message = `« Tu veux me voler ou quoi ? C’est ${off.proposedFcfa} F rien d’autre, petit motoman ! »`;
      }
    } else if (off.negotiationRound === 2) {
      const roll = Math.random();
      if (roll < 0.45 && !off.isRude) {
        off.proposedFcfa += 50;
        off.message = `« Bon dernier prix ${off.proposedFcfa} FCFA, je suis pressé(e) ! »`;
      } else {
        off.isRude = true;
        off.canFight = true;
        off.message = `« Eh laisse-moi tranquille ! Tu cherches la bagarre ou quoi ? »`;
      }
    } else {
      off.isRude = true;
      off.canFight = true;
      off.message = `« Dégage d’ici avec ta vieille moto, je ne monte plus avec toi ! »`;
    }
  }

  public refuseOffer(): void {
    if (!this.pendingOffer) return;
    this.pendingOffer = null;
    this.offerCooldown = 4.0;
    this.spawnNextWaitingClient();
    this.callbacks.onEventToast('Course refusée — Vous êtes libre.');
  }

  // Street Brawl Combat API
  public startBrawl(): void {
    if (!this.pendingOffer || !this.pendingOffer.canFight) return;
    const sv = this.world.stops[this.waitingStopIdx];
    if (!sv) return;

    const off = this.pendingOffer;
    this.pendingOffer = null;

    if (!this.isOnFoot) {
      this.isOnFoot = true;
      this.speedMs = 0;
      this.leanAngle = 0.14;
      this.moto.riderHuman.group.visible = false;
      this.onFootHuman.group.visible = true;
    }

    sv.waitingHuman.group.visible = true;
    sv.waitingHuman.group.position.copy(sv.pos);
    this.playerPos.copy(sv.pos).addScaledVector(
      new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)),
      -1.35,
    );
    this.playerPos.y = sv.pos.y;

    this.brawlStopVisual = sv;
    this.heavyCooldown = 0;
    this.brawlCombo = 0;
    this.brawlState = {
      active: true,
      opponentName: off.passengerName,
      playerHp: 100,
      opponentHp: 100,
      lastActionText: `${off.passengerName} vous provoque ! Frappe (J), Coup Puissant (L) ou Parade (K) !`,
      playerBlocking: false,
      comboCount: 0,
      heavyReady: true,
    };
    this.playerPunchTimer = 0;
    this.oppPunchTimer = 0;
    this.oppAttackCooldown = 1.4;
    this.playerStaggerTimer = 0;
    this.oppStaggerTimer = 0;
    this.koShowTimer = 0;
    this.camInitialized = false;
  }

  public brawlAttack(): void {
    if (!this.brawlState || !this.brawlState.active || this.playerPunchTimer > 0) return;
    this.playerPunchTimer = 0.34;
    this.brawlState.playerBlocking = false;
    this.brawlCombo++;
    this.brawlState.comboCount = this.brawlCombo;
    const energyBonus = this.energy > 55 ? 4 : 0;
    const dmg = 17 + Math.min(8, this.brawlCombo * 2) + energyBonus + Math.floor(Math.random() * 6);
    this.brawlState.opponentHp = Math.max(0, this.brawlState.opponentHp - dmg);
    this.oppStaggerTimer = 0.28;
    this.audio.playPunchImpact(false);
    this.brawlState.lastActionText = `Direct rapide x${this.brawlCombo} sur ${this.brawlState.opponentName} (-${dmg} PV) !`;

    if (this.brawlState.opponentHp <= 0) {
      this.koShowTimer = 1.6;
      this.audio.playBrawlKo();
      if (this.brawlStopVisual) {
        poseHumanKnockedOut(this.brawlStopVisual.waitingHuman);
      }
      this.triggerEventCinematic(
        'ko',
        'K.O. à Douala !',
        `${this.playerName} remporte le duel de rue (+200 FCFA) !`,
        2.6,
      );
      this.brawlState.lastActionText = `${this.brawlState.opponentName} est K.O. ! Respect +200 FCFA !`;
    }
  }

  public brawlHeavyAttack(): void {
    if (!this.brawlState || !this.brawlState.active || this.playerPunchTimer > 0 || this.heavyCooldown > 0) return;
    this.playerPunchTimer = 0.44;
    this.heavyCooldown = 3.5;
    this.brawlState.heavyReady = false;
    this.brawlState.playerBlocking = false;
    this.brawlCombo += 2;
    this.brawlState.comboCount = this.brawlCombo;
    const dmg = 34 + Math.floor(Math.random() * 9);
    this.brawlState.opponentHp = Math.max(0, this.brawlState.opponentHp - dmg);
    this.oppStaggerTimer = 0.45;
    this.oppAttackCooldown = Math.max(this.oppAttackCooldown, 0.9);
    this.audio.playPunchImpact(false);
    this.brawlState.lastActionText = `Coup Puissant dévastateur sur ${this.brawlState.opponentName} (-${dmg} PV) !`;

    if (this.brawlState.opponentHp <= 0) {
      this.koShowTimer = 1.6;
      this.audio.playBrawlKo();
      if (this.brawlStopVisual) {
        poseHumanKnockedOut(this.brawlStopVisual.waitingHuman);
      }
      this.triggerEventCinematic(
        'ko',
        'K.O. Spectaculaire !',
        `${this.brawlState.opponentName} s’écroule devant le quartier !`,
        2.6,
      );
      this.brawlState.lastActionText = `${this.brawlState.opponentName} est K.O. ! Respect +200 FCFA !`;
    }
  }

  public brawlSetBlocking(blocking: boolean): void {
    if (!this.brawlState || !this.brawlState.active) return;
    this.brawlState.playerBlocking = blocking;
    if (blocking) this.brawlState.lastActionText = 'Garde levée !';
  }

  public getRoadOutline(): Array<{ x: number; z: number }> {
    return this.world.roadOutline;
  }

  public buyFood(kind: 'beignets' | 'braise' | 'jus'): void {
    this.audio.init();
    const menu = {
      beignets: { label: 'Beignets-Haricot', price: 200, energyGain: 48 },
      braise: { label: 'Poisson Braisé', price: 500, energyGain: 85 },
      jus: { label: 'Jus de Foléré', price: 150, energyGain: 32 },
    }[kind];
    if (this.moneyFcfa < menu.price) {
      this.callbacks.onEventToast(`Pas assez de FCFA (${menu.price} F requis).`);
      return;
    }
    this.moneyFcfa -= menu.price;
    this.energy = Math.min(100, this.energy + menu.energyGain);
    this.audio.playFoodRefresh();
    this.callbacks.onEventToast(`${menu.label} dégusté ! Énergie à ${Math.round(this.energy)}%`);
  }

  public washBike(): void {
    this.audio.init();
    if (this.dirtLevel < 4) {
      this.callbacks.onEventToast('Votre moto est déjà propre !');
      return;
    }
    if (this.moneyFcfa < 250) {
      this.callbacks.onEventToast('Pas assez de FCFA (250 F requis pour le lavage).');
      return;
    }
    this.moneyFcfa -= 250;
    this.dirtLevel = 0;
    this.audio.playCarWashSpray();
    this.emitParticles(this.pos, false, 18);
    this.triggerEventCinematic(
      'wash',
      'Laverie Haute Pression Douala',
      'Le jet haute pression remet la moto à neuf !',
      3.1,
    );
    this.callbacks.onEventToast('Moto lavée à neuf à la Laverie Douala !');
  }

  public depositMomo(amount: number): void {
    this.audio.init();
    const dep = Math.min(this.moneyFcfa, Math.max(0, Math.round(amount)));
    if (dep <= 0) {
      this.callbacks.onEventToast('Aucun FCFA en poche à déposer.');
      return;
    }
    this.moneyFcfa -= dep;
    this.momoBalanceFcfa += dep;
    this.audio.playCashChime();
    this.callbacks.onEventToast(`Dépôt Mobile Money confirmé : +${dep} FCFA sécurisés !`);
  }

  public withdrawMomo(amount: number): void {
    this.audio.init();
    const wit = Math.min(this.momoBalanceFcfa, Math.max(0, Math.round(amount)));
    if (wit <= 0) {
      this.callbacks.onEventToast('Solde Mobile Money insuffisant.');
      return;
    }
    this.momoBalanceFcfa -= wit;
    this.moneyFcfa += wit;
    this.audio.playCashChime();
    this.callbacks.onEventToast(`Retrait Mobile Money : +${wit} FCFA en caisse !`);
  }

  public buyMarketService(kind: 'tuneup' | 'tires'): void {
    this.audio.init();
    if (kind === 'tuneup') {
      if (this.moneyFcfa < 150) {
        this.callbacks.onEventToast('150 FCFA requis pour la révision express.');
        return;
      }
      this.moneyFcfa -= 150;
      this.condition = Math.min(100, this.condition + 24);
      this.audio.playRepairWrench();
      this.callbacks.onEventToast(`Révision rapide au Marché Central ! État : ${Math.round(this.condition)}%`);
    } else {
      if (this.moneyFcfa < 80) {
        this.callbacks.onEventToast('80 FCFA requis pour pneus & huile.');
        return;
      }
      this.moneyFcfa -= 80;
      this.condition = Math.min(100, this.condition + 11);
      this.energy = Math.min(100, this.energy + 12);
      this.audio.playRepairWrench();
      this.callbacks.onEventToast(`Pneus regonflés et chaîne graissée ! État : ${Math.round(this.condition)}%`);
    }
  }

  public startChronoChallenge(): void {
    this.audio.init();
    if (this.chronoChallenge) return;
    const currGround = this.world.getGroundInfoAt(this.pos.x, this.pos.z, this.roadSampleHint);
    let farStops = DOUALA_STOPS.filter((s) => Math.abs(s.u - currGround.u) > 0.30);
    if (farStops.length === 0) farStops = DOUALA_STOPS;
    const targetStop = farStops[Math.floor(Math.random() * farStops.length)];
    const du = (targetStop.u - currGround.u + 1) % 1;
    const distM = Math.max(480, Math.round(Math.min(du, 1 - du) * this.world.roadLength));
    const timeLimit = 58 + Math.round(distM / 22);

    this.chronoChallenge = {
      active: true,
      targetStop,
      timeLeftSec: timeLimit,
      rewardFcfa: 1400,
      distanceMeters: distM,
    };
    this.audio.playGearShift();
    this.callbacks.onEventToast(`Défi Chrono lancé ! Rejoignez ${targetStop.name} en ${timeLimit}s (+1 400 F)`);
  }

  public cancelChronoChallenge(): void {
    if (!this.chronoChallenge) return;
    this.chronoChallenge = null;
    this.callbacks.onEventToast('Défi Chrono annulé.');
  }

  public toggleHeavyRain(): boolean {
    this.audio.init();
    this.isRaining = !this.isRaining;
    this.weatherCycleTimer = this.isRaining ? 55 : 105;
    if (this.isRaining) {
      this.lightningFlash = 0.9;
      this.thunderTimer = 6 + Math.random() * 6;
      this.audio.playThunder();
      this.callbacks.onEventToast('Alerte Orage : Pluie torrentielle sur Douala !');
    } else {
      this.callbacks.onEventToast('Fin de l’averse : Le soleil revient sur Douala.');
    }
    return this.isRaining;
  }

  public triggerEventCinematic(
    kind: 'wouri' | 'fuel' | 'wash' | 'ko',
    title: string,
    subtitle: string,
    duration = 3.4,
  ): void {
    this.eventCinematic = {
      kind,
      title,
      subtitle,
      timer: duration,
      duration,
    };
    this.camInitialized = false;
  }

  public skipEventCinematic(): void {
    if (!this.eventCinematic) return;
    this.eventCinematic = null;
    this.camInitialized = false;
  }

  public startParcelMission(): void {
    this.audio.init();
    if (this.parcelMission) return;
    const currGround = this.world.getGroundInfoAt(this.pos.x, this.pos.z, this.roadSampleHint);
    let bestStop = DOUALA_STOPS[0];
    let farStops = DOUALA_STOPS.filter((s) => Math.abs(s.u - currGround.u) > 0.25);
    if (farStops.length === 0) farStops = DOUALA_STOPS;
    bestStop = farStops[Math.floor(Math.random() * farStops.length)];

    const du = (bestStop.u - currGround.u + 1) % 1;
    const distM = Math.max(350, Math.round(Math.min(du, 1 - du) * this.world.roadLength));
    const rewardFcfa = 900 + Math.round(distM / 150) * 100;
    const timeLeftSec = 70 + Math.round(distM / 18);

    const parcelTitles = [
      'Colis Express Marché Central',
      'Pli Urgent Akwa Business',
      'Livraison Pièces Auto Ndokoti',
      'Enveloppe Express Bonamoussadi',
    ];
    this.parcelMission = {
      id: `parcel-${Date.now()}`,
      title: parcelTitles[Math.floor(Math.random() * parcelTitles.length)],
      pickupName: this.world.getDistrictAtPos(this.pos.x, this.pos.z, currGround.u),
      dropoffStop: bestStop,
      rewardFcfa,
      timeLeftSec,
      distanceMeters: distM,
      status: 'carrying',
    };
    this.audio.playCashChime();
    this.callbacks.onEventToast(
      `Colis Express pris ! Livrez à ${bestStop.name} en ${timeLeftSec}s (+${rewardFcfa} F)`,
    );
  }

  public cancelParcelMission(): void {
    if (!this.parcelMission) return;
    this.parcelMission = null;
    this.callbacks.onEventToast('Livraison de colis annulée.');
  }

  public endBrawl(victory?: boolean): void {
    if (!this.brawlState) return;
    if (this.brawlStopVisual) {
      resetHumanPose(this.brawlStopVisual.waitingHuman);
      this.brawlStopVisual.waitingHuman.group.visible = false;
    }
    resetHumanPose(this.onFootHuman);
    if (victory === true) {
      this.moneyFcfa += 200;
      this.callbacks.onEventToast('Respect gagné à Douala ! +200 FCFA');
    } else if (victory === false) {
      this.moneyFcfa = Math.max(0, this.moneyFcfa - 150);
      this.callbacks.onEventToast('Bagarre perdue... Soins (-150 FCFA)');
    } else {
      this.callbacks.onEventToast('Vous rompez la bagarre.');
    }
    this.brawlState = null;
    this.brawlStopVisual = null;
    this.offerCooldown = 4.5;
    this.spawnNextWaitingClient();
    this.camInitialized = false;
  }

  public helpBrokenMoto(action: 'repair' | 'tow'): void {
    this.audio.init();
    const bm = this.world.brokenMoto;
    if (!bm.active) return;

    const actorPos = this.isOnFoot ? this.playerPos : this.pos;
    const dist = actorPos.distanceTo(bm.pos);

    if (action === 'repair') {
      if (this.brokenMotoState !== 'waiting_help') return;
      if (dist > 8.5) {
        this.callbacks.onEventToast('Approchez-vous de la moto en panne pour réparer.');
        return;
      }
      if (!this.isOnFoot) {
        if (Math.abs(this.speedMs) > 3.2) {
          this.callbacks.onEventToast('Arrêtez-vous pour descendre et réparer le moteur.');
          return;
        }
        this.toggleOnFoot();
      }
      this.brokenMotoState = 'repairing';
      this.repairingTimer = 2.3;
      this.audio.playRepairWrench();
      this.callbacks.onEventToast(`Réparation du moteur de ${bm.driverName}...`);
    } else {
      if (this.brokenMotoState === 'towing') {
        this.brokenMotoState = 'waiting_help';
        this.towRopeMesh.visible = false;
        this.world.brokenMoto.driver.group.visible = true;
        this.callbacks.onEventToast('Remorquage annulé.');
        return;
      }
      if (this.isOnFoot) {
        this.callbacks.onEventToast('Remontez sur votre moto (F) pour remorquer !');
        return;
      }
      if (dist > 9.0) {
        this.callbacks.onEventToast('Approchez votre moto pour attacher le câble.');
        return;
      }
      this.brokenMotoState = 'towing';
      this.world.brokenMoto.driver.group.visible = false;
      this.callbacks.onEventToast(
        'Câble attaché ! Remorquez la moto jusqu’au Garage Moto Express.',
      );
    }
  }

  public setCameraMode(mode: CameraViewMode): void {
    this.cameraMode = mode;
    this.camInitialized = false;
  }

  public cycleCamera(): void {
    const order: CameraViewMode[] = ['cockpit', 'chase', 'low', 'cinematic'];
    const idx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.setCameraMode(order[idx]);
  }

  public setGearMode(mode: GearMode): void {
    this.gearMode = mode;
  }

  public shiftGear(delta: 1 | -1): void {
    if (delta === 1 && this.gear < 5) {
      this.gear++;
      this.audio.playGearShift();
    } else if (delta === -1 && this.gear > -1) {
      if (this.gear === 0 && this.speedMs > 1.5) return;
      this.gear--;
      this.audio.playGearShift();
    }
  }

  public toggleHeadlights(): void {
    this.inputs.headlights = !this.inputs.headlights;
  }

  public toggleBlinker(side: 'left' | 'right'): void {
    if (side === 'left') {
      this.inputs.blinkerLeft = !this.inputs.blinkerLeft;
      if (this.inputs.blinkerLeft) this.inputs.blinkerRight = false;
    } else {
      this.inputs.blinkerRight = !this.inputs.blinkerRight;
      if (this.inputs.blinkerRight) this.inputs.blinkerLeft = false;
    }
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public applyUpgrades(upgrades: BikeUpgrades, newMoneyFcfa: number, newCondition?: number): void {
    this.upgrades = { ...upgrades };
    this.moneyFcfa = newMoneyFcfa;
    if (typeof newCondition === 'number') this.condition = newCondition;
  }

  public resetToRoad(): void {
    if (this.brawlState?.active) this.endBrawl();
    if (this.isOnFoot) {
      this.playerPos.copy(this.pos);
      this.isOnFoot = false;
      this.onFootHuman.group.visible = false;
    }
    const proj = this.world.getGroundInfoAt(this.pos.x, this.pos.z, this.roadSampleHint);
    this.roadSampleHint = proj.sampleIdx;
    this.pos.copy(proj.closestPos).addScaledVector(proj.right, 2.5);
    this.pos.y = proj.y;
    this.yaw = Math.atan2(-proj.tangent.x, -proj.tangent.z);
    this.speedMs = 0;
    this.leanAngle = 0;
    this.steerDamped = 0;
    this.callbacks.onEventToast('Moto replacée sur l’avenue.');
  }

  private spawnNextWaitingClient(preferIdx?: number): void {
    const nextIdx =
      preferIdx !== undefined
        ? preferIdx
        : (this.waitingStopIdx + 1 + Math.floor(Math.random() * (DOUALA_STOPS.length - 1))) %
          DOUALA_STOPS.length;
    this.waitingStopIdx = nextIdx;
    this.waitingTemplate =
      PASSENGER_TEMPLATES[Math.floor(Math.random() * PASSENGER_TEMPLATES.length)];
    this.moto.passengerHuman.group.visible = false;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    this.stepSimulation(dt);
    this.skyDome.position.copy(this.camera.position);

    const useMod =
      !this.isSoftwareGl &&
      this.graphicsModEnabled &&
      this.graphicsQuality !== 'low' &&
      this.composer !== null;
    if (useMod && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateDayNightAndWeather(dt: number): { isNight: boolean } {
    this.timeOfDayHours = (this.timeOfDayHours + dt / 75) % 24;
    const h = this.timeOfDayHours;

    this.weatherCycleTimer -= dt;
    if (this.weatherCycleTimer <= 0) {
      this.isRaining = !this.isRaining;
      this.weatherCycleTimer = this.isRaining
        ? 45 + Math.random() * 20
        : 95 + Math.random() * 45;
      this.callbacks.onEventToast(
        this.isRaining
          ? 'Orage tropical : Une pluie forte s’abat sur Douala !'
          : 'La pluie s’arrête, le ciel se dégage.',
      );
    }

    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, this.isRaining ? 1 : 0, 1.1, dt);
    this.audio.updateRainAmbience(this.rainIntensity);

    const isNight = h < 5.7 || h > 19.0;
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    _sunDirVec.set(sunX * 0.75, Math.max(-0.2, sunY), 0.35).normalize();

    let nightFactor = 0;
    let sunIntensity = 1.0;

    if (sunY > 0.25) {
      _skyCurr.copy(_skyDay);
      _skyTopColor.copy(_skyTop);
      this.sunLight.intensity = 1.35 * Math.min(1, sunY * 1.2) * (1 - this.rainIntensity * 0.48);
      this.sunLight.color.setHex(0xfff4dc);
      this.hemiLight.intensity = 0.56 - this.rainIntensity * 0.14;
      sunIntensity = 1.0 - this.rainIntensity * 0.88;
    } else if (sunY > -0.15) {
      const t = (sunY + 0.15) / 0.4;
      _skyCurr.lerpColors(_skySunset, _skyDay, t);
      _skyTopColor.lerpColors(_skyTopSunset, _skyTop, t);
      this.sunLight.intensity = (0.45 + t * 0.72) * (1 - this.rainIntensity * 0.45);
      this.sunLight.color.setHex(0xfb923c);
      this.hemiLight.intensity = 0.35 + t * 0.20;
      sunIntensity = 0.7 * (1 - this.rainIntensity * 0.88);
      nightFactor = (1 - t) * 0.4;
    } else {
      _skyCurr.copy(_skyNight);
      _skyTopColor.copy(_skyTopNight);
      this.sunLight.intensity = 0.12;
      this.sunLight.color.setHex(0x64748b);
      this.hemiLight.intensity = 0.22;
      sunIntensity = 0.0;
      nightFactor = 1.0 - this.rainIntensity * 0.75;
    }

    if (this.rainIntensity > 0.04) {
      _skyCurr.lerp(_skyRain, this.rainIntensity * 0.78);
      _skyTopColor.lerp(_skyTopRain, this.rainIntensity * 0.82);
      this.thunderTimer -= dt;
      if (this.isRaining && this.rainIntensity > 0.55 && this.thunderTimer <= 0) {
        this.thunderTimer = 8 + Math.random() * 11;
        this.lightningFlash = 1.0;
        this.audio.playThunder();
      }
    }
    this.lightningFlash = THREE.MathUtils.damp(this.lightningFlash, 0, 7.5, dt);

    this.skyUniforms.uTopColor.value.copy(_skyTopColor);
    this.skyUniforms.uHorizonColor.value.copy(_skyCurr);
    this.skyUniforms.uSunDir.value.copy(_sunDirVec);
    this.skyUniforms.uSunIntensity.value = sunIntensity;
    this.skyUniforms.uNightFactor.value = Math.max(0, nightFactor);
    this.skyUniforms.uFlash.value = this.lightningFlash;

    (this.scene.background as THREE.Color).copy(_skyCurr);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyCurr);
      this.scene.fog.density = 0.002 + this.rainIntensity * 0.0032;
    }

    const focusPos = this.isOnFoot || this.cinematicMode !== 'none' ? this.playerPos : this.pos;
    this.rainLines.visible = this.rainIntensity > 0.04;
    if (this.rainLines.visible) {
      const fallY = 44 * dt;
      const windX = -5.5 * dt;
      const windZ = -2.4 * dt;
      for (let i = 0; i < this.rainPositions.length; i += 6) {
        this.rainPositions[i] += windX;
        this.rainPositions[i + 1] -= fallY;
        this.rainPositions[i + 2] += windZ;
        this.rainPositions[i + 3] += windX;
        this.rainPositions[i + 4] -= fallY;
        this.rainPositions[i + 5] += windZ;

        if (this.rainPositions[i + 1] < focusPos.y - 1.5) {
          const rx = focusPos.x + (Math.random() - 0.5) * 52;
          const ry = focusPos.y + 18 + Math.random() * 10;
          const rz = focusPos.z + (Math.random() - 0.5) * 52;
          this.rainPositions[i] = rx;
          this.rainPositions[i + 1] = ry;
          this.rainPositions[i + 2] = rz;
          this.rainPositions[i + 3] = rx - 0.18;
          this.rainPositions[i + 4] = ry + 1.25;
          this.rainPositions[i + 5] = rz - 0.09;
        }
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;

      this.rainSplashTimer -= dt;
      if (this.rainIntensity > 0.4 && this.rainSplashTimer <= 0) {
        this.rainSplashTimer = 0.045;
        _worldAnchor.set(
          focusPos.x + (Math.random() - 0.5) * 14,
          focusPos.y,
          focusPos.z + (Math.random() - 0.5) * 14,
        );
        this.emitParticles(_worldAnchor, false, 2);
      }
    }

    const targetWater = this.isRaining ? 0.88 + Math.sin(this.elapsed * 0.9) * 0.10 : 0;
    this.screenWaterLevel = THREE.MathUtils.damp(this.screenWaterLevel, targetWater, 1.8, dt);

    return { isNight };
  }

  private updateParticles(dt: number): void {
    let sIdx = 0;
    let dIdx = 0;
    for (let i = 0; i < this.splashParticles.length; i++) {
      const p = this.splashParticles[i];
      if (p.active) {
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          p.pos.set(0, -999, 0);
        } else {
          if (p.isDust) {
            p.vel.x *= Math.max(0, 1 - 1.6 * dt);
            p.vel.z *= Math.max(0, 1 - 1.6 * dt);
            p.vel.y = Math.max(-0.4, p.vel.y - 1.4 * dt);
          } else {
            p.vel.y -= 12.2 * dt;
          }
          p.pos.addScaledVector(p.vel, dt);
        }
      }
      if (p.isDust) {
        this.dustPosArray[dIdx * 3] = p.pos.x;
        this.dustPosArray[dIdx * 3 + 1] = p.pos.y;
        this.dustPosArray[dIdx * 3 + 2] = p.pos.z;
        dIdx++;
      } else {
        this.splashPosArray[sIdx * 3] = p.pos.x;
        this.splashPosArray[sIdx * 3 + 1] = p.pos.y;
        this.splashPosArray[sIdx * 3 + 2] = p.pos.z;
        sIdx++;
      }
    }
    this.splashPoints.geometry.attributes.position.needsUpdate = true;
    this.dustPoints.geometry.attributes.position.needsUpdate = true;

    let mudDirty = false;
    for (let i = 0; i < this.mudChunks.length; i++) {
      const m = this.mudChunks[i];
      if (!m.active) continue;
      mudDirty = true;
      m.life += dt;
      if (m.life >= m.maxLife) {
        m.active = false;
        _tmpMat4.makeScale(0, 0, 0);
        this.mudChunksMesh.setMatrixAt(i, _tmpMat4);
        continue;
      }

      m.vel.y -= 15.0 * dt;
      m.pos.addScaledVector(m.vel, dt);
      m.rot.addScaledVector(m.rotVel, dt);

      if (m.pos.y < m.groundY + 0.03) {
        m.pos.y = m.groundY + 0.03;
        m.vel.y = Math.abs(m.vel.y) * 0.25;
        m.vel.x *= 0.45;
        m.vel.z *= 0.45;
      }

      const fade = Math.max(0.05, 1 - (m.life / m.maxLife) * 0.65);
      _tmpEuler.set(m.rot.x, m.rot.y, m.rot.z);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.setScalar(m.scale * fade);
      _tmpMat4.compose(m.pos, _tmpQuat, _tmpScale);
      this.mudChunksMesh.setMatrixAt(i, _tmpMat4);
    }
    if (mudDirty) {
      this.mudChunksMesh.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < this.smokeParticles.length; i++) {
      const smk = this.smokeParticles[i];
      if (smk.active) {
        smk.life += dt;
        if (smk.life >= smk.maxLife) {
          smk.active = false;
          smk.pos.set(0, -999, 0);
        } else {
          smk.pos.addScaledVector(smk.vel, dt);
        }
      }
      this.smokePosArray[i * 3] = smk.pos.x;
      this.smokePosArray[i * 3 + 1] = smk.pos.y;
      this.smokePosArray[i * 3 + 2] = smk.pos.z;
    }
    this.smokePoints.geometry.attributes.position.needsUpdate = true;
  }

  private stepIntroCinematic(dt: number, isNight: boolean): void {
    const friends = this.world.introFriends;
    if (this.cinematicMode === 'splash_idle') {
      animateHumanTalkGesture(this.onFootHuman, this.elapsed * 2.4);
      friends.forEach((f, idx) => animateHumanTalkGesture(f, this.elapsed * 2.2 + idx * 1.6));
      this.moto.root.position.copy(this.pos);
      this.moto.root.rotation.y = this.yaw;
      this.moto.leanGroup.rotation.z = 0.14;

      const orbitA = this.elapsed * 0.25;
      _worldAnchor.set(
        this.world.introSpotPos.x + Math.sin(orbitA) * 4.5,
        this.world.introSpotPos.y + 2.3,
        this.world.introSpotPos.z + Math.cos(orbitA) * 4.5,
      );
      this.camera.position.copy(_worldAnchor);
      this.camera.lookAt(
        this.world.introSpotPos.x - 0.5,
        this.world.introSpotPos.y + 1.2,
        this.world.introSpotPos.z,
      );
      this.audio.updateEngine(1450, 0, false, true);
      return;
    }

    // Playing 8.5s Intro Story: Chat with friends -> Walk to moto -> Ride onto Douala avenue!
    this.cinematicTimer += dt;
    const t = this.cinematicTimer;

    let speaker = '';
    let subtitle = '';
    if (t < 2.6) {
      speaker = 'Kévin (Ami)';
      subtitle = `« Eh ${this.playerName} ! Les clients attendent déjà à Bonamoussadi, va chercher le pain aujourd’hui ! »`;
      animateHumanTalkGesture(friends[0], this.elapsed * 3.1);
      animateHumanTalkGesture(friends[1], this.elapsed * 2.1 + 1.2);
      resetHumanPose(this.onFootHuman);
      this.onFootHuman.headGroup.rotation.y = Math.sin(this.elapsed * 2) * 0.12;

      _camPos.set(
        this.world.introSpotPos.x - 2.6,
        this.world.introSpotPos.y + 1.9,
        this.world.introSpotPos.z + 2.6,
      );
      this.camera.position.lerp(_camPos, Math.min(1, 4 * dt));
      this.camera.lookAt(
        friends[0].group.position.x,
        friends[0].group.position.y + 1.4,
        friends[0].group.position.z,
      );
      this.audio.updateEngine(1450, 0, false, true);
    } else if (t < 5.0) {
      speaker = this.playerName;
      subtitle = '« T’inquiète mon gars, ma moto est prête. Je vais gérer Douala ! »';
      animateHumanTalkGesture(this.onFootHuman, this.elapsed * 3.2);
      resetHumanPose(friends[0]);
      animateHumanTalkGesture(friends[1], this.elapsed * 1.9);

      _camPos.set(
        this.world.introSpotPos.x + 2.3,
        this.world.introSpotPos.y + 1.85,
        this.world.introSpotPos.z - 2.4,
      );
      this.camera.position.lerp(_camPos, Math.min(1, 4 * dt));
      this.camera.lookAt(
        this.onFootHuman.group.position.x,
        this.onFootHuman.group.position.y + 1.45,
        this.onFootHuman.group.position.z,
      );
      this.audio.updateEngine(1450, 0, false, true);
    } else if (t < 6.8) {
      speaker = this.playerName;
      subtitle = 'Démarrage de la moto...';
      friends.forEach((f) => {
        resetHumanPose(f);
        f.rightArmPivot.rotation.x = 2.4 + Math.sin(this.elapsed * 6) * 0.35;
      });
      const walkProg = (t - 5.0) / 1.8;
      this.playerPos.lerpVectors(this.world.introSpotPos, this.introParkedPos, walkProg);
      const dx = this.introParkedPos.x - this.world.introSpotPos.x;
      const dz = this.introParkedPos.z - this.world.introSpotPos.z;
      this.onFootHuman.group.position.copy(this.playerPos);
      this.onFootHuman.group.rotation.y = Math.atan2(-dx, -dz);
      animateHumanWalk(this.onFootHuman, walkProg * 9, 0.36);

      _camPos.set(this.pos.x + 3.2, this.pos.y + 2.0, this.pos.z + 3.2);
      this.camera.position.lerp(_camPos, Math.min(1, 4 * dt));
      this.camera.lookAt(this.pos.x, this.pos.y + 1.1, this.pos.z);
      this.audio.updateEngine(2100, 0.2, false, true);
    } else if (t < 8.6) {
      speaker = 'Départ';
      subtitle = `Bonne route ${this.playerName} !`;
      this.onFootHuman.group.visible = false;
      this.moto.riderHuman.group.visible = true;
      this.leanAngle = THREE.MathUtils.damp(this.leanAngle, 0, 8, dt);

      const proj = this.world.getGroundInfoAt(0, -6);
      const targetPos = proj.closestPos.clone().addScaledVector(proj.right, 2.4);
      this.pos.lerp(targetPos, Math.min(1, 2.8 * dt));
      this.pos.y = proj.y;
      this.yaw = Math.atan2(-proj.tangent.x, -proj.tangent.z);
      this.moto.root.position.copy(this.pos);
      this.moto.root.rotation.y = this.yaw;
      this.moto.leanGroup.rotation.z = this.leanAngle;
      this.moto.frontWheel.rotation.x -= 4 * dt;
      this.moto.rearWheel.rotation.x -= 4 * dt;
      this.audio.updateEngine(4200, 0.45, false, false);

      this.moto.chaseAnchor.getWorldPosition(_worldAnchor);
      this.camera.position.lerp(_worldAnchor, Math.min(1, 4.5 * dt));
      this.camera.lookAt(this.pos.x, this.pos.y + 1.1, this.pos.z - 3);
    } else {
      this.skipCinematic();
    }

    this.moto.headlightSpot.intensity = this.inputs.headlights ? (isNight ? 8.5 : 1.6) : 0;

    if (this.elapsed - this.lastHudEmit > 0.05) {
      this.lastHudEmit = this.elapsed;
      const introCinematic: IntroCinematicState = {
        active: this.cinematicMode === 'playing',
        speaker,
        subtitle,
        progress: Math.min(1, t / 8.6),
      };
      this.emitTelemetrySnapshot(0, isNight, {
        y: this.pos.y,
        surface: 'asphalt',
        onMainRoad: true,
        u: 0,
        sampleIdx: 0,
        latOffset: 2.4,
        tangent: new THREE.Vector3(0, 0, -1),
        right: new THREE.Vector3(1, 0, 0),
        closestPos: this.pos,
      }, introCinematic);
    }
  }

  private stepSimulation(dt: number): void {
    const { isNight } = this.updateDayNightAndWeather(dt);

    // Update World & Traffic regardless of splash/cinematic so Douala is always alive
    const activeActor = this.isOnFoot || this.cinematicMode !== 'none' ? this.playerPos : this.pos;
    this.world.updateWorld(
      dt,
      this.elapsed,
      isNight,
      this.isRaining,
      activeActor,
      (splashPos) => this.emitParticles(splashPos, false, 4),
      (isBus, dist) => this.audio.playTrafficHorn(isBus, dist),
    );
    this.updateParticles(dt);

    if (this.cinematicMode !== 'none') {
      this.stepIntroCinematic(dt, isNight);
      return;
    }

    const kbThrottle = this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0;
    const kbBrake = this.keys['KeyS'] || this.keys['ArrowDown'] || this.keys['Space'] ? 1 : 0;
    const kbLeft = this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0;
    const kbRight = this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0;
    const hornActive = this.inputs.horn || Boolean(this.keys['KeyH']);

    const rawThrottle = Math.max(this.inputs.throttle, kbThrottle);
    const rawBrake = Math.max(this.inputs.brake, kbBrake);
    const digitalSteer =
      Math.max(this.inputs.steerLeft, kbLeft) - Math.max(this.inputs.steerRight, kbRight);
    const rawSteer = THREE.MathUtils.clamp(
      digitalSteer + this.inputs.analogSteer + this.gyroSteerValue,
      -1,
      1,
    );

    // Handle Street Brawl Combat Frame
    if (this.brawlState?.active && this.brawlStopVisual) {
      const opp = this.brawlStopVisual.waitingHuman;
      const dx = opp.group.position.x - this.playerPos.x;
      const dz = opp.group.position.z - this.playerPos.z;
      this.playerYaw = Math.atan2(-dx, -dz);
      opp.group.rotation.y = Math.atan2(dx, dz);
      this.onFootHuman.group.position.copy(this.playerPos);
      this.onFootHuman.group.rotation.y = this.playerYaw;

      if (this.heavyCooldown > 0) {
        this.heavyCooldown = Math.max(0, this.heavyCooldown - dt);
        this.brawlState.heavyReady = this.heavyCooldown <= 0;
      }

      if (this.koShowTimer > 0) {
        this.koShowTimer -= dt;
        poseHumanKnockedOut(opp);
        resetHumanPose(this.onFootHuman);
        if (this.koShowTimer <= 0) {
          this.endBrawl(true);
          return;
        }
      } else {
        if (this.playerPunchTimer > 0) {
          this.playerPunchTimer -= dt;
          animateHumanPunch(this.onFootHuman, 1 - this.playerPunchTimer / 0.34);
        } else if (this.brawlState.playerBlocking) {
          animateHumanBlock(this.onFootHuman);
        } else if (this.playerStaggerTimer > 0) {
          this.playerStaggerTimer -= dt;
          animateHumanStagger(this.onFootHuman, this.playerStaggerTimer / 0.28);
        } else {
          resetHumanPose(this.onFootHuman);
        }

        if (this.oppStaggerTimer > 0) {
          this.oppStaggerTimer -= dt;
          animateHumanStagger(opp, this.oppStaggerTimer / 0.28);
        } else if (this.oppPunchTimer > 0) {
          this.oppPunchTimer -= dt;
          animateHumanPunch(opp, 1 - this.oppPunchTimer / 0.36);
        } else {
          resetHumanPose(opp);
        }

        this.oppAttackCooldown -= dt;
        if (this.oppAttackCooldown <= 0) {
          this.oppAttackCooldown = 1.35 + Math.random() * 0.65;
          this.oppPunchTimer = 0.36;
          const blocked = this.brawlState.playerBlocking;
          const dmg = blocked ? 3 : 13 + Math.floor(Math.random() * 5);
          this.brawlState.playerHp = Math.max(0, this.brawlState.playerHp - dmg);
          if (!blocked) {
            this.playerStaggerTimer = 0.26;
            this.brawlCombo = 0;
            this.brawlState.comboCount = 0;
          }
          this.audio.playPunchImpact(blocked);
          this.brawlState.lastActionText = blocked
            ? `Coup bloqué ! (-${dmg} PV)`
            : `${this.brawlState.opponentName} vous touche (-${dmg} PV) !`;

          if (this.brawlState.playerHp <= 0) {
            this.endBrawl(false);
            return;
          }
        }
      }

      // Camera frames the 1v1 street brawl from side-angle!
      const sideX = Math.cos(this.playerYaw) * 3.2;
      const sideZ = -Math.sin(this.playerYaw) * 3.2;
      _worldAnchor.set(
        (this.playerPos.x + opp.group.position.x) * 0.5 + sideX,
        this.playerPos.y + 1.85,
        (this.playerPos.z + opp.group.position.z) * 0.5 + sideZ,
      );
      _camTarget.set(
        (this.playerPos.x + opp.group.position.x) * 0.5,
        this.playerPos.y + 1.1,
        (this.playerPos.z + opp.group.position.z) * 0.5,
      );
      this.camera.position.lerp(_worldAnchor, Math.min(1, 7 * dt));
      this.camera.lookAt(_camTarget);
      this.audio.updateEngine(1450, 0, false, true);

      if (this.elapsed - this.lastHudEmit > 0.05) {
        this.lastHudEmit = this.elapsed;
        const gB = this.world.getGroundInfoAt(this.playerPos.x, this.playerPos.z, this.roadSampleHint);
        this.emitTelemetrySnapshot(0, isNight, gB, null);
      }
      return;
    }

    const throttle = this.isOnFoot ? 0 : rawThrottle;
    const brake = this.isOnFoot ? 0 : rawBrake;
    const targetSteer = this.isOnFoot ? 0 : rawSteer;

    // On-Foot Walking Physics
    if (this.isOnFoot) {
      if (this.repairingTimer > 0) {
        const dxB = this.world.brokenMoto.pos.x - this.playerPos.x;
        const dzB = this.world.brokenMoto.pos.z - this.playerPos.z;
        this.playerYaw = Math.atan2(-dxB, -dzB);
        poseHumanRepairing(this.onFootHuman, this.elapsed * 9);
      } else {
        this.playerYaw += rawSteer * 2.4 * dt;
        const walkDir = rawThrottle - rawBrake * 0.7;
        const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) && this.energy > 5 && Math.abs(walkDir) > 0.1;
        const walkSpeed = walkDir * (sprinting ? 5.3 : 3.4);
        if (sprinting) this.energy = Math.max(0, this.energy - 4.5 * dt);
        this.playerPos.x += -Math.sin(this.playerYaw) * walkSpeed * dt;
        this.playerPos.z += -Math.cos(this.playerYaw) * walkSpeed * dt;
        this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -220, 680);
        this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -580, 490);

        const gWalk = this.world.getGroundInfoAt(
          this.playerPos.x,
          this.playerPos.z,
          this.roadSampleHint,
        );
        this.roadSampleHint = gWalk.sampleIdx;
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, gWalk.y, 16, dt);

        if (Math.abs(walkSpeed) > 0.15) {
          this.playerWalkPhase += Math.abs(walkSpeed) * dt * 4.2;
          animateHumanWalk(this.onFootHuman, this.playerWalkPhase, sprinting ? 0.5 : 0.36);
        } else {
          resetHumanPose(this.onFootHuman);
        }
      }
      this.onFootHuman.group.position.copy(this.playerPos);
      this.onFootHuman.group.rotation.y = this.playerYaw;
    }

    const sens = this.steeringSensitivity;
    const steerResponseLambda = 2.0 + sens * 3.5;
    this.steerDamped = THREE.MathUtils.damp(this.steerDamped, targetSteer, steerResponseLambda, dt);

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const gCenter = this.world.getGroundInfoAt(this.pos.x, this.pos.z, this.roadSampleHint);
    const gFront = this.world.getGroundInfoAt(
      this.pos.x - sinY * 0.68,
      this.pos.z - cosY * 0.68,
      this.roadSampleHint,
    );
    const gRear = this.world.getGroundInfoAt(
      this.pos.x + sinY * 0.68,
      this.pos.z + cosY * 0.68,
      this.roadSampleHint,
    );
    this.roadSampleHint = gCenter.sampleIdx;

    const absSpeed = Math.abs(this.speedMs);
    let surfaceGrip = (0.90 + (this.upgrades.tiresLevel - 1) * 0.04) * (1 - this.rainIntensity * 0.14);
    let rollingDrag = 0.014;

    // Dynamic Dust & Mud Projection Under Both Wheels on Rough/Muddy/Off-Road Sections
    this.wheelParticleTimer -= dt;
    const isRoughOrOffRoad =
      gCenter.surface === 'mud' || gCenter.surface === 'hill' || !gCenter.onMainRoad;

    if (!this.isOnFoot && absSpeed > 1.8) {
      this.moto.rearWheel.getWorldPosition(_rearWheelWorld);
      this.moto.frontWheel.getWorldPosition(_frontWheelWorld);
      _rearWheelWorld.y = gRear.y + 0.06;
      _frontWheelWorld.y = gFront.y + 0.06;

      if (isRoughOrOffRoad) {
        rollingDrag = 0.044;
        surfaceGrip *= this.isRaining ? 0.78 : 0.85;
        this.dirtLevel = Math.min(100, this.dirtLevel + (this.isRaining ? 4.2 : 2.6) * dt);

        if (this.wheelParticleTimer <= 0) {
          this.wheelParticleTimer = absSpeed > 10 ? 0.04 : 0.07;
          const intensity = Math.min(4, 1 + Math.floor(absSpeed / 6) + (throttle > 0.55 ? 1 : 0));

          if (this.isRaining) {
            // Wet rough road -> dense mud clods + muddy water spray under rear & front wheels
            this.emitMudChunks(_rearWheelWorld, gRear.y, absSpeed, intensity + 1);
            this.emitMudChunks(_frontWheelWorld, gFront.y, absSpeed * 0.7, Math.max(1, intensity - 1));
            this.emitParticles(_rearWheelWorld, false, intensity + 2, true, absSpeed);
            this.emitParticles(_frontWheelWorld, false, intensity, true, absSpeed * 0.65);
          } else {
            // Dry rough laterite road -> billowing dust plumes + dry dirt clods on wheelspin
            this.emitParticles(_rearWheelWorld, true, intensity + 2, false, absSpeed);
            this.emitParticles(_frontWheelWorld, true, Math.max(1, intensity), false, absSpeed * 0.7);
            if (throttle > 0.35 || absSpeed > 6.5) {
              this.emitMudChunks(_rearWheelWorld, gRear.y, absSpeed * 0.85, Math.max(1, intensity - 1));
            }
          }
        }
      } else if (gCenter.surface === 'puddle') {
        surfaceGrip *= 0.76;
        rollingDrag += 0.032;
        this.dirtLevel = Math.min(100, this.dirtLevel + 4.8 * dt);
        if (absSpeed > 3.2) {
          if (this.wheelParticleTimer <= 0) {
            this.wheelParticleTimer = 0.035;
            this.emitParticles(_rearWheelWorld, false, 4, true, absSpeed);
            this.emitParticles(_frontWheelWorld, false, 3, true, absSpeed * 0.8);
            this.emitMudChunks(_rearWheelWorld, gRear.y, absSpeed, 2);
          }
          this.screenWaterLevel = Math.min(1, this.screenWaterLevel + 0.28 * dt * 8);
          if (this.hazardCooldown <= 0) {
            this.audio.playSplash();
            this.hazardCooldown = 0.6;
          }
        }
      } else if (gCenter.surface === 'bump' && this.hazardCooldown <= 0 && absSpeed > 4.5) {
        this.audio.playSuspensionThud(0.35);
        this.hazardCooldown = 0.7;
        if (absSpeed > 13) {
          this.lastHazardMsg = 'Dos d’âne — Ralentissez !';
          this.hazardTimer = 1.5;
        }
      } else if (this.isRaining && absSpeed > 10 && this.wheelParticleTimer <= 0) {
        this.wheelParticleTimer = 0.06;
        this.emitParticles(_rearWheelWorld, false, 2, false, absSpeed);
        this.dirtLevel = Math.min(100, this.dirtLevel + 0.7 * dt);
      }
    } else if (gCenter.surface === 'mud' || gCenter.surface === 'hill') {
      rollingDrag = 0.042;
      surfaceGrip *= 0.85;
    } else if (gCenter.surface === 'puddle') {
      surfaceGrip *= 0.78;
      rollingDrag += 0.032;
    }

    if (this.hazardCooldown > 0) this.hazardCooldown -= dt;
    if (this.offerCooldown > 0) this.offerCooldown -= dt;
    if (this.policeCooldown > 0) this.policeCooldown -= dt;
    if (this.nearMissCooldown > 0) this.nearMissCooldown -= dt;
    if (this.policeAlertTimer > 0) {
      this.policeAlertTimer -= dt;
      if (this.policeAlertTimer <= 0) this.policeAlert = null;
    }
    if (this.hazardTimer > 0) {
      this.hazardTimer -= dt;
      if (this.hazardTimer <= 0) this.lastHazardMsg = null;
    }
    if (this.speechTimer > 0) {
      this.speechTimer -= dt;
      if (this.speechTimer <= 0) this.clientSpeech = null;
    }

    // Engine & 5-Speed Gearbox (with selected Moto Wewa bike specs!)
    const bikeSpec = this.getActiveBikeSpec();
    const conditionFactor = 0.82 + 0.18 * (this.condition / 100);
    const engineMult =
      (1 + (this.upgrades.engineLevel - 1) * 0.14) * conditionFactor * bikeSpec.speedMult;
    const torqueSpecMult =
      (1 + (this.upgrades.engineLevel - 1) * 0.14) * conditionFactor * bikeSpec.torqueMult;
    const brakeMult = 1 + (this.upgrades.brakesLevel - 1) * 0.18;
    const gearMaxSpeeds = [0, 8.2, 13.8, 19.5, 25.0, 31.2];
    const gearTorques = [0, 6.8, 5.1, 3.9, 3.0, 2.3];

    if (!this.isOnFoot && this.gearMode === 'auto') {
      if (this.speedMs < 0.4 && brake > 0.2 && throttle === 0) {
        this.gear = -1;
      } else if (this.gear <= 0 && throttle > 0.1) {
        this.gear = 1;
      } else if (this.gear >= 1) {
        const upThreshold = gearMaxSpeeds[this.gear] * 0.84 * engineMult;
        const downThreshold = this.gear > 1 ? gearMaxSpeeds[this.gear - 1] * 0.65 * engineMult : 0;
        if (this.gear < 5 && this.speedMs > upThreshold) {
          this.gear++;
          this.audio.playGearShift();
        } else if (this.gear > 1 && this.speedMs < downThreshold) {
          this.gear--;
          this.audio.playGearShift();
        }
      }
    }

    const hasFuel = this.fuel > 0.1;
    let accel = 0;

    if (!this.isOnFoot) {
      if (this.gear === -1) {
        if (brake > 0.1 || throttle > 0.1) {
          accel = -2.4 * Math.max(brake, throttle);
          if (this.speedMs < -2.6) accel = 0;
        }
      } else if (this.gear >= 1 && hasFuel) {
        const maxGSpd = gearMaxSpeeds[this.gear] * engineMult;
        const ratio = Math.min(1, Math.max(0, this.speedMs / maxGSpd));
        const torque = gearTorques[this.gear] * torqueSpecMult * (1.06 - ratio * 0.72);
        if (throttle > 0.02) accel += throttle * torque * surfaceGrip;
        if (throttle < 0.05 && this.speedMs > 0.2) accel -= 0.75 + this.gear * 0.12;
      }
    }

    const roadPitchAngle = Math.atan2(gFront.y - gRear.y, 1.36);
    if (!this.isOnFoot) {
      accel -= Math.sin(roadPitchAngle) * 7.8;
    }

    let brakePitch = 0;
    if (brake > 0.02 && this.gear !== -1) {
      if (this.speedMs > 0.15) {
        accel -= brake * 11.4 * brakeMult * surfaceGrip;
        brakePitch = 0.055 * brake;
      } else {
        this.speedMs = 0;
      }
    } else if (throttle > 0.1 && this.gear >= 1 && this.speedMs < 24) {
      brakePitch = -0.03 * throttle;
    }

    const aeroDrag = 0.004 * this.speedMs * absSpeed;
    accel -= Math.sign(this.speedMs) * (rollingDrag * 9.81 + aeroDrag);

    if (this.isOnFoot) {
      this.speedMs = 0;
    } else {
      this.speedMs += accel * dt;
      if (this.gear !== -1 && this.speedMs < 0 && brake > 0) this.speedMs = 0;
      if (this.speedMs < -2.6) this.speedMs = -2.6;
    }

    if (hasFuel && !this.isOnFoot && (throttle > 0.05 || absSpeed > 0.5)) {
      this.fuel = Math.max(0, this.fuel - (0.011 + throttle * 0.032) * dt);
    }

    const targetTemp = 74 + (this.rpm / 9500) * 22 + throttle * 6;
    this.engineTemp = THREE.MathUtils.damp(this.engineTemp, targetTemp, 0.35, dt);

    if (this.isOnFoot || this.gear <= 0) {
      this.rpm = THREE.MathUtils.damp(this.rpm, 1450 + throttle * 5200, 7, dt);
    } else {
      const maxGSpd = gearMaxSpeeds[this.gear] * engineMult;
      const wheelRpm = 1450 + (Math.max(0, this.speedMs) / maxGSpd) * 7600;
      this.rpm = THREE.MathUtils.clamp(
        THREE.MathUtils.damp(this.rpm, wheelRpm + throttle * 450, 9, dt),
        1300,
        9600,
      );
    }

    if (!this.isOnFoot) {
      const speedFactor = absSpeed < 1.0 ? absSpeed * 0.5 : 1.0;
      const maxYawRate = (0.34 + sens * 0.90) / (1 + 0.048 * absSpeed);
      const yawRate =
        this.steerDamped * maxYawRate * speedFactor * (this.speedMs >= -0.05 ? 1 : -1);
      this.yaw += yawRate * dt;

      const targetLean = THREE.MathUtils.clamp((this.speedMs * yawRate) / 11.5, -0.46, 0.46);
      this.leanAngle = THREE.MathUtils.damp(this.leanAngle, targetLean, 5.2, dt);

      this.pos.x += -Math.sin(this.yaw) * this.speedMs * dt;
      this.pos.z += -Math.cos(this.yaw) * this.speedMs * dt;
      this.totalMeters += absSpeed * dt;

      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -220, 680);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -580, 490);
    }

    const suspStiffness = 56 + (this.upgrades.suspensionLevel - 1) * 14;
    const suspDamping = 9.2 + (this.upgrades.suspensionLevel - 1) * 2.2;
    const suspForce = -suspStiffness * this.suspOffset - suspDamping * this.suspVel;
    this.suspVel += suspForce * dt;
    this.suspOffset = THREE.MathUtils.clamp(this.suspOffset + this.suspVel * dt, -0.18, 0.18);

    const targetPitch = -roadPitchAngle + brakePitch - this.suspVel * 0.015;
    this.pitchAngle = THREE.MathUtils.damp(this.pitchAngle, targetPitch, 11, dt);
    this.pos.y = THREE.MathUtils.damp(this.pos.y, gCenter.y, 16, dt);

    // Wheelie / Cabrage & Rider Energy
    const wheelieReq =
      !this.isOnFoot &&
      (Boolean(this.keys['ShiftLeft']) || Boolean(this.keys['ShiftRight']) || this.inputs.wheelie) &&
      this.speedMs > 5.0 &&
      this.gear >= 1 &&
      this.energy > 8;
    if (wheelieReq) {
      this.wheelieActive = true;
      this.energy = Math.max(0, this.energy - 3.6 * dt);
      this.wheelieHoldTime += dt;
      if (this.wheelieHoldTime >= 2.5) {
        this.wheelieHoldTime = 0;
        this.moneyFcfa += 75;
        this.audio.playCashChime();
        this.callbacks.onEventToast('Cabrage Motoman maîtrisé ! +75 FCFA');
      }
    } else {
      this.wheelieActive = false;
      this.wheelieHoldTime = Math.max(0, this.wheelieHoldTime - dt * 2);
    }
    this.wheelieAngle = THREE.MathUtils.damp(this.wheelieAngle, wheelieReq ? 0.34 : 0, 6.5, dt);
    if (!this.isOnFoot && absSpeed > 1.2) {
      this.energy = Math.max(0, this.energy - 0.28 * dt);
    }

    // Exhaust Smoke Puffs
    this.smokeEmitTimer -= dt;
    if (!this.isOnFoot && (throttle > 0.12 || this.rpm > 3600) && this.smokeEmitTimer <= 0) {
      this.smokeEmitTimer = throttle > 0.5 ? 0.07 : 0.14;
      this.moto.exhaustAnchor.getWorldPosition(_exhaustPos);
      this.emitExhaustSmoke(_exhaustPos);
    }

    const speedKmh = absSpeed * 3.6;
    const activePos = this.isOnFoot ? this.playerPos : this.pos;

    // Event Cutscene Countdown & Wouri Bridge Landmark Trigger
    if (this.eventCinematic) {
      this.eventCinematic.timer -= dt;
      if (this.eventCinematic.timer <= 0) {
        this.eventCinematic = null;
        this.camInitialized = false;
      }
    }
    if (
      !this.isOnFoot &&
      !this.wouriCutsceneShown &&
      !this.eventCinematic &&
      gCenter.u > 0.77 &&
      gCenter.u < 0.88 &&
      speedKmh > 12
    ) {
      this.wouriCutsceneShown = true;
      this.triggerEventCinematic(
        'wouri',
        'Pont du Wouri · Douala',
        'Traversée panoramique au-dessus du fleuve Wouri vers Bonabéri !',
        3.6,
      );
    }

    // Chrono Challenge Countdown & Stop Arrival
    if (this.chronoChallenge?.active) {
      this.chronoChallenge.timeLeftSec -= dt;
      if (this.chronoChallenge.timeLeftSec <= 0) {
        this.callbacks.onEventToast('Temps écoulé pour le Défi Chrono Douala...');
        this.chronoChallenge = null;
      } else {
        const tv = this.world.stops.find((s) => s.stop.id === this.chronoChallenge!.targetStop.id);
        if (tv && activePos.distanceTo(tv.pos) < 8.5 && speedKmh < 18) {
          const bonus = this.chronoChallenge.rewardFcfa;
          this.moneyFcfa += bonus;
          this.tripsCompleted++;
          this.audio.playCashChime();
          this.callbacks.onEventToast(
            `Défi Chrono réussi à ${this.chronoChallenge.targetStop.name} ! +${bonus} FCFA`,
          );
          this.chronoChallenge = null;
        }
      }
    }

    // Express Parcel Delivery Countdown & Dropoff
    if (this.parcelMission) {
      this.parcelMission.timeLeftSec -= dt;
      if (this.parcelMission.timeLeftSec <= 0) {
        this.callbacks.onEventToast('Temps écoulé pour le colis express...');
        this.parcelMission = null;
      } else {
        const dropVisual = this.world.stops.find((s) => s.stop.id === this.parcelMission!.dropoffStop.id);
        if (dropVisual && activePos.distanceTo(dropVisual.pos) < 8.5 && speedKmh < 16) {
          const earned = this.parcelMission.rewardFcfa;
          this.moneyFcfa += earned;
          this.tripsCompleted++;
          this.audio.playCashChime();
          this.callbacks.onEventToast(
            `Colis livré à ${this.parcelMission.dropoffStop.name} ! +${earned} FCFA`,
          );
          this.parcelMission = null;
        }
      }
    }

    // Police Checkpoint Compliance Check
    if (!this.isOnFoot && this.policeCooldown <= 0) {
      const distPol = this.pos.distanceTo(this.world.policeCheckpointPos);
      if (distPol < 11.0) {
        this.policeCooldown = 28;
        if (isNight && !this.inputs.headlights) {
          this.moneyFcfa = Math.max(0, this.moneyFcfa - 200);
          this.policeAlert = 'Contrôle Police : Phares éteints la nuit ! Amende -200 FCFA';
          this.policeAlertTimer = 4.5;
          this.audio.playPoliceWhistle();
        } else if (speedKmh > 74) {
          this.moneyFcfa = Math.max(0, this.moneyFcfa - 200);
          this.policeAlert = 'Contrôle Police : Excès de vitesse (> 74 km/h) ! Amende -200 FCFA';
          this.policeAlertTimer = 4.5;
          this.audio.playPoliceWhistle();
        } else {
          this.policeAlert = 'Contrôle Police : Casque et papiers conformes — Bonne route !';
          this.policeAlertTimer = 3.5;
        }
      }
    }

    // Broken Moto Repair / Tow Logic
    if (this.brokenMotoState === 'repairing') {
      this.repairingTimer -= dt;
      if (this.repairingTimer <= 0) {
        this.brokenMotoState = 'waiting_help';
        this.moneyFcfa += 650;
        this.audio.playCashChime();
        this.callbacks.onEventToast(
          `Moteur réparé pour ${this.world.brokenMoto.driverName} ! +650 FCFA`,
        );
        this.world.spawnBrokenMoto(gCenter.u);
      }
      this.towRopeMesh.visible = false;
    } else if (this.brokenMotoState === 'towing') {
      const bm = this.world.brokenMoto;
      const targetTowX = this.pos.x + Math.sin(this.yaw) * 3.4;
      const targetTowZ = this.pos.z + Math.cos(this.yaw) * 3.4;
      bm.pos.x = THREE.MathUtils.lerp(bm.pos.x, targetTowX, Math.min(1, 6 * dt));
      bm.pos.z = THREE.MathUtils.lerp(bm.pos.z, targetTowZ, Math.min(1, 6 * dt));
      const gTow = this.world.getGroundInfoAt(bm.pos.x, bm.pos.z, this.roadSampleHint);
      bm.pos.y = gTow.y;
      bm.yaw = Math.atan2(-(this.pos.x - bm.pos.x), -(this.pos.z - bm.pos.z));
      bm.group.position.copy(bm.pos);
      bm.group.rotation.y = bm.yaw;

      _ropeP1.set(
        this.pos.x + Math.sin(this.yaw) * 0.78,
        this.pos.y + 0.72,
        this.pos.z + Math.cos(this.yaw) * 0.78,
      );
      _ropeP2.set(
        bm.pos.x - Math.sin(bm.yaw) * 0.62,
        bm.pos.y + 0.72,
        bm.pos.z - Math.cos(bm.yaw) * 0.62,
      );
      const ropeLen = Math.max(0.2, _ropeP1.distanceTo(_ropeP2));
      _ropeMid.addVectors(_ropeP1, _ropeP2).multiplyScalar(0.5);
      this.towRopeMesh.visible = true;
      this.towRopeMesh.position.copy(_ropeMid);
      this.towRopeMesh.scale.set(1, ropeLen, 1);
      this.towRopeMesh.lookAt(_ropeP2);
      this.towRopeMesh.rotateX(Math.PI / 2);

      if (this.pos.distanceTo(this.world.garageBayPos) < 8.5) {
        this.brokenMotoState = 'waiting_help';
        this.towRopeMesh.visible = false;
        this.moneyFcfa += 1200;
        this.audio.playCashChime();
        this.callbacks.onEventToast('Moto remorquée au Garage Moto Express ! +1 200 FCFA');
        this.world.spawnBrokenMoto(gCenter.u);
      }
    } else {
      this.towRopeMesh.visible = false;
    }

    // Traffic Collisions, Near-Miss Overtake Bonus & Engine Rumble
    let nearestTrafficDist = 999;
    let nearestTrafficSpeed = 0;
    let nearestTrafficIsBus = false;

    for (let i = 0; i < this.world.traffic.length; i++) {
      const tv = this.world.traffic[i];
      const dxA = activePos.x - tv.pos.x;
      const dzA = activePos.z - tv.pos.z;
      const dA = Math.hypot(dxA, dzA);
      if (dA < nearestTrafficDist) {
        nearestTrafficDist = dA;
        nearestTrafficSpeed = tv.currentSpeedMs;
        nearestTrafficIsBus = tv.kind === 'bus';
      }

      if (!this.isOnFoot) {
        const hitRadius = tv.halfWidth + 0.55;
        if (dA < tv.halfWidth + 1.15 && dA > tv.halfWidth + 0.52 && speedKmh > 48 && this.nearMissCooldown <= 0) {
          this.nearMissCooldown = 6.0;
          this.moneyFcfa += 50;
          this.callbacks.onEventToast('Dépassement serré Motoman ! +50 FCFA');
        }
        if (dxA * dxA + dzA * dzA < hitRadius * hitRadius * 1.45) {
          const dist = Math.max(0.01, dA);
          if (dist < tv.halfWidth + 0.45) {
            const push = tv.halfWidth + 0.48 - dist;
            this.pos.x += (dxA / dist) * push;
            this.pos.z += (dzA / dist) * push;
            if (absSpeed > 2.2) {
              this.audio.playSuspensionThud(1.0);
              this.condition = Math.max(25, this.condition - Math.min(3.5, absSpeed * 0.2));
              this.speedMs = -Math.sign(this.speedMs) * 2.0;
              this.lastHazardMsg = 'Choc circulation — Faites attention !';
              this.hazardTimer = 2.0;
            }
          }
        }
      }
    }

    // Station-Service Walking Attendant
    const fuelDist = this.pos.distanceTo(this.world.fuelStationPos);
    const nearFuelStation = fuelDist < 7.5;
    const att = this.world.fuelAttendant;

    if (nearFuelStation && speedKmh < 8 && this.fuel < 99.5) {
      this.refuelingActive = true;
      if (!this.fuelCutscenePlayed && !this.eventCinematic) {
        this.fuelCutscenePlayed = true;
        this.triggerEventCinematic(
          'fuel',
          'Station-Service Douala',
          'Le pompiste s’approche à pied pour remplir le réservoir...',
          3.2,
        );
      }
      const targetPos = this.pos.clone();
      targetPos.x += 0.85;
      const distToBike = att.group.position.distanceTo(targetPos);
      if (distToBike > 0.35) {
        const dir = targetPos.clone().sub(att.group.position).normalize();
        att.group.position.addScaledVector(dir, 2.2 * dt);
        att.group.rotation.y = Math.atan2(-dir.x, -dir.z);
        this.attendantWalkPhase += 7.5 * dt;
        animateHumanWalk(att, this.attendantWalkPhase, 0.42);
        if (att.nozzleMesh) att.nozzleMesh.visible = false;
      } else {
        resetHumanPose(att);
        const dir = this.pos.clone().sub(att.group.position).normalize();
        att.group.rotation.y = Math.atan2(-dir.x, -dir.z);
        att.rightArmPivot.rotation.x = 1.05;
        if (att.nozzleMesh) att.nozzleMesh.visible = true;

        const refill = Math.min(100 - this.fuel, 18 * dt);
        const cost = Math.round(refill * 4);
        if (this.moneyFcfa >= cost || this.fuel < 15) {
          this.fuel = Math.min(100, this.fuel + refill);
          if (this.moneyFcfa >= cost) this.moneyFcfa -= cost;
          if (this.fuel >= 99.5) {
            this.callbacks.onEventToast('Plein effectué par le pompiste !');
          }
        }
      }
    } else {
      this.refuelingActive = false;
      if (!nearFuelStation) this.fuelCutscenePlayed = false;
      if (att.nozzleMesh) att.nozzleMesh.visible = false;
      const distHome = att.group.position.distanceTo(this.world.fuelPumpHomePos);
      if (distHome > 0.3) {
        const dir = this.world.fuelPumpHomePos.clone().sub(att.group.position).normalize();
        att.group.position.addScaledVector(dir, 2.0 * dt);
        att.group.rotation.y = Math.atan2(-dir.x, -dir.z);
        this.attendantWalkPhase += 7.0 * dt;
        animateHumanWalk(att, this.attendantWalkPhase, 0.38);
      } else {
        resetHumanPose(att);
      }
    }

    // Optional Client Offer, Negotiation & Boarding
    let nearStop: StopLocation | null = null;
    for (let i = 0; i < this.world.stops.length; i++) {
      const sv = this.world.stops[i];
      const dist = activePos.distanceTo(sv.pos);
      if (dist < 7.0) nearStop = sv.stop;

      const isWaitingHere =
        !this.activeMission && i === this.waitingStopIdx && this.offerCooldown <= 0;
      const isBoardingHere =
        this.activeMission?.status === 'boarding' &&
        this.activeMission.pickupStop.id === sv.stop.id;
      const isDropoff =
        this.activeMission?.status === 'onboard' &&
        this.activeMission.dropoffStop.id === sv.stop.id;

      if (isWaitingHere) {
        sv.waitingHuman.group.visible = true;
        sv.waitingHuman.group.position.copy(sv.waitPos);
        sv.waitingHuman.group.position.y = sv.pos.y;
        resetHumanPose(sv.waitingHuman);
        // Client raises hand slightly to hail moto
        sv.waitingHuman.rightArmPivot.rotation.x = 1.9 + Math.sin(this.elapsed * 4) * 0.25;
        sv.ringMat.color.setHex(0x22c55e);
        sv.ringMat.opacity = 0.55 + 0.2 * Math.sin(this.elapsed * 3.5);

        // If player stops near waiting client, show optional offer (NEVER auto-forces pickup!)
        if (!this.pendingOffer && dist < 7.0 && speedKmh < 10) {
          let dropIdx = Math.floor(Math.random() * DOUALA_STOPS.length);
          while (dropIdx === i) dropIdx = Math.floor(Math.random() * DOUALA_STOPS.length);
          const dropoff = DOUALA_STOPS[dropIdx];
          const du = (dropoff.u - sv.stop.u + 1) % 1;
          const distM = Math.round(Math.min(du, 1 - du) * this.world.roadLength);
          const fair =
            Math.max(350, Math.round((distM / 100) * 90 / 50) * 50) + bikeSpec.tipBonusFcfa;
          const proposed = Math.max(
            250,
            Math.round((fair * (0.68 + Math.random() * 0.28)) / 50) * 50,
          );
          const isRude = Math.random() < 0.28;
          const msg = isRude
            ? RUDE_LINES[Math.floor(Math.random() * RUDE_LINES.length)](proposed)
            : `« Bonjour ${this.playerName}, tu me déposes à ${dropoff.name} pour ${proposed} FCFA ? »`;

          this.pendingOffer = {
            id: `${sv.stop.id}-${dropoff.id}-${Date.now()}`,
            passengerName: this.waitingTemplate.name,
            profile: this.waitingTemplate.profile,
            pickupStop: sv.stop,
            dropoffStop: dropoff,
            distanceMeters: distM,
            proposedFcfa: proposed,
            fairFcfa: fair,
            negotiationRound: 0,
            isRude,
            message: msg,
            canFight: isRude,
          };
        } else if (this.pendingOffer && this.pendingOffer.pickupStop.id === sv.stop.id && dist > 11.5) {
          // Player drove away freely -> dismiss offer!
          this.pendingOffer = null;
        }
      } else if (isBoardingHere && this.activeMission) {
        sv.waitingHuman.group.visible = true;
        sv.ringMat.opacity = 0.45;
        const walkTarget = this.pos.clone();
        walkTarget.y = sv.pos.y;
        const dLeft = sv.waitingHuman.group.position.distanceTo(walkTarget);
        if (dLeft > 0.75 && speedKmh < 14) {
          const dir = walkTarget.sub(sv.waitingHuman.group.position).normalize();
          sv.waitingHuman.group.position.addScaledVector(dir, 2.1 * dt);
          sv.waitingHuman.group.rotation.y = Math.atan2(-dir.x, -dir.z);
          this.boardingWalkPhase += 7.5 * dt;
          animateHumanWalk(sv.waitingHuman, this.boardingWalkPhase, 0.36);
        } else {
          sv.waitingHuman.group.visible = false;
          resetHumanPose(sv.waitingHuman);
          this.activeMission.status = 'onboard';
          this.moto.passengerHuman.group.visible = true;
          this.audio.playCashChime();
          this.clientSpeech = `${this.activeMission.passengerName} : ${this.activeMission.dialogue}`;
          this.speechTimer = 9.0;
          this.callbacks.onEventToast(
            `${this.activeMission.passengerName} est monté(e) → ${this.activeMission.dropoffStop.name}`,
          );
        }
      } else if (isDropoff && this.activeMission) {
        sv.waitingHuman.group.visible = false;
        sv.ringMat.color.setHex(0xfacc15);
        sv.ringMat.opacity = 0.65 + 0.25 * Math.sin(this.elapsed * 4);
        if (dist < 6.5 && speedKmh < 10 && !this.isOnFoot) {
          const earned = this.activeMission.fareFcfa;
          this.moneyFcfa += earned;
          this.tripsCompleted++;
          this.audio.playCashChime();
          this.clientSpeech = null;
          this.activeMission = null;
          this.callbacks.onEventToast(`Arrivée à ${sv.stop.name} ! +${earned} FCFA`);
          this.spawnNextWaitingClient();
        }
      } else {
        sv.waitingHuman.group.visible = false;
        sv.ringMat.opacity = 0;
      }
    }

    // Update 3D Motorcycle Rig & Gauges
    this.moto.root.position.copy(this.pos);
    this.moto.root.rotation.y = this.yaw;
    this.moto.leanGroup.position.y = this.suspOffset + Math.sin(this.wheelieAngle) * 0.32;
    this.moto.leanGroup.rotation.z = this.leanAngle;
    this.moto.leanGroup.rotation.x = this.pitchAngle + this.wheelieAngle;

    const barTurnAngle = this.steerDamped * (0.36 / (1 + 0.1 * absSpeed));
    this.moto.frontForkGroup.rotation.y = barTurnAngle;
    this.moto.throttleGrip.rotation.x = -throttle * 0.45;

    const wheelSpin = (this.speedMs * dt) / 0.3;
    this.moto.frontWheel.rotation.x -= wheelSpin;
    this.moto.rearWheel.rotation.x -= wheelSpin;

    const spdNorm = THREE.MathUtils.clamp(speedKmh / 140, 0, 1);
    this.moto.speedNeedle.rotation.z = THREE.MathUtils.damp(
      this.moto.speedNeedle.rotation.z,
      (135 - spdNorm * 270) * (Math.PI / 180),
      12,
      dt,
    );

    const rpmNorm = THREE.MathUtils.clamp(this.rpm / 11000, 0, 1);
    this.moto.rpmNeedle.rotation.z = THREE.MathUtils.damp(
      this.moto.rpmNeedle.rotation.z,
      (135 - rpmNorm * 270) * (Math.PI / 180),
      14,
      dt,
    );

    const beamPower = this.inputs.headlights ? (isNight ? 8.5 : 1.6) : 0;
    this.moto.headlightSpot.intensity = beamPower;
    this.moto.headlightConeMat.opacity = this.inputs.headlights ? (isNight ? 0.22 : 0.04) : 0;
    this.moto.headlightLensMat.emissiveIntensity = this.inputs.headlights ? (isNight ? 2.2 : 0.7) : 0.05;
    this.moto.dashBeamMat.emissiveIntensity = this.inputs.headlights ? 1.8 : 0;
    this.moto.dashNeutralMat.emissiveIntensity = this.gear === 0 ? 1.8 : 0;
    this.moto.tailLightMat.emissiveIntensity =
      brake > 0.05 ? 2.4 : this.inputs.headlights ? 0.65 : 0.15;

    const blinkPulse = Math.floor(this.elapsed * 2.4) % 2 === 0 ? 1.8 : 0;
    const leftVal = this.inputs.blinkerLeft ? blinkPulse : 0;
    const rightVal = this.inputs.blinkerRight ? blinkPulse : 0;
    this.moto.leftBlinkerMats.forEach((m) => (m.emissiveIntensity = leftVal));
    this.moto.rightBlinkerMats.forEach((m) => (m.emissiveIntensity = rightVal));
    this.moto.dashLeftIndMat.emissiveIntensity = leftVal;
    this.moto.dashRightIndMat.emissiveIntensity = rightVal;

    this.audio.updateEngine(this.rpm, throttle, hornActive, this.isOnFoot);
    this.audio.updateTrafficRumble(nearestTrafficDist, nearestTrafficSpeed, nearestTrafficIsBus);
    this.audio.playBlinkerRelay(this.inputs.blinkerLeft || this.inputs.blinkerRight);

    this.sunLight.position.set(activePos.x + 35, activePos.y + 62, activePos.z + 25);
    this.sunLight.target.position.copy(activePos);

    this.updateCamera(dt, speedKmh);

    if (this.elapsed - this.lastHudEmit > 0.05) {
      this.lastHudEmit = this.elapsed;
      const activeGround = this.isOnFoot
        ? this.world.getGroundInfoAt(this.playerPos.x, this.playerPos.z, this.roadSampleHint)
        : gCenter;
      this.emitTelemetrySnapshot(speedKmh, isNight, activeGround, null, nearStop, nearFuelStation);
    }
  }

  private emitTelemetrySnapshot(
    speedKmh: number,
    isNight: boolean,
    activeGround: ReturnType<typeof this.world.getGroundInfoAt>,
    introCinematic: IntroCinematicState | null,
    nearStop: StopLocation | null = null,
    nearFuelStation = false,
  ): void {
    const activePos = this.isOnFoot ? this.playerPos : this.pos;
    let distToTarget = 0;
    if (this.activeMission) {
      const targetStop =
        this.activeMission.status === 'onboard'
          ? this.activeMission.dropoffStop
          : this.activeMission.pickupStop;
      const targetVisual = this.world.stops.find((s) => s.stop.id === targetStop.id);
      if (targetVisual) distToTarget = Math.round(activePos.distanceTo(targetVisual.pos));
    } else if (this.cinematicMode === 'none') {
      const waitVisual = this.world.stops[this.waitingStopIdx];
      if (waitVisual) distToTarget = Math.round(activePos.distanceTo(waitVisual.pos));
    }

    const bm = this.world.brokenMoto;
    const distToBroken = Math.round(activePos.distanceTo(bm.pos));
    const distToGarage = Math.round(this.pos.distanceTo(this.world.garageBayPos));
    let brokenMotoHelp: BrokenMotoHelp | null = null;
    if (
      this.cinematicMode === 'none' &&
      bm.active &&
      (this.brokenMotoState !== 'waiting_help' || distToBroken < 18)
    ) {
      brokenMotoHelp = {
        id: bm.driverName,
        driverName: bm.driverName,
        status: this.brokenMotoState,
        distanceToPlayer: distToBroken,
        distanceToGarage: distToGarage,
      };
    }

    const nearFoodStall = activePos.distanceTo(this.world.foodStallPos) < 7.5;
    const nearCarWash = activePos.distanceTo(this.world.carWashPos) < 7.5;
    const nearMomoKiosk = activePos.distanceTo(this.world.momoKioskPos) < 7.5;
    const nearMarketStand = activePos.distanceTo(this.world.marketStandPos) < 7.5;

    let radarTarget: RadarDynamicSnapshot['target'] = null;
    if (this.brokenMotoState === 'towing') {
      radarTarget = {
        x: Math.round(this.world.garageBayPos.x),
        z: Math.round(this.world.garageBayPos.z),
        kind: 'garage',
      };
    } else if (this.activeMission) {
      const targetStop =
        this.activeMission.status === 'onboard'
          ? this.activeMission.dropoffStop
          : this.activeMission.pickupStop;
      const tv = this.world.stops.find((s) => s.stop.id === targetStop.id);
      if (tv) {
        radarTarget = {
          x: Math.round(tv.pos.x),
          z: Math.round(tv.pos.z),
          kind: this.activeMission.status === 'onboard' ? 'dropoff' : 'client',
        };
      }
    } else if (this.chronoChallenge?.active) {
      const tv = this.world.stops.find((s) => s.stop.id === this.chronoChallenge!.targetStop.id);
      if (tv) {
        radarTarget = { x: Math.round(tv.pos.x), z: Math.round(tv.pos.z), kind: 'chrono' };
      }
    } else if (this.parcelMission) {
      const tv = this.world.stops.find((s) => s.stop.id === this.parcelMission!.dropoffStop.id);
      if (tv) {
        radarTarget = { x: Math.round(tv.pos.x), z: Math.round(tv.pos.z), kind: 'parcel' };
      }
    } else if (this.cinematicMode === 'none') {
      const waitVisual = this.world.stops[this.waitingStopIdx];
      if (waitVisual) {
        radarTarget = {
          x: Math.round(waitVisual.pos.x),
          z: Math.round(waitVisual.pos.z),
          kind: 'client',
        };
      }
    }

    const radar: RadarDynamicSnapshot = {
      player: {
        x: Math.round(activePos.x),
        z: Math.round(activePos.z),
        yaw: this.isOnFoot ? this.playerYaw : this.yaw,
      },
      target: radarTarget,
      pois: [
        { x: Math.round(this.world.fuelStationPos.x), z: Math.round(this.world.fuelStationPos.z), kind: 'fuel' },
        { x: Math.round(this.world.foodStallPos.x), z: Math.round(this.world.foodStallPos.z), kind: 'food' },
        { x: Math.round(this.world.carWashPos.x), z: Math.round(this.world.carWashPos.z), kind: 'wash' },
        { x: Math.round(this.world.policeCheckpointPos.x), z: Math.round(this.world.policeCheckpointPos.z), kind: 'police' },
        { x: Math.round(this.world.garageBayPos.x), z: Math.round(this.world.garageBayPos.z), kind: 'garage' },
        { x: Math.round(this.world.momoKioskPos.x), z: Math.round(this.world.momoKioskPos.z), kind: 'momo' },
      ],
      traffic: this.world.traffic.slice(0, 22).map((tv) => ({
        x: Math.round(tv.pos.x),
        z: Math.round(tv.pos.z),
      })),
    };

    const eventCinState: EventCinematicState | null = this.eventCinematic
      ? {
          active: true,
          title: this.eventCinematic.title,
          subtitle: this.eventCinematic.subtitle,
          progress: 1 - Math.max(0, this.eventCinematic.timer / this.eventCinematic.duration),
        }
      : null;

    this.callbacks.onTelemetry({
      playerName: this.playerName,
      selectedBikeId: this.selectedBikeId,
      speedKmh: Math.round(speedKmh),
      rpm: Math.round(this.rpm),
      gear: this.gear,
      fuel: Math.round(this.fuel),
      energy: Math.round(this.energy),
      dirtLevel: Math.round(this.dirtLevel),
      condition: Math.round(this.condition),
      engineTemp: Math.round(this.engineTemp),
      leanDeg: Math.round(THREE.MathUtils.radToDeg(this.leanAngle)),
      wheelieActive: this.wheelieActive,
      moneyFcfa: this.moneyFcfa,
      momoBalanceFcfa: this.momoBalanceFcfa,
      tripsCompleted: this.tripsCompleted,
      totalKm: Number((this.totalMeters / 1000).toFixed(2)),
      currentDistrict: this.world.getDistrictAtPos(activePos.x, activePos.z, activeGround.u),
      surfaceType: activeGround.surface,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      parcelMission: this.parcelMission ? { ...this.parcelMission } : null,
      chronoChallenge: this.chronoChallenge ? { ...this.chronoChallenge } : null,
      pendingOffer: this.pendingOffer ? { ...this.pendingOffer } : null,
      brawlState: this.brawlState ? { ...this.brawlState } : null,
      introCinematic,
      eventCinematic: eventCinState,
      distanceToTargetMeters: distToTarget,
      nearStop,
      nearFuelStation,
      refuelingActive: this.refuelingActive,
      nearFoodStall,
      nearCarWash,
      nearMomoKiosk,
      nearMarketStand,
      isOnFoot: this.isOnFoot,
      nearOwnBike: this.isOnFoot && this.playerPos.distanceTo(this.pos) <= 3.8,
      brokenMotoHelp,
      policeAlert: this.policeAlert,
      radioPlaying: this.radioPlaying,
      graphicsModEnabled: this.graphicsModEnabled && !this.isSoftwareGl,
      cameraMode: this.cameraMode,
      gearMode: this.gearMode,
      headlights: this.inputs.headlights,
      blinkerLeft: this.inputs.blinkerLeft,
      blinkerRight: this.inputs.blinkerRight,
      hazardWarning: this.lastHazardMsg,
      clientSpeech: this.clientSpeech,
      timeOfDayHours: this.timeOfDayHours,
      isNight,
      isRaining: this.isRaining,
      rainIntensity: this.rainIntensity,
      screenWaterLevel: this.screenWaterLevel,
      lightningFlash: this.lightningFlash,
      radar,
    });
  }

  private updateCamera(dt: number, speedKmh: number): void {
    const targetFov = this.eventCinematic
      ? 52
      : this.isOnFoot
        ? 62
        : this.cameraMode === 'cinematic'
          ? 54
          : this.cameraMode === 'cockpit'
            ? 68 + (speedKmh / 120) * 8
            : 60 + (speedKmh / 120) * 10;

    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.eventCinematic) {
      this.moto.riderHuman.group.visible = !this.isOnFoot;
      const prog = 1 - Math.max(0, this.eventCinematic.timer / this.eventCinematic.duration);
      const radius = this.eventCinematic.kind === 'wouri' ? 11.5 : 5.2;
      const height = this.eventCinematic.kind === 'wouri' ? 4.8 : 2.3;
      const angle = this.yaw + 0.65 + prog * 1.45;
      _worldAnchor.set(
        this.pos.x + Math.sin(angle) * radius,
        this.pos.y + height,
        this.pos.z + Math.cos(angle) * radius,
      );
      _camTarget.set(this.pos.x, this.pos.y + 1.05, this.pos.z);

      if (!this.camInitialized) {
        this.currentCamPos.copy(_worldAnchor);
        this.currentCamLook.copy(_camTarget);
        this.camInitialized = true;
      } else {
        const k = 1 - Math.exp(-5.0 * dt);
        this.currentCamPos.lerp(_worldAnchor, k);
        this.currentCamLook.lerp(_camTarget, k);
      }
      this.camera.up.copy(_upVec);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentCamLook);
      return;
    }

    if (this.isOnFoot) {
      this.moto.riderHuman.group.visible = false;
      const sinP = Math.sin(this.playerYaw);
      const cosP = Math.cos(this.playerYaw);
      _worldAnchor.set(
        this.playerPos.x + sinP * 3.1,
        this.playerPos.y + 1.95,
        this.playerPos.z + cosP * 3.1,
      );
      _camTarget.set(
        this.playerPos.x - sinP * 2.5,
        this.playerPos.y + 1.25,
        this.playerPos.z - cosP * 2.5,
      );

      if (!this.camInitialized) {
        this.currentCamPos.copy(_worldAnchor);
        this.currentCamLook.copy(_camTarget);
        this.camInitialized = true;
      } else {
        const k = 1 - Math.exp(-8.5 * dt);
        this.currentCamPos.lerp(_worldAnchor, k);
        this.currentCamLook.lerp(_camTarget, k);
      }

      this.camera.up.copy(_upVec);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentCamLook);
      return;
    }

    if (this.cameraMode === 'cinematic') {
      this.moto.riderHuman.group.visible = true;
      const orbitAngle = this.yaw + Math.sin(this.elapsed * 0.42) * 0.85 + 0.35;
      const dist = 5.4 + Math.sin(this.elapsed * 0.65) * 1.1;
      const elev = 1.65 + Math.cos(this.elapsed * 0.52) * 0.75;
      _worldAnchor.set(
        this.pos.x + Math.sin(orbitAngle) * dist,
        this.pos.y + elev,
        this.pos.z + Math.cos(orbitAngle) * dist,
      );
      _forwardVec.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _camTarget.copy(this.pos).addScaledVector(_forwardVec, 1.4);
      _camTarget.y += 1.0;

      if (!this.camInitialized) {
        this.currentCamPos.copy(_worldAnchor);
        this.currentCamLook.copy(_camTarget);
        this.camInitialized = true;
      } else {
        const k = 1 - Math.exp(-5.5 * dt);
        this.currentCamPos.lerp(_worldAnchor, k);
        this.currentCamLook.lerp(_camTarget, k);
      }
      this.currentCamPos.y = Math.max(this.pos.y + 0.65, this.currentCamPos.y);
      this.camera.up.copy(_upVec);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentCamLook);
      return;
    }

    if (this.cameraMode === 'cockpit') {
      this.moto.riderHuman.group.visible = false;
      this.moto.cockpitAnchor.getWorldPosition(_camPos);
      _forwardVec
        .set(-Math.sin(this.yaw), -0.10 + this.pitchAngle * 0.45, -Math.cos(this.yaw))
        .normalize();
      _camLook.copy(_camPos).addScaledVector(_forwardVec, 14);

      this.camera.position.copy(_camPos);
      this.camera.lookAt(_camLook);
      if (this.screenTiltEnabled) {
        this.camera.rotateZ(this.leanAngle * 0.65);
      }
      this.camInitialized = true;
      return;
    }

    this.moto.riderHuman.group.visible = true;
    const anchor = this.cameraMode === 'chase' ? this.moto.chaseAnchor : this.moto.lowAnchor;
    anchor.getWorldPosition(_worldAnchor);

    _camTarget.copy(this.pos);
    _camTarget.y += this.cameraMode === 'chase' ? 1.15 : 0.72;
    _forwardVec.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _camTarget.addScaledVector(_forwardVec, 3.2);

    if (!this.camInitialized) {
      this.currentCamPos.copy(_worldAnchor);
      this.currentCamLook.copy(_camTarget);
      this.camInitialized = true;
    } else {
      const k = 1 - Math.exp(-9.5 * dt);
      this.currentCamPos.lerp(_worldAnchor, k);
      this.currentCamLook.lerp(_camTarget, k);
    }

    this.currentCamPos.y = Math.max(this.pos.y + 0.45, this.currentCamPos.y);
    this.camera.up.copy(_upVec);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamLook);
    if (this.screenTiltEnabled) {
      this.camera.rotateZ(this.leanAngle * 0.35);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.audio.dispose();
    this.moto.dispose();
    this.onFootHuman.dispose();
    this.towRopeMesh.geometry.dispose();
    (this.towRopeMesh.material as THREE.Material).dispose();
    this.world.dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.particleSpriteTex.dispose();
    this.splashPoints.geometry.dispose();
    (this.splashPoints.material as THREE.Material).dispose();
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.mudChunksMesh.geometry.dispose();
    (this.mudChunksMesh.material as THREE.Material).dispose();
    this.smokePoints.geometry.dispose();
    (this.smokePoints.material as THREE.Material).dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
