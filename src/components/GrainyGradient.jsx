import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { startGrainyGradient } from '../lib/grainyGradient.js';

export default function GrainyGradient({ className = '' }) {
  const still = useReducedMotion();
  const canvasRef = useRef(null);

  useEffect(() => startGrainyGradient(canvasRef.current, { still }), [still]);

  return <canvas ref={canvasRef} className={className} />;
}
