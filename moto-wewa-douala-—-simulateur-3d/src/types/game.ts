export type CameraViewMode = 'cockpit' | 'chase' | 'low' | 'cinematic';

export type GearMode = 'auto' | 'manual';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type PassengerProfileType = 'femme_travail' | 'homme_vie' | 'eleve_ecole';

export type BikeModelId = 'sanili125' | 'tvs_hlx' | 'boxer150' | 'yamaha_ybr';

export interface BikeModelSpec {
  id: BikeModelId;
  name: string;
  subtitle: string;
  priceFcfa: number;
  tankColorHex: number;
  accentColorHex: number;
  speedMult: number;
  torqueMult: number;
  tipBonusFcfa: number;
}

export const BIKE_MODELS: BikeModelSpec[] = [
  {
    id: 'sanili125',
    name: 'Sanili 125 Classic',
    subtitle: 'La moto-taxi populaire des carrefours de Douala.',
    priceFcfa: 0,
    tankColorHex: 0xb91c1c,
    accentColorHex: 0xeab308,
    speedMult: 1.0,
    torqueMult: 1.0,
    tipBonusFcfa: 0,
  },
  {
    id: 'tvs_hlx',
    name: 'TVS Star HLX 125',
    subtitle: 'Châssis renforcé, idéal pour les routes difficiles et collines.',
    priceFcfa: 3500,
    tankColorHex: 0x1d4ed8,
    accentColorHex: 0xfacc15,
    speedMult: 1.06,
    torqueMult: 1.15,
    tipBonusFcfa: 50,
  },
  {
    id: 'boxer150',
    name: 'Bajaj Boxer BM150',
    subtitle: 'Couple puissant 150cc pour les démarrages rapides et côtes raides.',
    priceFcfa: 6500,
    tankColorHex: 0x18181b,
    accentColorHex: 0xf59e0b,
    speedMult: 1.13,
    torqueMult: 1.24,
    tipBonusFcfa: 100,
  },
  {
    id: 'yamaha_ybr',
    name: 'Yamaha YBR 125 Sport',
    subtitle: 'Confort VIP, vitesse de pointe élevée et pourboires clients.',
    priceFcfa: 10500,
    tankColorHex: 0x047857,
    accentColorHex: 0xfef08a,
    speedMult: 1.20,
    torqueMult: 1.28,
    tipBonusFcfa: 150,
  },
];

export interface StopLocation {
  id: string;
  name: string;
  district: string;
  u: number;
  side: 1 | -1;
}

export interface PassengerMission {
  id: string;
  passengerName: string;
  profile: PassengerProfileType;
  dialogue: string;
  pickupStop: StopLocation;
  dropoffStop: StopLocation;
  fareFcfa: number;
  distanceMeters: number;
  status: 'waiting_pickup' | 'boarding' | 'onboard';
}

export interface ParcelDelivery {
  id: string;
  title: string;
  pickupName: string;
  dropoffStop: StopLocation;
  rewardFcfa: number;
  timeLeftSec: number;
  distanceMeters: number;
  status: 'available' | 'carrying';
}

export interface ChronoChallenge {
  active: boolean;
  targetStop: StopLocation;
  timeLeftSec: number;
  rewardFcfa: number;
  distanceMeters: number;
}

export interface ClientOffer {
  id: string;
  passengerName: string;
  profile: PassengerProfileType;
  pickupStop: StopLocation;
  dropoffStop: StopLocation;
  distanceMeters: number;
  proposedFcfa: number;
  fairFcfa: number;
  negotiationRound: number;
  isRude: boolean;
  message: string;
  canFight: boolean;
}

export interface BrawlState {
  active: boolean;
  opponentName: string;
  playerHp: number;
  opponentHp: number;
  lastActionText: string;
  playerBlocking: boolean;
  comboCount: number;
  heavyReady: boolean;
}

export interface IntroCinematicState {
  active: boolean;
  speaker: string;
  subtitle: string;
  progress: number;
}

export interface EventCinematicState {
  active: boolean;
  title: string;
  subtitle: string;
  progress: number;
}

export interface BrokenMotoHelp {
  id: string;
  driverName: string;
  status: 'waiting_help' | 'repairing' | 'towing';
  distanceToPlayer: number;
  distanceToGarage: number;
}

export interface RadarDynamicSnapshot {
  player: { x: number; z: number; yaw: number };
  target: { x: number; z: number; kind: 'client' | 'dropoff' | 'parcel' | 'broken' | 'garage' | 'chrono' } | null;
  pois: Array<{ x: number; z: number; kind: 'fuel' | 'food' | 'wash' | 'police' | 'garage' | 'momo' }>;
  traffic: Array<{ x: number; z: number }>;
}

export interface BikeUpgrades {
  engineLevel: number;
  tiresLevel: number;
  suspensionLevel: number;
  brakesLevel: number;
}

export interface ControlInputs {
  throttle: number;
  brake: number;
  steerLeft: number;
  steerRight: number;
  analogSteer: number;
  headlights: boolean;
  blinkerLeft: boolean;
  blinkerRight: boolean;
  horn: boolean;
  wheelie: boolean;
}

export interface TelemetrySnapshot {
  playerName: string;
  selectedBikeId: BikeModelId;
  speedKmh: number;
  rpm: number;
  gear: number;
  fuel: number;
  energy: number;
  dirtLevel: number;
  condition: number;
  engineTemp: number;
  leanDeg: number;
  wheelieActive: boolean;
  moneyFcfa: number;
  momoBalanceFcfa: number;
  tripsCompleted: number;
  totalKm: number;
  currentDistrict: string;
  surfaceType: 'asphalt' | 'mud' | 'puddle' | 'bump' | 'hill';
  activeMission: PassengerMission | null;
  parcelMission: ParcelDelivery | null;
  chronoChallenge: ChronoChallenge | null;
  pendingOffer: ClientOffer | null;
  brawlState: BrawlState | null;
  introCinematic: IntroCinematicState | null;
  eventCinematic: EventCinematicState | null;
  distanceToTargetMeters: number;
  nearStop: StopLocation | null;
  nearFuelStation: boolean;
  refuelingActive: boolean;
  nearFoodStall: boolean;
  nearCarWash: boolean;
  nearMomoKiosk: boolean;
  nearMarketStand: boolean;
  isOnFoot: boolean;
  nearOwnBike: boolean;
  brokenMotoHelp: BrokenMotoHelp | null;
  policeAlert: string | null;
  radioPlaying: boolean;
  graphicsModEnabled: boolean;
  cameraMode: CameraViewMode;
  gearMode: GearMode;
  headlights: boolean;
  blinkerLeft: boolean;
  blinkerRight: boolean;
  hazardWarning: string | null;
  clientSpeech: string | null;
  timeOfDayHours: number;
  isNight: boolean;
  isRaining: boolean;
  rainIntensity: number;
  screenWaterLevel: number;
  lightningFlash: number;
  radar: RadarDynamicSnapshot;
}

export const DOUALA_STOPS: StopLocation[] = [
  { id: 'bonamoussadi', name: 'Carrefour Bonamoussadi', district: 'Bonamoussadi', u: 0.02, side: 1 },
  { id: 'makepe', name: 'Carrefour Makepe', district: 'Makepe', u: 0.19, side: 1 },
  { id: 'ndokoti', name: 'Carrefour Ndokoti', district: 'Ndokoti', u: 0.36, side: 1 },
  { id: 'akwa', name: 'Boulevard Akwa', district: 'Akwa', u: 0.54, side: 1 },
  { id: 'deido', name: 'Carrefour Deido', district: 'Deido', u: 0.72, side: 1 },
  { id: 'wouri', name: 'Entrée Pont du Wouri', district: 'Pont du Wouri', u: 0.87, side: 1 },
];
