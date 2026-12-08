import { useEffect, useRef } from 'react';

export interface GlassOptions {
  scale: number;
  chroma: number;
  border: number;
  blur: number;
  radius: number;
  fallbackBlur: number;
  mapBlur?: number;
  saturate?: number;
}

export interface LiquidGlassInstance {
  supported: boolean;
  refresh: () => void;
  destroy: () => void;
}

const DEFAULT_GLASS_OPTIONS: GlassOptions = {
  scale: -44,
  chroma: 2,
  border: 0.16,
  mapBlur: 12,
  blur: 18,
  saturate: 1.35,
  radius: 23,
  fallbackBlur: 24,
};

declare global {
  interface Window {
    liquidGlass?: (element: HTMLElement, options: Partial<GlassOptions>) => LiquidGlassInstance;
  }
}

let scriptReady: Promise<void> | undefined;

function supportsBackdropFilter(): boolean {
  if (typeof window === 'undefined' || typeof window.CSS?.supports !== 'function') {
    return false;
  }
  return (
    window.CSS.supports('backdrop-filter', 'blur(1px)') ||
    window.CSS.supports('-webkit-backdrop-filter', 'blur(1px)')
  );
}

function loadGlass(): Promise<void> {
  if (typeof window !== 'undefined' && typeof window.liquidGlass === 'function') {
    return Promise.resolve();
  }
  scriptReady ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/vendor/liquid-glass.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('Glass effect unavailable'));
    };
    document.head.append(script);
  }).catch(() => {
    scriptReady = undefined;
  });
  return scriptReady;
}

export function useLiquidGlass<T extends HTMLElement = HTMLElement>(
  customOptions?: Partial<GlassOptions>,
  enabled = true,
) {
  const ref = useRef<T>(null);

  const scale = customOptions?.scale ?? DEFAULT_GLASS_OPTIONS.scale;
  const chroma = customOptions?.chroma ?? DEFAULT_GLASS_OPTIONS.chroma;
  const border = customOptions?.border ?? DEFAULT_GLASS_OPTIONS.border;
  const mapBlur = customOptions?.mapBlur ?? DEFAULT_GLASS_OPTIONS.mapBlur;
  const blur = customOptions?.blur ?? DEFAULT_GLASS_OPTIONS.blur;
  const saturate = customOptions?.saturate ?? DEFAULT_GLASS_OPTIONS.saturate;
  const radius = customOptions?.radius ?? DEFAULT_GLASS_OPTIONS.radius;
  const fallbackBlur = customOptions?.fallbackBlur ?? DEFAULT_GLASS_OPTIONS.fallbackBlur;

  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled || typeof document === 'undefined' || !supportsBackdropFilter()) {
      return;
    }

    const motionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let active = true;
    let generation = 0;
    let glass: LiquidGlassInstance | undefined;

    const teardown = () => {
      glass?.destroy();
      glass = undefined;
    };

    const mountGlass = () => {
      if (!active || motionQuery?.matches) {
        generation++;
        teardown();
        return;
      }
      if (glass) return;

      const currentGen = ++generation;
      void loadGlass().then(() => {
        if (!active || currentGen !== generation || !element.isConnected || motionQuery?.matches) {
          return;
        }
        teardown();
        glass = window.liquidGlass?.(element, {
          // Keep interior neutral & frosted so refraction stays on the rim and never smears text.
          scale: Math.max(-180, Math.min(0, scale)),
          chroma: Math.max(0, Math.min(8, chroma)),
          border: Math.max(0.08, Math.min(0.4, border)),
          mapBlur,
          blur: Math.max(6, blur),
          saturate,
          radius,
          fallbackBlur: Math.max(8, fallbackBlur),
        });
      });
    };

    mountGlass();

    const handleMotionChange = () => {
      if (motionQuery?.matches) {
        generation++;
        teardown();
      } else {
        mountGlass();
      }
    };

    motionQuery?.addEventListener?.('change', handleMotionChange);

    return () => {
      active = false;
      generation++;
      motionQuery?.removeEventListener?.('change', handleMotionChange);
      teardown();
    };
  }, [enabled, scale, chroma, border, mapBlur, blur, saturate, radius, fallbackBlur]);

  return ref;
}
