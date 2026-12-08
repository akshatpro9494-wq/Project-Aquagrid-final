import {
  createElement,
  useCallback,
  useEffect,
  useRef,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

function shouldSkipReactiveGlass(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.matchMedia('(prefers-reduced-transparency: reduce)').matches ||
      window.matchMedia('(pointer: coarse)').matches
    );
  } catch {
    return false;
  }
}

/**
 * Lightweight pointer-reactive liquid glass hook.
 * Updates `--glass-x`, `--glass-y`, and `--glass-opacity` directly on the DOM node
 * via `requestAnimationFrame` — never triggers React re-renders on `pointermove`.
 */
export function useReactiveGlass<T extends HTMLElement = HTMLDivElement>(enabled = true) {
  const ref = useRef<T | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef<{ x: number; y: number; opacity: number } | null>(null);

  const flush = useCallback(() => {
    rafRef.current = null;
    const el = ref.current;
    const next = pendingRef.current;
    if (!el || !next) return;
    el.style.setProperty('--glass-x', `${next.x}px`);
    el.style.setProperty('--glass-y', `${next.y}px`);
    el.style.setProperty('--glass-opacity', String(next.opacity));
  }, []);

  const schedule = useCallback(
    (x: number, y: number, opacity: number) => {
      pendingRef.current = { x, y, opacity };
      if (rafRef.current === null && typeof requestAnimationFrame === 'function') {
        rafRef.current = requestAnimationFrame(flush);
      }
    },
    [flush],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<T>) => {
      if (!enabled || event.pointerType === 'touch' || shouldSkipReactiveGlass()) return;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      schedule(event.clientX - rect.left, event.clientY - rect.top, 1);
    },
    [enabled, schedule],
  );

  const onPointerEnter = useCallback(
    (event: ReactPointerEvent<T>) => {
      if (!enabled || event.pointerType === 'touch' || shouldSkipReactiveGlass()) return;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      schedule(event.clientX - rect.left, event.clientY - rect.top, 1);
    },
    [enabled, schedule],
  );

  const onPointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const prev = pendingRef.current;
    schedule(prev?.x ?? el.clientWidth / 2, prev?.y ?? el.clientHeight / 2, 0);
  }, [schedule]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return {
    ref,
    glassHandlers: {
      onPointerMove,
      onPointerEnter,
      onPointerLeave,
    },
  };
}

interface ReactiveGlassSurfaceProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  reactive?: boolean;
}

export function ReactiveGlassSurface({
  children,
  className = '',
  interactive = false,
  reactive = true,
  onPointerMove,
  onPointerEnter,
  onPointerLeave,
  ...rest
}: ReactiveGlassSurfaceProps) {
  const { ref, glassHandlers } = useReactiveGlass<HTMLDivElement>(reactive);

  return createElement(
    'div',
    {
      ...rest,
      ref,
      onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => {
        glassHandlers.onPointerMove(e);
        onPointerMove?.(e);
      },
      onPointerEnter: (e: ReactPointerEvent<HTMLDivElement>) => {
        glassHandlers.onPointerEnter(e);
        onPointerEnter?.(e);
      },
      onPointerLeave: (e: ReactPointerEvent<HTMLDivElement>) => {
        glassHandlers.onPointerLeave();
        onPointerLeave?.(e);
      },
      className: `liquid-glass ${interactive ? 'liquid-glass-interactive' : ''} ${className}`,
    },
    children,
  );
}
