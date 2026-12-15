import React, { useEffect, useRef } from 'react';

interface RainOverlayProps {
  waterLevel: number; // 0..1
}

interface Drop {
  x: number;
  y: number;
  r: number;
  vy: number;
  trail: number;
}

interface Streak {
  x: number;
  y: number;
  len: number;
  vy: number;
  vx: number;
}

export const RainOverlay: React.FC<RainOverlayProps> = ({ waterLevel }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const waterRef = useRef(waterLevel);
  waterRef.current = waterLevel;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const drops: Drop[] = [];
    for (let i = 0; i < 95; i++) {
      drops.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 2.2 + Math.random() * 6.5,
        vy: 30 + Math.random() * 95,
        trail: 8 + Math.random() * 22,
      });
    }

    const streaks: Streak[] = [];
    for (let i = 0; i < 130; i++) {
      streaks.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        len: 28 + Math.random() * 54,
        vy: 850 + Math.random() * 550,
        vx: -140 - Math.random() * 90,
      });
    }

    let raf = 0;
    let last = performance.now();

    const draw = () => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const lvl = waterRef.current;

      if (lvl > 0.04) {
        // Subtle tropical storm mist vignette around edges
        if (lvl > 0.3) {
          const grad = ctx.createRadialGradient(
            canvas.width * 0.5,
            canvas.height * 0.5,
            canvas.width * 0.24,
            canvas.width * 0.5,
            canvas.height * 0.5,
            canvas.width * 0.72,
          );
          grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
          grad.addColorStop(1, `rgba(148, 163, 184, ${0.22 * lvl})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // Torrential fast-falling screen rain streaks
        const activeStreaks = Math.floor(lvl * streaks.length);
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = `rgba(219, 234, 254, ${0.32 * lvl})`;
        ctx.beginPath();
        for (let i = 0; i < activeStreaks; i++) {
          const s = streaks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.y > canvas.height + s.len) {
            s.y = -s.len;
            s.x = Math.random() * (canvas.width + 160);
          }
          if (s.x < -40) s.x += canvas.width + 80;
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + s.vx * 0.032, s.y + s.len);
        }
        ctx.stroke();

        // Heavy visor / lens water beads & trickling rivulets
        const activeDrops = Math.floor(lvl * drops.length);
        for (let i = 0; i < activeDrops; i++) {
          const d = drops[i];
          d.y += d.vy * dt;
          if (d.y > canvas.height + 24) {
            d.y = -18;
            d.x = Math.random() * canvas.width;
          }

          // Water trail behind bead
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x, d.y - d.trail * lvl);
          ctx.lineWidth = Math.max(1, d.r * 0.45);
          ctx.strokeStyle = `rgba(226, 232, 240, ${0.18 * lvl})`;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(219, 234, 254, ${0.18 * lvl})`;
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.44 * lvl})`;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.65 * lvl})`;
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
    />
  );
};
