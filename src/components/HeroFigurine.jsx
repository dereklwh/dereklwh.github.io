import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import ZhimaFace from './ZhimaFace.jsx';
import heroImage from '../assets/derek-notion-face.png?w=800&format=webp';

const WALK_IN_DELAY = 3000; // lets the headline finish first

// Safari has no requestIdleCallback
const whenIdle = (callback) => {
  if (!window.requestIdleCallback) {
    const id = setTimeout(callback, 600);
    return () => clearTimeout(id);
  }
  const id = requestIdleCallback(callback, { timeout: 2000 });
  return () => cancelIdleCallback(id);
};

export default function HeroFigurine() {
  const reduceMotion = useReducedMotion();
  const [enabled] = useState(() => !navigator.connection?.saveData);
  const [ready, setReady] = useState(false);
  const [hint, setHint] = useState({ x: 0, y: 0, shown: false });
  const canvasRef = useRef(null);
  const figurineRef = useRef(null);
  const show3d = enabled && !reduceMotion;

  // The portrait is the fallback, so every failure just leaves it in place
  useEffect(() => {
    if (!show3d) return;
    let cancelled = false;
    let timer;
    const delay = new Promise((resolve) => { timer = setTimeout(resolve, WALK_IN_DELAY); });
    const cancelIdle = whenIdle(async () => {
      try {
        const { createFigurine } = await import('./figurine/createFigurine.js');
        await delay;
        if (cancelled) return;
        figurineRef.current = createFigurine(canvasRef.current, {
          onLost: () => setReady(false),
          onBellHover: (at) => setHint((last) => ({ ...last, ...at, shown: Boolean(at) })),
        });
        setReady(true);
      } catch (error) {
        console.warn('Figurine unavailable, keeping the portrait', error);
      }
    });

    return () => {
      cancelled = true;
      cancelIdle();
      clearTimeout(timer);
      figurineRef.current?.dispose();
      figurineRef.current = null;
      setReady(false);
    };
  }, [show3d]);

  const react = () => {
    const figurine = figurineRef.current;
    if (Math.random() < 0.5) figurine?.wave();
    else figurine?.hush();
  };

  return (
    <div data-shared="portrait" className="relative aspect-square w-72 max-w-full rounded-full border border-ink/10 bg-white/60 p-6 shadow-xl backdrop-blur md:w-full md:max-w-sm dark:border-fog/10 dark:bg-fog/90">
      <img
        src={heroImage}
        alt="Illustrated portrait of Derek Huang"
        className={`h-full w-full object-contain ${ready ? 'animate-swirl-out' : ''}`}
      />
      {show3d && (
        <>
          <button
            type="button"
            disabled={!ready}
            onClick={react}
            aria-label="3D figurine of Derek. Press for a wave or a shh, drag or use the arrow keys to spin"
            className={`absolute inset-0 rounded-full ${ready ? 'animate-swirl-in' : 'opacity-0'}`}
          >
            <canvas ref={canvasRef} aria-hidden="true" className="absolute -top-[4%] left-0 h-[104%] w-full" />
            <span
              aria-hidden="true"
              style={{ left: hint.x, top: hint.y }}
              className={`pointer-events-none absolute flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white py-1 pl-1.5 pr-3 text-xs text-ink shadow-[var(--shadow-border)] transition duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] dark:bg-forest-raised dark:text-fog ${hint.shown ? '-translate-y-full' : '-translate-y-1/2 scale-75 opacity-0'}`}
            >
              <ZhimaFace className="w-6" />
              Call Zhima
            </span>
          </button>

          {/* Keyboard and screen reader way to ring the 3D bell */}
          <button
            type="button"
            disabled={!ready}
            onClick={() => figurineRef.current?.callCat()}
            className="pointer-events-none absolute -bottom-2 right-0 rounded-full bg-white px-3 py-1.5 text-xs text-ink opacity-0 shadow-[var(--shadow-border)] focus-visible:opacity-100 dark:bg-forest-raised dark:text-fog"
          >
            Ring the bell for Zhima
          </button>
        </>
      )}
    </div>
  );
}
