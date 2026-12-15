import React, { useState } from 'react';
import { Bike, Check, Wrench, X } from 'lucide-react';
import { BIKE_MODELS, BikeModelId, BikeUpgrades } from '../types/game';

interface GarageModalProps {
  open: boolean;
  onClose: () => void;
  moneyFcfa: number;
  condition: number;
  upgrades: BikeUpgrades;
  selectedBikeId: BikeModelId;
  ownedBikes: BikeModelId[];
  onBuyUpgrade: (key: keyof BikeUpgrades, cost: number) => void;
  onRepair: (cost: number) => void;
  onSelectOrBuyBike: (bikeId: BikeModelId, cost: number) => void;
}

const UPGRADE_ITEMS: Array<{
  key: keyof BikeUpgrades;
  title: string;
  desc: string;
  levels: string[];
  baseCost: number;
}> = [
  {
    key: 'engineLevel',
    title: 'Bloc Moteur',
    desc: 'Plus de couple pour grimper les collines et dépasser les bus.',
    levels: ['125cc Origine', '150cc Renforcé', '175cc Sport', '200cc Pro'],
    baseCost: 1200,
  },
  {
    key: 'tiresLevel',
    title: 'Pneus Tout-Terrain',
    desc: 'Adhérence améliorée sous la pluie, dans les flaques et quartiers difficiles.',
    levels: ['Urbains', 'Semi-Crampons', 'Pluie & Boue', 'Grip Compétition'],
    baseCost: 900,
  },
  {
    key: 'suspensionLevel',
    title: 'Amortisseurs & Fourche',
    desc: 'Absorbe les gros dos d’âne et les pistes dégradées des quartiers.',
    levels: ['Origine', 'Hydraulique +', 'Double Ressort', 'Renforcé Heavy'],
    baseCost: 1000,
  },
  {
    key: 'brakesLevel',
    title: 'Freinage Disque',
    desc: 'Freinage net aux feux rouges et face aux taxis jaunes.',
    levels: ['Tambour', 'Disque Avant', 'Disque Ventilé', 'Double Disque'],
    baseCost: 850,
  },
];

export const GarageModal: React.FC<GarageModalProps> = ({
  open,
  onClose,
  moneyFcfa,
  condition,
  upgrades,
  selectedBikeId,
  ownedBikes,
  onBuyUpgrade,
  onRepair,
  onSelectOrBuyBike,
}) => {
  const [tab, setTab] = useState<'mechanics' | 'bikes'>('mechanics');

  if (!open) return null;

  const damage = Math.max(0, 100 - condition);
  const repairCost = Math.max(150, Math.round(damage * 15));
  const needsRepair = condition < 98;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-zinc-100 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Wrench className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold tracking-tight">
              Garage &amp; Concession Moto Wewa
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-mono-tabular text-sm font-bold text-amber-400">
              {moneyFcfa.toLocaleString('fr-FR')} FCFA
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
              aria-label="Fermer le garage"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => setTab('mechanics')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              tab === 'mechanics'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Mécanique &amp; Pièces
          </button>
          <button
            type="button"
            onClick={() => setTab('bikes')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              tab === 'bikes'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Bike className="h-3.5 w-3.5" />
            Motos Wewa ({ownedBikes.length}/{BIKE_MODELS.length})
          </button>
        </div>

        {tab === 'mechanics' ? (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
              <div>
                <div className="text-xs font-medium text-zinc-400">État mécanique de la moto</div>
                <div className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-100">
                  {condition}%
                </div>
              </div>
              <button
                type="button"
                disabled={!needsRepair || moneyFcfa < repairCost}
                onClick={() => onRepair(repairCost)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  !needsRepair
                    ? 'bg-zinc-800 text-zinc-500 cursor-default'
                    : moneyFcfa >= repairCost
                      ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                {needsRepair ? `Réparer la moto · ${repairCost} FCFA` : 'Moto en parfait état'}
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {UPGRADE_ITEMS.map((item) => {
                const currentLvl = upgrades[item.key];
                const isMax = currentLvl >= 4;
                const cost = item.baseCost * currentLvl;
                const canAfford = !isMax && moneyFcfa >= cost;

                return (
                  <div
                    key={item.key}
                    className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/70 p-4"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-zinc-100">{item.title}</h3>
                        <span className="font-mono-tabular text-xs text-zinc-400">
                          Niv. {currentLvl}/4
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
                      <p className="mt-2 text-xs font-medium text-amber-400">
                        {item.levels[currentLvl - 1]}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(item.key, cost)}
                      className={`mt-4 w-full rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isMax
                          ? 'bg-zinc-800 text-zinc-500 cursor-default'
                          : canAfford
                            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                            : 'bg-zinc-800/80 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? 'Niveau Maximum' : `Améliorer · ${cost} FCFA`}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {BIKE_MODELS.map((bike) => {
              const isOwned = ownedBikes.includes(bike.id);
              const isSelected = selectedBikeId === bike.id;
              const canBuy = !isOwned && moneyFcfa >= bike.priceFcfa;

              return (
                <div
                  key={bike.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-zinc-800 bg-zinc-900/70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: `#${bike.tankColorHex.toString(16).padStart(6, '0')}` }}
                        />
                        <h3 className="text-sm font-bold text-zinc-100">{bike.name}</h3>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-amber-400" />}
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">{bike.subtitle}</p>
                    <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-mono-tabular text-zinc-300">
                      <span>Vitesse ×{bike.speedMult.toFixed(2)}</span>
                      <span>·</span>
                      <span>Couple ×{bike.torqueMult.toFixed(2)}</span>
                      {bike.tipBonusFcfa > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-400">+{bike.tipBonusFcfa} F/course</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSelected || (!isOwned && !canBuy)}
                    onClick={() => onSelectOrBuyBike(bike.id, isOwned ? 0 : bike.priceFcfa)}
                    className={`mt-4 w-full rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-emerald-600/30 text-emerald-300 cursor-default'
                        : isOwned
                          ? 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                          : canBuy
                            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                            : 'bg-zinc-800/80 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {isSelected
                      ? 'Moto sélectionnée'
                      : isOwned
                        ? 'Utiliser cette moto'
                        : `Acheter · ${bike.priceFcfa.toLocaleString('fr-FR')} FCFA`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
