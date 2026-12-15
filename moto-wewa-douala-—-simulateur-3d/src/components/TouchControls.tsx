import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { ControlInputs, GearMode } from '../types/game';

interface TouchControlsProps {
  onInput: (partial: Partial<ControlInputs>) => void;
  onShiftGear: (delta: 1 | -1) => void;
  gearMode: GearMode;
  gear: number;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onInput,
  onShiftGear,
  gearMode,
  gear,
}) => {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState(0); // -1 (left) to +1 (right) visually
  const [gasPressed, setGasPressed] = useState(false);
  const [brakePressed, setBrakePressed] = useState(false);
  const [wheeliePressed, setWheeliePressed] = useState(false);

  const updateSteerFromPointer = (clientX: number) => {
    const el = sliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const norm = ((clientX - rect.left) / rect.width) * 2 - 1; // -1 left .. +1 right
    const clamped = Math.max(-1, Math.min(1, norm));
    setKnobOffset(clamped);
    // analogSteer convention: +1 = left, -1 = right
    onInput({ analogSteer: -clamped });
  };

  const resetSteer = () => {
    setKnobOffset(0);
    onInput({ analogSteer: 0, steerLeft: 0, steerRight: 0 });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex items-end justify-between px-4 sm:px-6">
      {/* Left Thumb: Smooth Steering Pad & Precision Slider */}
      <div className="pointer-events-auto flex flex-col gap-2">
        <div
          ref={sliderRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateSteerFromPointer(e.clientX);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pressure > 0) {
              updateSteerFromPointer(e.clientX);
            }
          }}
          onPointerUp={resetSteer}
          onPointerCancel={resetSteer}
          className="relative flex h-14 w-48 items-center justify-between rounded-xl border border-zinc-700/80 bg-zinc-900/90 px-3 shadow-lg touch-none"
          aria-label="Direction tactile progressive"
        >
          <ChevronLeft className="h-5 w-5 text-zinc-400" />
          <div className="h-1 flex-1 mx-2 rounded-full bg-zinc-700" />
          <ChevronRight className="h-5 w-5 text-zinc-400" />
          <div
            className="absolute top-1.5 h-11 w-11 -translate-x-1/2 rounded-lg border border-amber-400/70 bg-amber-500/90 shadow-md transition-transform duration-75"
            style={{ left: `${(knobOffset * 0.36 + 0.5) * 100}%` }}
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onPointerDown={() => onInput({ steerLeft: 1 })}
            onPointerUp={() => onInput({ steerLeft: 0 })}
            onPointerLeave={() => onInput({ steerLeft: 0 })}
            onPointerCancel={() => onInput({ steerLeft: 0 })}
            className="flex h-12 w-[92px] items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900/90 text-zinc-100 active:bg-amber-500 active:text-zinc-950"
            aria-label="Tourner à gauche"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            onPointerDown={() => onInput({ steerRight: 1 })}
            onPointerUp={() => onInput({ steerRight: 0 })}
            onPointerLeave={() => onInput({ steerRight: 0 })}
            onPointerCancel={() => onInput({ steerRight: 0 })}
            className="flex h-12 w-[92px] items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900/90 text-zinc-100 active:bg-amber-500 active:text-zinc-950"
            aria-label="Tourner à droite"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* Right Thumb: Gear +/- & Wheelie / Brake / Throttle Pedals */}
      <div className="pointer-events-auto flex items-end gap-2">
        {gearMode === 'manual' && (
          <div className="flex flex-col gap-1.5 mr-1">
            <button
              type="button"
              onClick={() => onShiftGear(1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900/90 text-zinc-100 active:bg-zinc-700"
              aria-label="Vitesse supérieure"
            >
              <Plus className="h-4 w-4" />
            </button>
            <div className="text-center font-mono-tabular text-xs font-bold text-amber-400">
              {gear === 0 ? 'N' : gear === -1 ? 'R' : gear}
            </div>
            <button
              type="button"
              onClick={() => onShiftGear(-1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900/90 text-zinc-100 active:bg-zinc-700"
              aria-label="Rétrograder"
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>
        )}

        <button
          type="button"
          onPointerDown={() => {
            setWheeliePressed(true);
            onInput({ wheelie: true });
          }}
          onPointerUp={() => {
            setWheeliePressed(false);
            onInput({ wheelie: false });
          }}
          onPointerLeave={() => {
            setWheeliePressed(false);
            onInput({ wheelie: false });
          }}
          onPointerCancel={() => {
            setWheeliePressed(false);
            onInput({ wheelie: false });
          }}
          className={`flex h-14 w-16 flex-col items-center justify-center rounded-xl border font-display text-[11px] font-bold tracking-wide transition-colors ${
            wheeliePressed
              ? 'border-amber-300 bg-amber-500 text-zinc-950'
              : 'border-zinc-700 bg-zinc-900/90 text-amber-400'
          }`}
        >
          <span>CABRER</span>
        </button>

        <button
          type="button"
          onPointerDown={() => {
            setBrakePressed(true);
            onInput({ brake: 1 });
          }}
          onPointerUp={() => {
            setBrakePressed(false);
            onInput({ brake: 0 });
          }}
          onPointerLeave={() => {
            setBrakePressed(false);
            onInput({ brake: 0 });
          }}
          onPointerCancel={() => {
            setBrakePressed(false);
            onInput({ brake: 0 });
          }}
          className={`flex h-20 w-18 flex-col items-center justify-center rounded-xl border font-display text-sm font-bold tracking-wide transition-colors ${
            brakePressed
              ? 'border-red-400 bg-red-600 text-white'
              : 'border-zinc-700 bg-zinc-900/90 text-red-400'
          }`}
        >
          <span>FREIN</span>
        </button>

        <button
          type="button"
          onPointerDown={() => {
            setGasPressed(true);
            onInput({ throttle: 1 });
          }}
          onPointerUp={() => {
            setGasPressed(false);
            onInput({ throttle: 0 });
          }}
          onPointerLeave={() => {
            setGasPressed(false);
            onInput({ throttle: 0 });
          }}
          onPointerCancel={() => {
            setGasPressed(false);
            onInput({ throttle: 0 });
          }}
          className={`flex h-28 w-18 flex-col items-center justify-center rounded-xl border font-display text-base font-bold tracking-wide transition-colors ${
            gasPressed
              ? 'border-emerald-300 bg-emerald-500 text-zinc-950'
              : 'border-zinc-700 bg-zinc-900/90 text-emerald-400'
          }`}
        >
          <span>GAZ</span>
        </button>
      </div>
    </div>
  );
};
