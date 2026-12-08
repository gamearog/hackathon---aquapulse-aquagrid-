// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const rafTimers = vi.hoisted(() => {
  const timers = new Map<number, ReturnType<typeof setTimeout>>();
  let nextId = 1;

  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  globalThis.requestAnimationFrame = (callback: FrameRequestCallback): number => {
    const id = nextId++;
    const handle = setTimeout(() => {
      timers.delete(id);
      callback(Date.now());
    }, 16);
    timers.set(id, handle);
    return id;
  };

  globalThis.cancelAnimationFrame = (id: number): void => {
    const handle = timers.get(id);
    if (handle !== undefined) {
      clearTimeout(handle);
      timers.delete(id);
    }
  };

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

  return {
    clearAll: () => {
      timers.forEach((handle) => clearTimeout(handle));
      timers.clear();
    },
  };
});

import { App } from '@/App';

beforeAll(() => {
  class MockIntersectionObserver {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
  class MockResizeObserver {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }

  Object.defineProperty(window, 'IntersectionObserver', {
    writable: true,
    value: MockIntersectionObserver,
  });
  Object.defineProperty(window, 'ResizeObserver', {
    writable: true,
    value: MockResizeObserver,
  });
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

afterEach(() => {
  ScrollTrigger.getAll().forEach((t) => t.kill());
  gsap.globalTimeline.clear();
  rafTimers.clearAll();
});

async function waitForText(container: HTMLElement, text: string, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (container.textContent?.includes(text)) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timed out waiting for "${text}". Current text: ${container.textContent?.slice(0, 300)}`);
}

describe('AquaPulse UI Render & Navigation Smoke Tests', () => {
  it('renders the Landing Page editorial hero, signature command input, and FAQ without crashing', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    window.history.pushState({}, '', '/');
    await act(async () => {
      root.render(<App />);
    });
    await waitForText(container, 'Every drop tells a story.');

    expect(container.textContent).toContain('aquapulse');
    expect(container.textContent).toContain('Ask AquaPulse');
    expect(container.textContent).toContain('The future of water starts with understanding.');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('renders /demo account switcher and enters Citizen Copilot workspace', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    window.history.pushState({}, '', '/demo');
    await act(async () => {
      root.render(<App />);
    });
    await waitForText(container, 'Demonstration Access Screen');

    expect(container.textContent).toContain('Citizen A');
    expect(container.textContent).toContain('Locality Administrator A');

    const citizenABtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continue as Citizen A')
    );
    expect(citizenABtn).toBeDefined();

    await act(async () => {
      citizenABtn?.click();
    });

    await waitForText(container, 'Pulse Copilot');
    expect(window.location.pathname).toBe('/citizen/copilot');
    expect(container.textContent).toContain('NVIDIA chat · General water questions');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('renders Administration workspace for Locality Admin A', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    window.history.pushState({}, '', '/demo');
    await act(async () => {
      root.render(<App />);
    });
    await waitForText(container, 'Demonstration Access Screen');

    const adminABtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continue as Locality Administrator A')
    );
    expect(adminABtn).toBeDefined();

    await act(async () => {
      adminABtn?.click();
    });

    await waitForText(container, 'Water intelligence, locality by locality');
    expect(window.location.pathname).toBe('/admin');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('switches data-theme between dark and light when clicking the Landing Page theme toggle', async () => {
    localStorage.removeItem('aquapulse_theme_v1');
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    window.history.pushState({}, '', '/');
    await act(async () => {
      root.render(<App />);
    });
    await waitForText(container, 'Every drop tells a story.');

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    const toggleBtn = container.querySelector<HTMLButtonElement>('button.cinematic-theme');
    expect(toggleBtn).not.toBeNull();
    expect(toggleBtn?.getAttribute('aria-label')).toBe('Use light content and workspace theme');

    await act(async () => {
      toggleBtn?.click();
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(toggleBtn?.getAttribute('aria-label')).toBe('Use dark content and workspace theme');

    await act(async () => {
      toggleBtn?.click();
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);
});
