import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bike,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Droplets,
  Film,
  Footprints,
  Fuel,
  Lightbulb,
  Link2,
  Moon,
  Music,
  Package,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Swords,
  Timer,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import { GarageModal } from './components/GarageModal';
import { LaunchSplash } from './components/LaunchSplash';
import { RadarMap } from './components/RadarMap';
import { RainOverlay } from './components/RainOverlay';
import { TouchControls } from './components/TouchControls';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { MotoSimulatorEngine } from './game/simulatorEngine';
import {
  BIKE_MODELS,
  BikeModelId,
  BikeUpgrades,
  CameraViewMode,
  ControlInputs,
  GearMode,
  GraphicsQuality,
  TelemetrySnapshot,
} from './types/game';

const STORAGE_KEY = 'motoman_cameroun_save_v1';

interface SavedProgress {
  playerName: string;
  selectedBikeId: BikeModelId;
  ownedBikes: BikeModelId[];
  moneyFcfa: number;
  momoBalanceFcfa: number;
  tripsCompleted: number;
  condition: number;
  upgrades: BikeUpgrades;
  steeringSensitivity: number;
  graphicsQuality: GraphicsQuality;
  graphicsModEnabled: boolean;
}

function loadSavedProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      return {
        playerName: typeof parsed.playerName === 'string' && parsed.playerName.trim() ? parsed.playerName : 'Badel',
        selectedBikeId: parsed.selectedBikeId ?? 'sanili125',
        ownedBikes: Array.isArray(parsed.ownedBikes) && parsed.ownedBikes.length > 0 ? parsed.ownedBikes : ['sanili125'],
        moneyFcfa: typeof parsed.moneyFcfa === 'number' ? parsed.moneyFcfa : 1500,
        momoBalanceFcfa: typeof parsed.momoBalanceFcfa === 'number' ? parsed.momoBalanceFcfa : 0,
        tripsCompleted: typeof parsed.tripsCompleted === 'number' ? parsed.tripsCompleted : 0,
        condition: typeof parsed.condition === 'number' ? parsed.condition : 100,
        upgrades: parsed.upgrades ?? {
          engineLevel: 1,
          tiresLevel: 1,
          suspensionLevel: 1,
          brakesLevel: 1,
        },
        steeringSensitivity:
          typeof parsed.steeringSensitivity === 'number' ? parsed.steeringSensitivity : 0.2,
        graphicsQuality: parsed.graphicsQuality ?? 'medium',
        graphicsModEnabled:
          typeof parsed.graphicsModEnabled === 'boolean' ? parsed.graphicsModEnabled : true,
      };
    }
  } catch {
    // Ignore storage error
  }
  return {
    playerName: 'Badel',
    selectedBikeId: 'sanili125',
    ownedBikes: ['sanili125'],
    moneyFcfa: 1500,
    momoBalanceFcfa: 0,
    tripsCompleted: 0,
    condition: 100,
    upgrades: { engineLevel: 1, tiresLevel: 1, suspensionLevel: 1, brakesLevel: 1 },
    steeringSensitivity: 0.2,
    graphicsQuality: 'medium',
    graphicsModEnabled: true,
  };
}

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  playerName: 'Badel',
  selectedBikeId: 'sanili125',
  speedKmh: 0,
  rpm: 1450,
  gear: 1,
  fuel: 92,
  energy: 100,
  dirtLevel: 12,
  condition: 100,
  engineTemp: 78,
  leanDeg: 0,
  wheelieActive: false,
  moneyFcfa: 1500,
  momoBalanceFcfa: 0,
  tripsCompleted: 0,
  totalKm: 0,
  currentDistrict: 'Bonamoussadi',
  surfaceType: 'asphalt',
  activeMission: null,
  parcelMission: null,
  chronoChallenge: null,
  pendingOffer: null,
  brawlState: null,
  introCinematic: null,
  eventCinematic: null,
  distanceToTargetMeters: 0,
  nearStop: null,
  nearFuelStation: false,
  refuelingActive: false,
  nearFoodStall: false,
  nearCarWash: false,
  nearMomoKiosk: false,
  nearMarketStand: false,
  isOnFoot: false,
  nearOwnBike: false,
  brokenMotoHelp: null,
  policeAlert: null,
  radioPlaying: false,
  graphicsModEnabled: true,
  cameraMode: 'cockpit',
  gearMode: 'auto',
  headlights: true,
  blinkerLeft: false,
  blinkerRight: false,
  hazardWarning: null,
  clientSpeech: null,
  timeOfDayHours: 14.5,
  isNight: false,
  isRaining: false,
  rainIntensity: 0,
  screenWaterLevel: 0,
  lightningFlash: 0,
  radar: {
    player: { x: 0, z: -6, yaw: 0 },
    target: null,
    pois: [],
    traffic: [],
  },
};

function formatTimeHours(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}`;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MotoSimulatorEngine | null>(null);

  const [saved] = useState<SavedProgress>(() => loadSavedProgress());
  const [showSplash, setShowSplash] = useState(true);
  const [playerName, setPlayerName] = useState(saved.playerName);
  const [ownedBikes, setOwnedBikes] = useState<BikeModelId[]>(saved.ownedBikes);
  const [selectedBikeId, setSelectedBikeId] = useState<BikeModelId>(saved.selectedBikeId);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    ...INITIAL_TELEMETRY,
    playerName: saved.playerName,
    selectedBikeId: saved.selectedBikeId,
    moneyFcfa: saved.moneyFcfa,
    momoBalanceFcfa: saved.momoBalanceFcfa,
    tripsCompleted: saved.tripsCompleted,
    condition: saved.condition,
  });
  const [upgrades, setUpgrades] = useState<BikeUpgrades>(saved.upgrades);
  const [sensitivity, setSensitivity] = useState<number>(saved.steeringSensitivity);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(saved.graphicsQuality);
  const [graphicsMod, setGraphicsMod] = useState<boolean>(saved.graphicsModEnabled);
  const [screenTilt, setScreenTilt] = useState(true);
  const [gyroTilt, setGyroTilt] = useState(false);
  const [muted, setMuted] = useState(false);
  const [radioOn, setRadioOn] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const [toast, setToast] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [roadOutline, setRoadOutline] = useState<Array<{ x: number; z: number }>>([]);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new MotoSimulatorEngine(
      container,
      {
        onTelemetry: (snap) => setTelemetry(snap),
        onEventToast: (msg) => showToast(msg),
        onWebGLContextLost: (lost) => setContextLost(lost),
      },
      saved,
    );
    engineRef.current = engine;
    setRoadOutline(engine.getRoadOutline());

    const onTab = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onTab);

    return () => {
      window.removeEventListener('keydown', onTab);
      engine.dispose();
      engineRef.current = null;
    };
  }, [saved, showToast]);

  useEffect(() => {
    try {
      const payload: SavedProgress = {
        playerName,
        selectedBikeId,
        ownedBikes,
        moneyFcfa: telemetry.moneyFcfa,
        momoBalanceFcfa: telemetry.momoBalanceFcfa,
        tripsCompleted: telemetry.tripsCompleted,
        condition: telemetry.condition,
        upgrades,
        steeringSensitivity: sensitivity,
        graphicsQuality,
        graphicsModEnabled: graphicsMod,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage error
    }
  }, [
    playerName,
    selectedBikeId,
    ownedBikes,
    telemetry.moneyFcfa,
    telemetry.momoBalanceFcfa,
    telemetry.tripsCompleted,
    telemetry.condition,
    upgrades,
    sensitivity,
    graphicsQuality,
    graphicsMod,
  ]);

  const handleStartGame = (enteredName: string) => {
    setPlayerName(enteredName);
    setShowSplash(false);
    if (
      typeof document !== 'undefined' &&
      touchEnabled &&
      document.documentElement.requestFullscreen
    ) {
      document.documentElement.requestFullscreen().catch(() => undefined);
    }
    engineRef.current?.startAdventure(enteredName);
  };

  const handleTouchInput = useCallback((partial: Partial<ControlInputs>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleShiftGear = useCallback((delta: 1 | -1) => {
    engineRef.current?.shiftGear(delta);
  }, []);

  const handleSensitivityChange = (val: number) => {
    setSensitivity(val);
    engineRef.current?.setSteeringSensitivity(val);
  };

  const handleQualityChange = (q: GraphicsQuality) => {
    setGraphicsQuality(q);
    engineRef.current?.applyGraphicsQuality(q);
  };

  const handleToggleGraphicsMod = (val: boolean) => {
    setGraphicsMod(val);
    engineRef.current?.setGraphicsModEnabled(val);
  };

  const handleToggleScreenTilt = (val: boolean) => {
    setScreenTilt(val);
    engineRef.current?.setScreenTiltEnabled(val);
  };

  const handleToggleGyroTilt = async (val: boolean) => {
    if (
      val &&
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
        .requestPermission === 'function'
    ) {
      try {
        const res = await (
          DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }
        ).requestPermission();
        if (res !== 'granted') return;
      } catch {
        return;
      }
    }
    setGyroTilt(val);
    engineRef.current?.setGyroTiltEnabled(val);
  };

  const handleToggleMute = () => {
    engineRef.current?.unlockAudio();
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const handleToggleRadio = () => {
    engineRef.current?.unlockAudio();
    const next = !radioOn;
    setRadioOn(next);
    engineRef.current?.setRadioEnabled(next);
    showToast(next ? 'Radio Makossa activée' : 'Radio coupée');
  };

  const handleCameraSwitch = (mode?: CameraViewMode) => {
    engineRef.current?.unlockAudio();
    if (mode) engineRef.current?.setCameraMode(mode);
    else engineRef.current?.cycleCamera();
  };

  const handleGearModeToggle = (mode: GearMode) => {
    engineRef.current?.setGearMode(mode);
  };

  const handleBuyUpgrade = (key: keyof BikeUpgrades, cost: number) => {
    if (telemetry.moneyFcfa < cost || upgrades[key] >= 4) return;
    const nextUpgrades = { ...upgrades, [key]: upgrades[key] + 1 };
    const nextMoney = telemetry.moneyFcfa - cost;
    setUpgrades(nextUpgrades);
    engineRef.current?.applyUpgrades(nextUpgrades, nextMoney);
    showToast('Amélioration installée au garage !');
  };

  const handleRepairBike = (cost: number) => {
    if (telemetry.moneyFcfa < cost || telemetry.condition >= 98) return;
    const nextMoney = telemetry.moneyFcfa - cost;
    engineRef.current?.applyUpgrades(upgrades, nextMoney, 100);
    showToast('Moto réparée à 100 % !');
  };

  const handleSelectOrBuyBike = (bikeId: BikeModelId, cost: number) => {
    const isOwned = ownedBikes.includes(bikeId);
    if (!isOwned) {
      if (telemetry.moneyFcfa < cost) return;
      const nextMoney = telemetry.moneyFcfa - cost;
      setOwnedBikes((prev) => [...prev, bikeId]);
      setSelectedBikeId(bikeId);
      engineRef.current?.selectBikeModel(bikeId, nextMoney);
      const spec = BIKE_MODELS.find((b) => b.id === bikeId);
      showToast(`Nouvelle moto achetée : ${spec?.name ?? bikeId} !`);
    } else {
      setSelectedBikeId(bikeId);
      engineRef.current?.selectBikeModel(bikeId);
      const spec = BIKE_MODELS.find((b) => b.id === bikeId);
      showToast(`Vous conduisez : ${spec?.name ?? bikeId}`);
    }
  };

  const mission = telemetry.activeMission;
  const missionTargetName = mission
    ? mission.status === 'boarding'
      ? `${mission.passengerName} monte sur la moto...`
      : `Déposer ${mission.passengerName} à ${mission.dropoffStop.name}`
    : 'Conduite libre · Clients facultatifs aux arrêts';

  const activeBikeSpec = BIKE_MODELS.find((b) => b.id === selectedBikeId) ?? BIKE_MODELS[0];
  const cameraLabel =
    telemetry.cameraMode === 'cockpit'
      ? 'Guidon'
      : telemetry.cameraMode === 'chase'
        ? 'Extérieure'
        : telemetry.cameraMode === 'low'
          ? 'Basse'
          : 'Cinéma';
  const gearLabel =
    telemetry.gear === 0 ? 'N' : telemetry.gear === -1 ? 'R' : String(telemetry.gear);

  const inIntro = Boolean(telemetry.introCinematic?.active);
  const inEventCin = Boolean(telemetry.eventCinematic?.active);
  const inBrawl = Boolean(telemetry.brawlState?.active);
  const showLetterbox = inIntro || inEventCin || telemetry.cameraMode === 'cinematic';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {telemetry.lightningFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 bg-sky-100"
          style={{ opacity: Math.min(0.35, telemetry.lightningFlash * 0.35) }}
        />
      )}

      <RainOverlay waterLevel={telemetry.screenWaterLevel} />

      {/* 2.35:1 Cinema Letterbox Bars */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-10 bg-black transition-all duration-500 ${
          showLetterbox ? 'h-9 sm:h-11' : 'h-0'
        }`}
      />
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-black transition-all duration-500 ${
          showLetterbox ? 'h-9 sm:h-11' : 'h-0'
        }`}
      />

      {!showSplash && !inIntro && !inBrawl && !inEventCin && (
        <RadarMap
          roadOutline={roadOutline}
          radar={telemetry.radar}
          district={telemetry.currentDistrict}
        />
      )}

      <LaunchSplash
        visible={showSplash}
        defaultName={playerName}
        onStart={handleStartGame}
      />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950/95 p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-amber-400">
            Rendu 3D suspendu
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-300">
            Le contexte graphique a été interrompu par votre appareil.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-zinc-950"
          >
            Recharger la session
          </button>
        </div>
      )}

      {/* Intro Hangout Cinematic Subtitles */}
      {!showSplash && inIntro && telemetry.introCinematic && (
        <div className="fixed inset-x-0 bottom-12 z-30 flex flex-col items-center gap-3 px-4">
          <div className="w-full max-w-xl rounded-2xl border border-amber-500/50 bg-zinc-950/94 px-5 py-4 text-center shadow-2xl">
            <p className="text-xs font-bold tracking-wider text-amber-400 uppercase">
              {telemetry.introCinematic.speaker}
            </p>
            <p className="mt-1.5 text-sm font-medium text-zinc-100 sm:text-base">
              {telemetry.introCinematic.subtitle}
            </p>
            <div className="mt-3 flex items-center justify-between gap-4">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-amber-500 transition-all duration-75"
                  style={{ width: `${Math.round(telemetry.introCinematic.progress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.skipCinematic()}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
              >
                Passer (Espace)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Event Cutscene Banner */}
      {!showSplash && !inIntro && inEventCin && telemetry.eventCinematic && (
        <div className="fixed inset-x-0 bottom-12 z-30 flex flex-col items-center px-4">
          <div className="w-full max-w-lg rounded-2xl border border-amber-400/60 bg-zinc-950/92 px-5 py-3.5 text-center shadow-2xl">
            <p className="text-[11px] font-bold tracking-widest text-amber-400 uppercase">
              {telemetry.eventCinematic.title}
            </p>
            <p className="mt-1 text-sm font-medium text-zinc-100">
              {telemetry.eventCinematic.subtitle}
            </p>
            <div className="mt-2.5 flex items-center gap-3">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${Math.round(telemetry.eventCinematic.progress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.skipEventCinematic()}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-800"
              >
                Passer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Navigation & Mission Header */}
      {!showSplash && !inIntro && (
        <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-4 border-b border-zinc-800/80 bg-zinc-950/88 px-4 py-2.5 sm:px-6">
          <div className="pointer-events-auto flex min-w-0 items-center gap-3">
            <span className="font-display text-base font-bold tracking-tight text-amber-400 whitespace-nowrap shrink-0 sm:text-lg">
              {telemetry.playerName} · Motoman
            </span>
            <div className="hidden md:flex items-center gap-2 truncate text-xs text-zinc-300">
              <span className="font-semibold text-zinc-100">{telemetry.currentDistrict}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{missionTargetName}</span>
              {mission && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-amber-400">
                    {telemetry.distanceToTargetMeters} m · {mission.fareFcfa} FCFA
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="pointer-events-auto hidden sm:flex items-center gap-3 text-xs font-mono-tabular">
            <span className="flex items-center gap-1 text-zinc-300 whitespace-nowrap">
              {telemetry.isNight ? (
                <Moon className="h-3.5 w-3.5 text-sky-400" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-amber-300" />
              )}
              {formatTimeHours(telemetry.timeOfDayHours)}
              {telemetry.isRaining && <CloudRain className="ml-1 h-3.5 w-3.5 text-sky-300" />}
            </span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="font-bold text-amber-400 whitespace-nowrap">
              {telemetry.moneyFcfa.toLocaleString('fr-FR')} FCFA
            </span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="flex items-center gap-1 text-zinc-300 whitespace-nowrap">
              <Fuel className="h-3.5 w-3.5 text-zinc-400" />
              {telemetry.fuel}%
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleCameraSwitch()}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
              title="Changer de caméra (C)"
            >
              <Camera className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">{cameraLabel}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleCameraSwitch(telemetry.cameraMode === 'cinematic' ? 'chase' : 'cinematic')
              }
              className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium whitespace-nowrap ${
                telemetry.cameraMode === 'cinematic'
                  ? 'border-amber-400/80 bg-amber-500/20 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Mode Caméra Cinéma"
            >
              <Film className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleHeavyRain()}
              className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium whitespace-nowrap ${
                telemetry.isRaining
                  ? 'border-sky-400/80 bg-sky-500/20 text-sky-200'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Déclencher / Arrêter la Pluie Forte"
            >
              <CloudRain className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden xl:inline">{telemetry.isRaining ? 'Orage' : 'Pluie'}</span>
            </button>

            <button
              type="button"
              onClick={() => setGarageOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
              title={activeBikeSpec.name}
            >
              <Wrench className="h-3.5 w-3.5 text-zinc-300" />
              <span className="hidden sm:inline">Garage</span>
            </button>

            <button
              type="button"
              onClick={() =>
                telemetry.chronoChallenge?.active
                  ? engineRef.current?.cancelChronoChallenge()
                  : engineRef.current?.startChronoChallenge()
              }
              className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium whitespace-nowrap ${
                telemetry.chronoChallenge?.active
                  ? 'border-orange-500/70 bg-orange-500/20 text-orange-200'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Défi Chrono Douala (+1 400 FCFA)"
            >
              <Timer className="h-3.5 w-3.5 text-orange-400" />
              <span className="hidden lg:inline">
                {telemetry.chronoChallenge?.active ? 'Stop Chrono' : 'Chrono'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                telemetry.parcelMission
                  ? engineRef.current?.cancelParcelMission()
                  : engineRef.current?.startParcelMission()
              }
              className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium whitespace-nowrap ${
                telemetry.parcelMission
                  ? 'border-purple-500/70 bg-purple-500/20 text-purple-200'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Livraison Colis Express"
            >
              <Package className="h-3.5 w-3.5 text-purple-400" />
              <span className="hidden lg:inline">
                {telemetry.parcelMission ? 'Annuler Colis' : 'Colis'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleRadio}
              className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium ${
                radioOn
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Radio Makossa Moto Wewa"
            >
              <Music className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setTouchEnabled((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                touchEnabled
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Tactile</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                settingsOpen
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Options & Qualité graphique"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              className="flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800"
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </header>
      )}

      {/* Mobile Compact Mission Strip */}
      {!showSplash && !inIntro && (
        <div className="pointer-events-none fixed inset-x-0 top-12 z-10 flex justify-center px-3 md:hidden">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/90 px-3 py-1 text-center text-xs text-zinc-200">
            <span>{telemetry.currentDistrict}</span>
            <span className="mx-1.5 text-zinc-600">·</span>
            <span>{telemetry.moneyFcfa.toLocaleString('fr-FR')} F</span>
            {mission && (
              <span className="ml-1.5 font-mono-tabular text-amber-400">
                ({telemetry.distanceToTargetMeters} m)
              </span>
            )}
          </div>
        </div>
      )}

      {/* Live Events, Optional Client Offer & Negotiation, Brawl Combat, Activities, Fuel & Rescue */}
      {!showSplash &&
        !inIntro &&
        (toast ||
          telemetry.clientSpeech ||
          telemetry.hazardWarning ||
          telemetry.policeAlert ||
          telemetry.nearFuelStation ||
          telemetry.nearFoodStall ||
          telemetry.nearCarWash ||
          telemetry.nearMomoKiosk ||
          telemetry.nearMarketStand ||
          telemetry.chronoChallenge ||
          telemetry.parcelMission ||
          telemetry.brokenMotoHelp ||
          telemetry.pendingOffer ||
          telemetry.brawlState) && (
          <div className="pointer-events-none fixed inset-x-0 top-20 z-20 flex flex-col items-center gap-2 px-4">
            {telemetry.chronoChallenge?.active && (
              <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-orange-500/70 bg-zinc-950/94 px-4 py-1.5 text-xs text-orange-100 shadow-lg">
                <Timer className="h-4 w-4 text-orange-400 shrink-0" />
                <span>
                  <strong className="text-orange-300">
                    Sprint Chrono → {telemetry.chronoChallenge.targetStop.name}
                  </strong>{' '}
                  ·{' '}
                  <span className="font-mono-tabular font-bold text-amber-400">
                    {Math.max(0, Math.ceil(telemetry.chronoChallenge.timeLeftSec))}s
                  </span>{' '}
                  (+{telemetry.chronoChallenge.rewardFcfa} F)
                </span>
              </div>
            )}
            {telemetry.parcelMission && (
              <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-purple-500/60 bg-zinc-950/94 px-4 py-1.5 text-xs text-purple-100 shadow-lg">
                <Package className="h-4 w-4 text-purple-400 shrink-0" />
                <span>
                  <strong className="text-purple-300">{telemetry.parcelMission.title}</strong> →{' '}
                  {telemetry.parcelMission.dropoffStop.name} ·{' '}
                  <span className="font-mono-tabular font-bold text-amber-400">
                    {Math.max(0, Math.ceil(telemetry.parcelMission.timeLeftSec))}s
                  </span>{' '}
                  (+{telemetry.parcelMission.rewardFcfa} F)
                </span>
              </div>
            )}
            {telemetry.clientSpeech && (
              <div className="max-w-lg rounded-xl border border-amber-500/50 bg-zinc-950/94 px-4 py-2 text-center text-xs font-medium text-amber-100 shadow-xl">
                {telemetry.clientSpeech}
              </div>
            )}
            {toast && (
              <div className="rounded-lg border border-emerald-500/50 bg-zinc-950/92 px-4 py-1.5 text-xs font-semibold text-emerald-300 shadow-lg">
                {toast}
              </div>
            )}
            {telemetry.policeAlert && (
              <div className="rounded-lg border border-blue-500/60 bg-zinc-950/94 px-4 py-1.5 text-xs font-semibold text-blue-300 shadow-lg">
                {telemetry.policeAlert}
              </div>
            )}
            {telemetry.hazardWarning && (
              <div className="rounded-lg border border-amber-500/50 bg-zinc-950/92 px-4 py-1.5 text-xs font-semibold text-amber-300 shadow-lg">
                {telemetry.hazardWarning}
              </div>
            )}
            {telemetry.nearFuelStation && (
              <div className="rounded-lg border border-sky-500/50 bg-zinc-950/92 px-4 py-1.5 text-xs font-medium text-sky-300 shadow-lg">
                {telemetry.refuelingActive
                  ? 'Le pompiste remplit votre réservoir...'
                  : 'Station-service : arrêtez-vous (< 8 km/h) pour que le pompiste serve l’essence'}
              </div>
            )}
            {telemetry.nearFoodStall && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-orange-500/60 bg-zinc-950/95 px-4 py-2 text-xs text-zinc-100 shadow-xl">
                <span className="flex items-center gap-1.5 font-semibold text-orange-300">
                  <Utensils className="h-3.5 w-3.5" />
                  Braise Chez Tantie (Énergie {telemetry.energy}%)
                </span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.buyFood('beignets')}
                  className="rounded-lg bg-amber-500 px-2.5 py-1 font-semibold text-zinc-950 hover:bg-amber-400"
                >
                  Beignets-Haricot 200 F
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.buyFood('braise')}
                  className="rounded-lg bg-orange-600 px-2.5 py-1 font-semibold text-white hover:bg-orange-500"
                >
                  Poisson Braisé 500 F
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.buyFood('jus')}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 font-semibold text-rose-300 hover:bg-zinc-800"
                >
                  Jus Foléré 150 F
                </button>
              </div>
            )}
            {telemetry.nearCarWash && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-sky-500/60 bg-zinc-950/95 px-4 py-2 text-xs text-zinc-100 shadow-xl">
                <span className="flex items-center gap-1.5 font-semibold text-sky-300">
                  <Droplets className="h-3.5 w-3.5" />
                  Laverie Auto-Moto (Propreté {Math.max(0, 100 - telemetry.dirtLevel)}%)
                </span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.washBike()}
                  className="rounded-lg bg-sky-600 px-3 py-1 font-semibold text-white hover:bg-sky-500"
                >
                  Laver la moto (250 F)
                </button>
              </div>
            )}
            {telemetry.nearMomoKiosk && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-yellow-400/70 bg-zinc-950/95 px-4 py-2 text-xs text-zinc-100 shadow-xl">
                <span className="flex items-center gap-1.5 font-semibold text-yellow-300">
                  <Wallet className="h-3.5 w-3.5" />
                  Kiosque Mobile Money (Compte : {telemetry.momoBalanceFcfa.toLocaleString('fr-FR')} F)
                </span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.depositMomo(500)}
                  className="rounded-lg bg-yellow-400 px-2.5 py-1 font-semibold text-zinc-950 hover:bg-yellow-300"
                >
                  Déposer 500 F
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.depositMomo(telemetry.moneyFcfa)}
                  className="rounded-lg bg-amber-500 px-2.5 py-1 font-semibold text-zinc-950 hover:bg-amber-400"
                >
                  Tout déposer
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.withdrawMomo(500)}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 font-semibold text-zinc-200 hover:bg-zinc-800"
                >
                  Retirer 500 F
                </button>
              </div>
            )}
            {telemetry.nearMarketStand && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-emerald-500/60 bg-zinc-950/95 px-4 py-2 text-xs text-zinc-100 shadow-xl">
                <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                  <Wrench className="h-3.5 w-3.5" />
                  Marché Central &amp; Pièces Moto (État {telemetry.condition}%)
                </span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.buyMarketService('tuneup')}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
                >
                  Révision moteur 150 F
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.buyMarketService('tires')}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 font-semibold text-emerald-200 hover:bg-zinc-800"
                >
                  Pneus &amp; Chaîne 80 F
                </button>
              </div>
            )}

            {/* Optional Client Offer & Price Negotiation Card */}
            {telemetry.pendingOffer && (
              <div className="pointer-events-auto w-full max-w-lg rounded-2xl border border-amber-500/60 bg-zinc-950/96 p-4 text-xs text-zinc-100 shadow-2xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-amber-400">
                    {telemetry.pendingOffer.passengerName} → {telemetry.pendingOffer.dropoffStop.name}
                  </span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    {telemetry.pendingOffer.proposedFcfa} FCFA ({telemetry.pendingOffer.distanceMeters} m)
                  </span>
                </div>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    telemetry.pendingOffer.isRude ? 'font-semibold text-red-300' : 'text-zinc-200'
                  }`}
                >
                  {telemetry.pendingOffer.message}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.acceptOffer()}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                  >
                    Accepter ({telemetry.pendingOffer.proposedFcfa} F)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.negotiateOffer()}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-zinc-950 hover:bg-amber-400"
                  >
                    Discuter prix (+150 F)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.refuseOffer()}
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-medium text-zinc-300 hover:bg-zinc-800"
                  >
                    Refuser
                  </button>
                  {telemetry.pendingOffer.canFight && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.startBrawl()}
                      className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white hover:bg-red-500"
                    >
                      <Swords className="h-3.5 w-3.5" />
                      Descendre &amp; Bagarre !
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 1v1 Street Brawl Combat HUD */}
            {telemetry.brawlState?.active && (
              <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-red-500/70 bg-zinc-950/96 p-4 text-xs text-zinc-100 shadow-2xl">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between font-bold text-emerald-400">
                      <span>{telemetry.playerName}</span>
                      <span>{telemetry.brawlState.playerHp} PV</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-100"
                        style={{ width: `${telemetry.brawlState.playerHp}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between font-bold text-red-400">
                      <span>{telemetry.brawlState.opponentName}</span>
                      <span>{telemetry.brawlState.opponentHp} PV</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full bg-red-500 transition-all duration-100"
                        style={{ width: `${telemetry.brawlState.opponentHp}%` }}
                      />
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-center font-medium text-amber-200">
                  {telemetry.brawlState.lastActionText}
                  {telemetry.brawlState.comboCount > 1 && (
                    <span className="ml-2 font-bold text-emerald-400">
                      (Combo x{telemetry.brawlState.comboCount})
                    </span>
                  )}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.brawlAttack()}
                    className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 font-bold text-white hover:bg-red-500 active:scale-95"
                  >
                    <Swords className="h-4 w-4" />
                    Frapper (J)
                  </button>
                  <button
                    type="button"
                    disabled={!telemetry.brawlState.heavyReady}
                    onClick={() => engineRef.current?.brawlHeavyAttack()}
                    className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-bold active:scale-95 ${
                      telemetry.brawlState.heavyReady
                        ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                    Coup Puissant (L)
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.brawlSetBlocking(true)}
                    onPointerUp={() => engineRef.current?.brawlSetBlocking(false)}
                    onPointerLeave={() => engineRef.current?.brawlSetBlocking(false)}
                    className={`flex items-center gap-1.5 rounded-lg border px-3.5 py-2 font-bold ${
                      telemetry.brawlState.playerBlocking
                        ? 'border-sky-400 bg-sky-600 text-white'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                    }`}
                  >
                    <Shield className="h-4 w-4" />
                    Parer (K)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.endBrawl()}
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-300 hover:bg-zinc-800"
                  >
                    Arrêter
                  </button>
                </div>
              </div>
            )}

            {/* Broken-Down Moto Rescue Card */}
            {telemetry.brokenMotoHelp && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-500/60 bg-zinc-950/95 px-3.5 py-2 text-xs text-zinc-100 shadow-xl">
                {telemetry.brokenMotoHelp.status === 'waiting_help' && (
                  <>
                    <span className="font-semibold text-amber-300">
                      Moto en panne ({telemetry.brokenMotoHelp.driverName} ·{' '}
                      {telemetry.brokenMotoHelp.distanceToPlayer} m)
                    </span>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.helpBrokenMoto('repair')}
                      className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Réparer moteur (+650 FCFA)
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.helpBrokenMoto('tow')}
                      className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 font-semibold text-zinc-950 hover:bg-amber-400"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Remorquer au Garage (+1 200 FCFA)
                    </button>
                  </>
                )}
                {telemetry.brokenMotoHelp.status === 'repairing' && (
                  <span className="font-semibold text-emerald-300">
                    Réparation du moteur de {telemetry.brokenMotoHelp.driverName} en cours...
                  </span>
                )}
                {telemetry.brokenMotoHelp.status === 'towing' && (
                  <>
                    <span className="font-semibold text-amber-300">
                      Remorquage vers Garage Moto Express ({telemetry.brokenMotoHelp.distanceToGarage} m)
                    </span>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.helpBrokenMoto('tow')}
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-zinc-300 hover:bg-zinc-800"
                    >
                      Détacher
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

      {/* Options & Graphics Settings Drawer */}
      {settingsOpen && (
        <div className="fixed right-4 top-14 z-30 w-84 rounded-xl border border-zinc-800 bg-zinc-950/95 p-4 text-xs text-zinc-200 shadow-2xl max-h-[82vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
            <h3 className="font-display text-sm font-bold text-zinc-100">
              Options &amp; Conduite
            </h3>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="text-zinc-400 hover:text-zinc-100"
            >
              Fermer
            </button>
          </div>

          <div className="mt-3 space-y-3.5">
            <div>
              <span className="block font-medium text-zinc-300">Qualité graphique (PC / Mobile)</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-zinc-900 p-1">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleQualityChange(q)}
                    className={`rounded-md py-1.5 font-medium transition-colors ${
                      graphicsQuality === q
                        ? 'bg-amber-500 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {q === 'low' ? 'Faible' : q === 'medium' ? 'Moyen' : 'Élevé'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="sens-slider" className="font-medium text-zinc-300">
                  Sensibilité direction
                </label>
                <span className="font-mono-tabular font-bold text-amber-400">
                  {Math.round(sensitivity * 100)}%
                </span>
              </div>
              <input
                id="sens-slider"
                type="range"
                min={0.08}
                max={0.68}
                step={0.02}
                value={sensitivity}
                onChange={(e) => handleSensitivityChange(parseFloat(e.target.value))}
                className="mt-1.5 w-full accent-amber-500"
              />
              <div className="mt-0.5 flex justify-between text-[11px] text-zinc-500">
                <span>Très réduite (Réaliste)</span>
                <span>Vive</span>
              </div>
            </div>

            <div className="space-y-2 border-t border-zinc-800 pt-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  Mod Graphique Réaliste (Bloom &amp; PBR)
                </span>
                <input
                  type="checkbox"
                  checked={graphicsMod}
                  onChange={(e) => handleToggleGraphicsMod(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-zinc-300">Inclinaison réaliste de l’écran</span>
                <input
                  type="checkbox"
                  checked={screenTilt}
                  onChange={(e) => handleToggleScreenTilt(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-zinc-300">Direction par inclinaison (Gyroscope)</span>
                <input
                  type="checkbox"
                  checked={gyroTilt}
                  onChange={(e) => void handleToggleGyroTilt(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
            </div>

            <div>
              <span className="block font-medium text-zinc-300">Boîte de vitesses</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-zinc-900 p-1">
                <button
                  type="button"
                  onClick={() => handleGearModeToggle('auto')}
                  className={`rounded-md py-1.5 font-medium transition-colors ${
                    telemetry.gearMode === 'auto'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Automatique
                </button>
                <button
                  type="button"
                  onClick={() => handleGearModeToggle('manual')}
                  className={`rounded-md py-1.5 font-medium transition-colors ${
                    telemetry.gearMode === 'manual'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Manuelle (Q/E)
                </button>
              </div>
            </div>

            <div className="border-t border-zinc-800 pt-2.5 text-[11px] text-zinc-400 space-y-1">
              <div className="flex justify-between">
                <span>Gaz / Frein (ou marcher)</span>
                <span className="font-mono-tabular text-zinc-200">W / S ou ↑ / ↓</span>
              </div>
              <div className="flex justify-between">
                <span>Direction (toutes directions)</span>
                <span className="font-mono-tabular text-zinc-200">A / D ou ← / →</span>
              </div>
              <div className="flex justify-between">
                <span>Cabrer moto / Sprint à pied</span>
                <span className="font-mono-tabular text-zinc-200">Shift</span>
              </div>
              <div className="flex justify-between">
                <span>Descendre / Remonter moto</span>
                <span className="font-mono-tabular text-zinc-200">F</span>
              </div>
              <div className="flex justify-between">
                <span>Bagarre : Frappe / Puissant / Parade</span>
                <span className="font-mono-tabular text-zinc-200">J / L / K</span>
              </div>
              <div className="flex justify-between">
                <span>Caméra / Phares / Klaxon</span>
                <span className="font-mono-tabular text-zinc-200">C / L / H</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {touchEnabled && !showSplash && !inIntro && !inBrawl && (
        <TouchControls
          onInput={handleTouchInput}
          onShiftGear={handleShiftGear}
          gearMode={telemetry.gearMode}
          gear={telemetry.gear}
        />
      )}

      {/* Collapsible Bottom Telemetry & Instrument Dock */}
      {!showSplash && !inIntro && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 transition-transform duration-200 ${
            touchEnabled ? 'bottom-36 sm:bottom-5' : 'bottom-4'
          } ${dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'}`}
        >
          <div className="pointer-events-auto flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              className="flex items-center gap-1 rounded-t-lg border border-b-0 border-zinc-800 bg-zinc-950/92 px-3 py-0.5 text-[11px] font-medium text-zinc-400 hover:text-zinc-100"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>Afficher tableau</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>Masquer</span>
                </>
              )}
            </button>

            <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/92 px-4 py-2.5 shadow-2xl sm:gap-5">
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-3xl font-bold leading-none text-zinc-100 font-mono-tabular">
                  {telemetry.speedKmh}
                </span>
                <span className="text-xs font-medium text-zinc-400">km/h</span>
                <span className="ml-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono-tabular text-xs font-bold text-amber-400">
                  {gearLabel}
                </span>
              </div>

              <div className="hidden sm:flex flex-col gap-1 w-40">
                <div className="flex justify-between text-[11px] font-mono-tabular text-zinc-400">
                  <span>{(telemetry.rpm / 1000).toFixed(1)}k tr/m</span>
                  <span>État {telemetry.condition}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full transition-all duration-75 ${
                      telemetry.rpm > 8200 ? 'bg-red-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.min(100, (telemetry.rpm / 10000) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono-tabular text-zinc-400">
                  <span className="text-emerald-400">Énergie {telemetry.energy}%</span>
                  <span className="text-sky-400">Propre {Math.max(0, 100 - telemetry.dirtLevel)}%</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleBlinker('left')}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                    telemetry.blinkerLeft
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Clignotant gauche (Z)"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleBlinker('right')}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                    telemetry.blinkerRight
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Clignotant droit (X)"
                >
                  ▶
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleHeadlights()}
                  className={`rounded-lg border p-1.5 ${
                    telemetry.headlights
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Phares (L)"
                  aria-label="Phares"
                >
                  <Lightbulb className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onPointerDown={() => handleTouchInput({ horn: true })}
                  onPointerUp={() => handleTouchInput({ horn: false })}
                  onPointerLeave={() => handleTouchInput({ horn: false })}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 active:bg-amber-500 active:text-zinc-950"
                  title="Klaxon (H)"
                >
                  Klaxon
                </button>

                {!telemetry.isOnFoot && (
                  <button
                    type="button"
                    onPointerDown={() => handleTouchInput({ wheelie: true })}
                    onPointerUp={() => handleTouchInput({ wheelie: false })}
                    onPointerLeave={() => handleTouchInput({ wheelie: false })}
                    className={`hidden md:inline-flex rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      telemetry.wheelieActive
                        ? 'border-amber-400 bg-amber-500 text-zinc-950'
                        : 'border-zinc-800 bg-zinc-900 text-amber-300 hover:bg-zinc-800'
                    }`}
                    title="Cabrer la moto (Shift)"
                  >
                    Cabrer
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleOnFoot()}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    telemetry.isOnFoot
                      ? 'border-emerald-500/70 bg-emerald-600/20 text-emerald-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  }`}
                  title="Descendre / Remonter sur la moto (F)"
                >
                  {telemetry.isOnFoot ? (
                    <>
                      <Bike className="h-3.5 w-3.5" />
                      <span>Remonter</span>
                    </>
                  ) : (
                    <>
                      <Footprints className="h-3.5 w-3.5" />
                      <span>Descendre</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.resetToRoad()}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-zinc-100"
                  title="Recentrer sur l’avenue (R)"
                  aria-label="Recentrer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <GarageModal
        open={garageOpen}
        onClose={() => setGarageOpen(false)}
        moneyFcfa={telemetry.moneyFcfa}
        condition={telemetry.condition}
        upgrades={upgrades}
        selectedBikeId={selectedBikeId}
        ownedBikes={ownedBikes}
        onBuyUpgrade={handleBuyUpgrade}
        onRepair={handleRepairBike}
        onSelectOrBuyBike={handleSelectOrBuyBike}
      />

      {!isOnline && (
        <div className="pointer-events-none fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-500/60 bg-zinc-950/95 px-3 py-1.5 text-xs font-semibold text-amber-300 shadow-lg">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Mode Hors-Ligne — Jeu actif</span>
        </div>
      )}
    </div>
  );
}
