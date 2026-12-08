import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export interface HeroWaterCanvasProps {
  className?: string;
  showToggle?: boolean;
  toggleClassName?: string;
}

/**
 * Atmospheric monochromatic water surface + decaying concentric pointer ripples.
 * Uses Obsidian / Graphite tones with a subtle low-opacity Muted Iris glint.
 * Respects prefers-reduced-motion and provides an accessible Pause/Play Motion toggle.
 */
export const HeroWaterCanvas: React.FC<HeroWaterCanvasProps> = ({
  className = '',
  showToggle = true,
  toggleClassName = 'bottom-5 right-5 sm:bottom-8 sm:right-8',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [userPaused, setUserPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const paused = userPaused || prefersReducedMotion;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 1;
    let height = 1;
    let dpr = 1;
    let isVisible = true;
    let isTabVisible = !document.hidden;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastSpawnAt = 0;
    let lastSpawnX = -9999;
    let lastSpawnY = -9999;

    const ripples: WaterRipple[] = [];

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    const drawScene = (timeSec: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Base Obsidian gradient
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#111214');
      bg.addColorStop(0.55, '#15161A');
      bg.addColorStop(1, '#111214');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle atmospheric caustic ribbon glow
      const glowX = width * (0.5 + 0.08 * Math.sin(timeSec * 0.18));
      const glowY = height * (0.44 + 0.05 * Math.cos(timeSec * 0.14));
      const rad = Math.max(width, height) * 0.58;
      const radial = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, rad);
      radial.addColorStop(0, 'rgba(137, 132, 216, 0.075)');
      radial.addColorStop(0.45, 'rgba(40, 41, 46, 0.22)');
      radial.addColorStop(1, 'rgba(17, 18, 20, 0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);

      // Monochromatic undulating caustic wave bands
      const bandCount = 7;
      for (let b = 0; b < bandCount; b += 1) {
        const baseY = height * (0.24 + b * 0.095);
        const amp = 10 + (b % 3) * 6;
        const freq = 0.0042 + b * 0.0007;
        const speed = 0.32 + b * 0.05;
        const phase = b * 1.15;

        ctx.beginPath();
        const step = Math.max(16, Math.floor(width / 48));
        for (let x = 0; x <= width + step; x += step) {
          const wave1 = Math.sin(x * freq + timeSec * speed + phase) * amp;
          const wave2 = Math.cos(x * freq * 1.7 - timeSec * (speed * 0.7) + phase) * (amp * 0.45);
          const y = baseY + wave1 + wave2;
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        if (b === 2 || b === 4) {
          ctx.strokeStyle = 'rgba(137, 132, 216, 0.085)';
          ctx.lineWidth = 1.2;
        } else {
          ctx.strokeStyle = b % 2 === 0 ? 'rgba(40, 41, 46, 0.75)' : 'rgba(244, 243, 239, 0.045)';
          ctx.lineWidth = 1;
        }
        ctx.stroke();

        // Soft caustic fill wash below alternating bands
        if (b % 2 === 1) {
          ctx.lineTo(width, height);
          ctx.lineTo(0, height);
          ctx.closePath();
          ctx.fillStyle = 'rgba(27, 28, 32, 0.18)';
          ctx.fill();
        }
      }

      // Concentric decaying water ripples from pointer movement
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        const progress = rp.radius / rp.maxRadius;
        const fade = Math.max(0, 1 - progress);
        const alpha = rp.alpha * fade * fade;

        if (alpha <= 0.004 || rp.radius >= rp.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(137, 132, 216, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Inner secondary harmonic ring
        if (rp.radius > 16) {
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.radius * 0.62, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 243, 239, ${(alpha * 0.42).toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        rp.radius += 1.35;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (paused || !isVisible || !isTabVisible) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;
      drawScene(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!rafId && !paused && isVisible && isTabVisible) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (paused || !isVisible || !isTabVisible) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (px < 0 || py < 0 || px > rect.width || py > rect.height) return;

      const now = performance.now();
      const dist = Math.hypot(px - lastSpawnX, py - lastSpawnY);
      if (now - lastSpawnAt < 55 && dist < 24) return;

      lastSpawnAt = now;
      lastSpawnX = px;
      lastSpawnY = py;

      if (ripples.length >= 12) {
        ripples.shift();
      }
      ripples.push({
        x: px,
        y: py,
        radius: 6,
        maxRadius: 115 + Math.random() * 45,
        alpha: 0.28,
      });
    };

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (!isTabVisible && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (isTabVisible) {
        if (paused) {
          drawScene(elapsed);
        } else {
          startLoop();
        }
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
      drawScene(elapsed);
    });

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isVisible = entry.isIntersecting;
        if (!isVisible && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        } else if (isVisible) {
          if (paused) {
            drawScene(elapsed);
          } else {
            startLoop();
          }
        }
      },
      { threshold: 0.02 }
    );

    resize();
    drawScene(elapsed);
    if (!paused) {
      startLoop();
    }

    resizeObserver.observe(container);
    intersectionObserver.observe(container);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [paused]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block h-full w-full pointer-events-none"
      />
      {showToggle && (
        <button
          type="button"
          onClick={() => setUserPaused((p) => !p)}
          disabled={prefersReducedMotion}
          aria-pressed={paused}
          aria-label={
            prefersReducedMotion
              ? 'Ambient water motion disabled by system reduced motion preference'
              : paused
                ? 'Play ambient water motion'
                : 'Pause ambient water motion'
          }
          title={
            prefersReducedMotion
              ? 'Reduced motion active'
              : paused
                ? 'Play ambient motion'
                : 'Pause ambient motion'
          }
          className={`pointer-events-auto absolute z-20 inline-flex items-center gap-2 rounded-full border border-[#34363C] bg-[#1B1C20] px-3.5 py-1.5 text-xs font-medium text-[#F4F3EF] transition-colors hover:border-[#8984D8] hover:bg-[#28292E] disabled:opacity-60 ap-press ${toggleClassName}`}
        >
          {paused ? (
            <Play className="h-3.5 w-3.5 text-[#8984D8]" aria-hidden="true" />
          ) : (
            <Pause className="h-3.5 w-3.5 text-[#8984D8]" aria-hidden="true" />
          )}
          <span className="font-tech tracking-tight">
            {prefersReducedMotion ? 'Motion reduced' : paused ? 'Play motion' : 'Pause motion'}
          </span>
        </button>
      )}
    </div>
  );
};
