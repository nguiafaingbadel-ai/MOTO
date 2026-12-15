import React, { useState } from 'react';
import { User } from 'lucide-react';

interface LaunchSplashProps {
  visible: boolean;
  defaultName: string;
  onStart: (playerName: string) => void;
}

export const LaunchSplash: React.FC<LaunchSplashProps> = ({
  visible,
  defaultName,
  onStart,
}) => {
  const [name, setName] = useState(defaultName);

  if (!visible) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart(name.trim() || 'Motoman');
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-zinc-950/88 p-4 sm:p-6 text-center">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-5 rounded-2xl border border-zinc-800 bg-zinc-950/95 p-5 sm:p-6 shadow-2xl"
      >
        <p className="text-xs font-medium tracking-widest text-amber-400 uppercase">
          Simulateur Urbain 3D · Douala
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-100 sm:text-5xl">
          MOTOMAN CAMEROUN
        </h1>
        <p className="text-sm font-medium text-zinc-300">
          by Nguiafaing &amp; Njeumossi
        </p>
        <p className="text-xs leading-relaxed text-zinc-400">
          Bonamoussadi · Makepe · Ndokoti · Akwa · Pont du Wouri · Quartiers difficiles
        </p>

        <div className="text-left pt-1">
          <label htmlFor="player-name-input" className="block text-xs font-semibold text-zinc-300 mb-1.5">
            Votre nom de Motoman
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              id="player-name-input"
              type="text"
              maxLength={20}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Badel, Franck, Samuel..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 pl-9 pr-3 text-sm font-medium text-zinc-100 placeholder-zinc-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-1">
          <button
            type="submit"
            className="w-full rounded-xl bg-amber-500 px-6 py-3.5 font-display text-base font-bold text-zinc-950 shadow-lg transition-colors hover:bg-amber-400"
          >
            Rejoindre les amis &amp; Démarrer
          </button>
        </div>
      </form>
    </div>
  );
};
