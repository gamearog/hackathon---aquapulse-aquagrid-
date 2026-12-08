import { useEffect, useRef } from 'react';

function seededRandom() {
  let state = 186153;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawDropletsOnGlass(canvas: HTMLCanvasElement) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const ctx = canvas.getContext('2d');
  if (!ctx || width < 1 || height < 1) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const rand = seededRandom();
  const isCompact = width < 650;
  const count = isCompact ? 115 : 260;

  // Fine mist micro-droplets first, then hero condensation droplets
  for (let i = 0; i < count; i += 1) {
    const horizontal = rand();
    const x = width * (0.04 + horizontal * 0.94);
    const y = height * (0.03 + rand() * 0.94);

    const sizeRoll = rand();
    const baseRadius =
      sizeRoll > 0.88
        ? (isCompact ? 5.2 : 8.5) + rand() * (isCompact ? 3.5 : 5.5)
        : sizeRoll > 0.52
          ? (isCompact ? 2.4 : 3.4) + rand() * 3.2
          : 0.9 + rand() * 1.8;

    const scaleX = 0.86 + rand() * 0.36;
    const scaleY = 0.78 + rand() * 0.42;
    const tilt = (rand() - 0.5) * 0.65;
    const visibility = Math.min(1, 0.34 + horizontal * 0.82);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scaleX, scaleY);
    ctx.globalAlpha = visibility;

    // 1. Soft exterior drop shadow beneath condensation bead
    if (baseRadius > 2.2) {
      ctx.beginPath();
      ctx.arc(0.4, baseRadius * 0.24, baseRadius * 1.08, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(4, 8, 12, 0.34)';
      ctx.fill();
    }

    // 2. Refracted droplet body (dark top shadow -> translucent core -> cool silver bottom glow)
    const body = ctx.createLinearGradient(0, -baseRadius, 0, baseRadius);
    body.addColorStop(0, 'rgba(6, 12, 18, 0.82)');
    body.addColorStop(0.32, 'rgba(18, 28, 38, 0.28)');
    body.addColorStop(0.68, 'rgba(165, 195, 218, 0.16)');
    body.addColorStop(1, 'rgba(218, 236, 248, 0.64)');

    ctx.beginPath();
    ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
    ctx.fillStyle = body;
    ctx.fill();

    // 3. Crisp rim stroke
    ctx.lineWidth = baseRadius < 2.5 ? 0.5 : 0.85;
    ctx.strokeStyle = 'rgba(10, 18, 26, 0.58)';
    ctx.stroke();

    // 4. Lower meniscus refraction arc
    if (baseRadius > 1.8) {
      ctx.beginPath();
      ctx.arc(0, 0, baseRadius * 0.78, 0.28, Math.PI - 0.28);
      ctx.lineWidth = Math.min(1.5, baseRadius * 0.22);
      ctx.strokeStyle = 'rgba(235, 248, 255, 0.86)';
      ctx.stroke();
    }

    // 5. Crisp upper-left specular catchlight
    if (baseRadius > 2.1) {
      ctx.beginPath();
      ctx.ellipse(
        -baseRadius * 0.38,
        -baseRadius * 0.32,
        Math.max(0.7, baseRadius * 0.17),
        Math.max(0.55, baseRadius * 0.13),
        -0.45,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fill();
    }

    ctx.restore();
  }
}

export function HeroAtmosphere() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    drawDropletsOnGlass(canvas);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => drawDropletsOnGlass(canvas));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return <canvas ref={ref} className="hero-rain-glass" aria-hidden="true" />;
}
