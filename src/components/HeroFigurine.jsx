import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { FaConciergeBell } from 'react-icons/fa';
import ZhimaFace from './ZhimaFace.jsx';
import heroImage from '../assets/derek-notion-face.png?w=800&format=webp';

const WALK_IN_DELAY = 3500; // lets the headline finish first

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
        figurineRef.current = createFigurine(canvasRef.current, { onLost: () => setReady(false) });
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
    <div className="relative aspect-square w-56 rounded-full border border-ink/10 bg-white/60 p-6 shadow-xl backdrop-blur md:w-full md:max-w-sm dark:border-fog/10 dark:bg-fog/90">
      <img
        src={heroImage}
        alt="Illustrated portrait of Derek Huang"
        className={`h-full w-full object-contain transition-opacity duration-500 ${ready ? 'opacity-0' : ''}`}
      />
      {show3d && (
        <>
          <button
            type="button"
            disabled={!ready}
            onClick={react}
            aria-label="3D figurine of Derek. Press for a wave or a shh, drag or use the arrow keys to spin"
            className={`absolute inset-0 rounded-full transition-opacity duration-500 ${ready ? '' : 'opacity-0'}`}
          >
            <canvas ref={canvasRef} aria-hidden="true" className="absolute -top-[4%] left-0 h-[104%] w-full" />
          </button>

          {/* Sits on the side Zhima walks in from */}
          <button
            type="button"
            onClick={() => figurineRef.current?.cat()}
            aria-label="Ring the bell to call Zhima the cat"
            className={`group/cat absolute -right-2 top-[60%] flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-transparent bg-white text-sage-deep shadow-[var(--shadow-border)] transition duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] [-webkit-tap-highlight-color:transparent] hover:shadow-[var(--shadow-border-hover)] active:scale-90 after:absolute after:-inset-1.5 after:rounded-full dark:bg-forest-raised dark:text-sage ${ready ? '' : 'invisible scale-50 opacity-0'}`}
          >
            <FaConciergeBell className="-translate-y-px text-lg transition duration-200 group-hover/cat:scale-50 group-hover/cat:opacity-0 group-focus-visible/cat:scale-50 group-focus-visible/cat:opacity-0" />
            <ZhimaFace className="absolute w-8 scale-50 opacity-0 transition duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover/cat:-translate-y-1 group-hover/cat:-rotate-6 group-hover/cat:scale-100 group-hover/cat:opacity-100 group-focus-visible/cat:-translate-y-1 group-focus-visible/cat:scale-100 group-focus-visible/cat:opacity-100" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-full mt-2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-xs text-white opacity-0 shadow-md transition-opacity group-hover/cat:opacity-100 group-focus-visible/cat:opacity-100 dark:bg-forest"
            >
              Call Zhima
            </span>
          </button>
        </>
      )}
    </div>
  );
}
