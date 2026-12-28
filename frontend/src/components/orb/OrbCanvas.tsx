import { useEffect, useRef, useState } from 'react';
import { reducedMotion, usePreferences } from '../../lib/preferences';
import type { Orb, OrbMood, OrbPose } from './orbScene';
import { OrbStill } from './OrbStill';

interface Props {
  className?: string;
  mood?: OrbMood;
  pose?: Partial<OrbPose>; // the starting pose; animate it later through onReady
  onReady?: (orb: Orb) => void;
}

// Phones and small machines get fewer triangles, fewer pixels and half the frame rate
function pickQuality(): 'high' | 'low' {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return window.innerWidth < 820 || navigator.hardwareConcurrency <= 4 || memory <= 4 ? 'low' : 'high';
}

const hasWebGl = () => typeof WebGL2RenderingContext !== 'undefined';

// The 3D orb. three.js is its own chunk and loads after the page is up, so it never holds back the text.
export function OrbCanvas({ className = '', mood = 'calm', pose, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const orb = useRef<Orb | null>(null);
  const [live, setLive] = useState(false);
  const { motion } = usePreferences();
  const start = useRef({ pose, onReady, mood });
  useEffect(() => {
    start.current = { pose, onReady, mood };
  });

  useEffect(() => {
    const target = canvas.current;
    if (!target || !hasWebGl()) return;
    let gone = false;
    let sizes: ResizeObserver | undefined;
    void import('./orbScene')
      .then(({ createOrb }) => {
        if (gone) return;
        const created = createOrb(target, {
          quality: pickQuality(),
          still: reducedMotion(),
          pose: { x: 0, y: 0, scale: 1, dim: 1, turn: 0, ...start.current.pose },
        });
        orb.current = created;
        created.setMood(start.current.mood);
        sizes = new ResizeObserver(() => created.resize());
        sizes.observe(target);
        setLive(true);
        start.current.onReady?.(created);
      })
      .catch(() => {
        /* no WebGL or a blocked GPU: the drawn orb stays */
      });
    return () => {
      gone = true;
      sizes?.disconnect();
      orb.current?.dispose();
      orb.current = null;
      setLive(false);
    };
  }, [motion]);

  useEffect(() => {
    orb.current?.setMood(mood);
  }, [mood]);

  return (
    <div className={`orb ${live ? 'orb-live' : ''} ${className}`} aria-hidden="true">
      <OrbStill />
      <canvas ref={canvas} />
    </div>
  );
}
