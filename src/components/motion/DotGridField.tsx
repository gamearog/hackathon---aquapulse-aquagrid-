import React, { useEffect, useRef } from 'react';

interface DotPoint {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface DotGridFieldProps {
  className?: string;
  spacing?: number;
  radius?: number;
  interactionRadius?: number;
  maxDisplacement?: number;
  dotColor?: string;
  accentColor?: string;
}

/**
 * Interactive canvas dot-grid bump field.
 * Zero React state updates per frame, DPR capped at 2, pauses offscreen/hidden,
 * and falls back to a crisp static grid under prefers-reduced-motion.
 */
export const DotGridField: React.FC<DotGridFieldProps> = ({
  className = '',
  spacing = 22,
  radius = 1.2,
  interactionRadius = 130,
  maxDisplacement = 20,
  dotColor = 'rgba(244, 243, 239, 0.2)',
  accentColor = 'rgba(137, 132, 216, 0.72)',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = mq.matches;
    let isVisible = true;
    let isTabVisible = !document.hidden;
    let rafId = 0;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let dots: DotPoint[] = [];

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
    };

    const buildGrid = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const cols = Math.floor(width / spacing);
      const rows = Math.floor(height / spacing);
      const offsetX = (width - cols * spacing) / 2;
      const offsetY = (height - rows * spacing) / 2;

      const nextDots: DotPoint[] = [];
      for (let r = 0; r <= rows; r += 1) {
        for (let c = 0; c <= cols; c += 1) {
          const bx = offsetX + c * spacing;
          const by = offsetY + r * spacing;
          nextDots.push({
            baseX: bx,
            baseY: by,
            x: bx,
            y: by,
            vx: 0,
            vy: 0,
          });
        }
      }
      dots = nextDots;
    };

    const drawStatic = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = dotColor;
      for (let i = 0; i < dots.length; i += 1) {
        const d = dots[i];
        ctx.beginPath();
        ctx.arc(d.baseX, d.baseY, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const renderFrame = () => {
      rafId = 0;
      if (reducedMotion || !isVisible || !isTabVisible) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const stiffness = 0.14;
      const damping = 0.78;
      const rLimitSq = interactionRadius * interactionRadius;
      let anyMoving = pointer.active;

      for (let i = 0; i < dots.length; i += 1) {
        const dot = dots[i];
        let targetX = dot.baseX;
        let targetY = dot.baseY;
        let influence = 0;

        if (pointer.active) {
          const dx = dot.baseX - pointer.x;
          const dy = dot.baseY - pointer.y;
          const distSq = dx * dx + dy * dy;

          if (distSq < rLimitSq && distSq > 0.001) {
            const dist = Math.sqrt(distSq);
            const norm = 1 - dist / interactionRadius;
            influence = norm * norm;
            const push = maxDisplacement * influence;
            targetX = dot.baseX + (dx / dist) * push;
            targetY = dot.baseY + (dy / dist) * push;
          }
        }

        const ax = (targetX - dot.x) * stiffness;
        const ay = (targetY - dot.y) * stiffness;
        dot.vx = (dot.vx + ax) * damping;
        dot.vy = (dot.vy + ay) * damping;
        dot.x += dot.vx;
        dot.y += dot.vy;

        const disp = Math.hypot(dot.x - dot.baseX, dot.y - dot.baseY);
        if (disp > 0.05 || Math.abs(dot.vx) > 0.03 || Math.abs(dot.vy) > 0.03) {
          anyMoving = true;
        }

        const scale = 1 + influence * 0.65;
        const r = radius * scale;

        if (influence > 0.12) {
          ctx.fillStyle = accentColor;
          ctx.globalAlpha = 0.35 + influence * 0.55;
        } else {
          ctx.fillStyle = dotColor;
          ctx.globalAlpha = 1;
        }

        ctx.beginPath();
        ctx.arc(dot.x, dot.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (anyMoving) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const scheduleFrame = () => {
      if (!rafId && !reducedMotion && isVisible && isTabVisible) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (reducedMotion || !isVisible || !isTabVisible) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (
        px >= -interactionRadius &&
        px <= rect.width + interactionRadius &&
        py >= -interactionRadius &&
        py <= rect.height + interactionRadius
      ) {
        pointer.x = px;
        pointer.y = py;
        pointer.active = true;
        scheduleFrame();
      } else if (pointer.active) {
        pointer.active = false;
        scheduleFrame();
      }
    };

    const handlePointerLeave = () => {
      if (pointer.active) {
        pointer.active = false;
        scheduleFrame();
      }
    };

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (!isTabVisible && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (isTabVisible) {
        if (reducedMotion) {
          drawStatic();
        } else {
          scheduleFrame();
        }
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        drawStatic();
      } else {
        scheduleFrame();
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      buildGrid();
      drawStatic();
      if (!reducedMotion) {
        scheduleFrame();
      }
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
          if (reducedMotion) {
            drawStatic();
          } else {
            scheduleFrame();
          }
        }
      },
      { threshold: 0.02 }
    );

    buildGrid();
    drawStatic();

    resizeObserver.observe(container);
    intersectionObserver.observe(container);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('blur', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    mq.addEventListener('change', handleMotionChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('blur', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      mq.removeEventListener('change', handleMotionChange);
    };
  }, [accentColor, dotColor, interactionRadius, maxDisplacement, radius, spacing]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block h-full w-full pointer-events-none" />
    </div>
  );
};
