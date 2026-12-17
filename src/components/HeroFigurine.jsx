import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import heroImage from '../assets/derek-notion-face.png?w=800&format=webp';

// Safari has no requestIdleCallback
const whenIdle = (callback) => {
  if (!window.requestIdleCallback) {
    const id = setTimeout(callback, 600);
    return () => clearTimeout(id);
  }
  const id = requestIdleCallback(callback, { timeout: 2000 });
  return () => cancelIdleCallback(id);
};

const pillButton =
  'flex w-full items-center justify-center px-3 py-4 text-sm font-medium leading-none transition-colors hover:bg-sage/15 focus-visible:-outline-offset-4';

export default function HeroFigurine() {
  const reduceMotion = useReducedMotion();
  const [enabled] = useState(() => !navigator.connection?.saveData);
  const [ready, setReady] = useState(false);
  const canvasRef = useRef(null);
  const figurineRef = useRef(null);
  const show3d = enabled && !reduceMotion;

  // The portrait is the fallback, so every failure just leaves it in place
  useEffect(() => {
    if (!show3d) return;
    let cancelled = false;
    const cancelIdle = whenIdle(async () => {
      try {
        const { createFigurine } = await import('./figurine/createFigurine.js');
        if (cancelled) return;
        figurineRef.current = createFigurine(canvasRef.current, { onLost: () => setReady(false) });
        setReady(true);
      } catch (error) {
        console.warn('Figurine unavailable, keeping the portrait', error);
      }
    });

    return () => {
      cancelled = true;
      cancelIdle();
      figurineRef.current?.dispose();
      figurineRef.current = null;
      setReady(false);
    };
  }, [show3d]);

  return (
    <div className="relative flex w-full items-center justify-center gap-3">
      <div className="relative aspect-square w-56 min-w-0 rounded-full border border-ink/10 bg-white/60 p-6 shadow-xl backdrop-blur md:w-full md:max-w-sm dark:border-fog/10 dark:bg-fog/90">
        <img
          src={heroImage}
          alt="Illustrated portrait of Derek Huang"
          className={`h-full w-full object-contain transition-opacity duration-500 ${ready ? 'opacity-0' : ''}`}
        />
        {show3d && (
          <button
            type="button"
            disabled={!ready}
            onClick={() => figurineRef.current?.wave()}
            aria-label="3D figurine of Derek. Press to wave, drag or use the arrow keys to spin"
            className={`absolute inset-0 rounded-full transition-opacity duration-500 ${ready ? '' : 'opacity-0'}`}
          >
            <canvas ref={canvasRef} aria-hidden="true" className="absolute -top-[4%] left-0 h-[104%] w-full" />
          </button>
        )}
      </div>

      {show3d && (
        <div
          role="group"
          aria-label="Figurine actions"
          className={`flex w-11 shrink-0 flex-col divide-y divide-ink/15 overflow-hidden rounded-full border border-ink/20 bg-white/70 transition-[opacity,visibility] duration-500 dark:divide-fog/15 dark:border-fog/20 dark:bg-forest-raised ${ready ? '' : 'invisible opacity-0'}`}
        >
          <button type="button" onClick={() => figurineRef.current?.hush()} className={pillButton}>
            <span className="[writing-mode:vertical-rl]">Faker</span>
          </button>
          <button type="button" onClick={() => figurineRef.current?.cat()} className={pillButton}>
            <span className="[writing-mode:vertical-rl]">Cat</span>
          </button>
        </div>
      )}
    </div>
  );
}
