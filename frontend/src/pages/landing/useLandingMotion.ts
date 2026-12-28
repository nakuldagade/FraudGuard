import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { useEffect, type RefObject } from 'react';
import type { Orb, OrbPose } from '../../components/orb/orbScene';
import { reducedMotion, usePreferences } from '../../lib/preferences';

gsap.registerPlugin(ScrollTrigger, SplitText);

// Where the orb is while each section is on screen. It is one object travelling down the page, never a new one.
type Stops = Record<string, OrbPose>;
const WIDE: Stops = {
  hero: { x: 0.5, y: -0.09, scale: 1.04, dim: 1, turn: 0 },
  intro: { x: 0.62, y: 0.1, scale: 1.75, dim: 0.34, turn: 0.9 },
  how: { x: -0.46, y: 0, scale: 1.02, dim: 0.95, turn: 1.9 },
  policy: { x: 0.44, y: 0, scale: 1.22, dim: 1, turn: 2.9 },
  console: { x: 0, y: 0.5, scale: 1.05, dim: 0.5, turn: 3.6 },
  failures: { x: 1.3, y: 0, scale: 1.3, dim: 0.62, turn: 4.4 },
  loop: { x: -0.95, y: -0.2, scale: 1.1, dim: 0.3, turn: 5.1 },
  start: { x: 0, y: -1.93, scale: 2.05, dim: 1, turn: 6.2 },
};
const NARROW: Stops = {
  hero: { x: 0.34, y: 0.5, scale: 1.15, dim: 1, turn: 0 },
  intro: { x: 0.7, y: 0.2, scale: 1.7, dim: 0.26, turn: 0.9 },
  how: { x: 0.3, y: 0.3, scale: 1.3, dim: 0.34, turn: 1.9 },
  policy: { x: 0.2, y: 0.1, scale: 1.5, dim: 0.8, turn: 2.9 },
  console: { x: 0, y: 0.3, scale: 1.1, dim: 0.4, turn: 3.6 },
  failures: { x: 1.1, y: 0.4, scale: 1.4, dim: 0.35, turn: 4.4 },
  loop: { x: -1, y: 0, scale: 1.3, dim: 0.25, turn: 5.1 },
  start: { x: 0, y: -0.78, scale: 2.3, dim: 1, turn: 6.2 },
};
const KEYS = ['x', 'y', 'scale', 'dim', 'turn'] as const;

export const FIRST_POSE = (): OrbPose => (window.innerWidth < 820 ? NARROW : WIDE).hero;

const smooth = (t: number) => t * t * (3 - 2 * t);

// Smooth scrolling, the orb's journey and the few scroll effects. With reduced motion none of this runs: the page is
// complete without it, and the orb stays still behind the headline.
export function useLandingMotion(root: RefObject<HTMLElement | null>, orb: RefObject<Orb | null>) {
  const { motion } = usePreferences();

  useEffect(() => {
    const page = root.current;
    if (!page || reducedMotion()) return;

    const lenis = new Lenis({ lerp: 0.11, anchors: { offset: -40 } });
    lenis.on('scroll', ScrollTrigger.update);
    const scroll = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(scroll);
    gsap.ticker.lagSmoothing(0);

    // ---------- the orb ----------
    const sections = [...page.querySelectorAll<HTMLElement>('[data-orb]')];
    let tops: number[] = [];
    const measure = () => {
      tops = sections.map((s) => s.getBoundingClientRect().top + window.scrollY);
    };
    const target: OrbPose = { ...FIRST_POSE() };
    const travel = (_time: number, deltaMs: number) => {
      if (!orb.current || tops.length === 0) return;
      const stops = window.innerWidth < 820 ? NARROW : WIDE;
      const height = window.innerHeight;
      Object.assign(target, stops[sections[0].dataset.orb!]);
      for (let i = 1; i < sections.length; i++) {
        // from the moment the section shows at the bottom until it fills most of the screen
        const t = gsap.utils.clamp(0, 1, (window.scrollY + height * 0.95 - tops[i]) / (height * 0.8));
        if (t === 0) break;
        const next = stops[sections[i].dataset.orb!];
        KEYS.forEach((k) => (target[k] += (next[k] - target[k]) * smooth(t)));
      }
      const ease = 1 - Math.exp(-Math.min(deltaMs, 100) / 190);
      const pose = orb.current.pose;
      KEYS.forEach((k) => (pose[k] += (target[k] - pose[k]) * ease));
    };
    gsap.ticker.add(travel);

    // ---------- text and sections ----------
    const context = gsap.context(() => {
      page.querySelectorAll<HTMLElement>('[data-split]').forEach((el) => {
        const first = el.tagName === 'H1';
        SplitText.create(el, {
          type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, {
            yPercent: 108, duration: first ? 1.15 : 0.95, ease: 'power4.out', stagger: 0.09, delay: first ? 0.1 : 0,
            scrollTrigger: first ? undefined : { trigger: el, start: 'top 86%' },
          }),
        });
      });
      gsap.from('[data-after-title] > *', { autoAlpha: 0, y: 18, duration: 0.9, ease: 'power3.out', stagger: 0.09, delay: 0.75 });

      // The introduction lights up word by word, at reading speed
      SplitText.create('[data-lit]', {
        type: 'words', aria: 'none', tag: 'span', autoSplit: true,
        onSplit: (self) => gsap.fromTo(self.words, { opacity: 0.16 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '[data-lit]', start: 'top 74%', end: 'bottom 46%', scrub: 0.4 } }),
      });

      gsap.fromTo('.preview-frame', { rotateX: 20, scale: 0.9, y: 60 }, { rotateX: 0, scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: '.preview', start: 'top 92%', end: 'top 22%', scrub: 0.5 } });

      gsap.utils.toArray<HTMLElement>('.failures li').forEach((li) => {
        gsap.fromTo(li, { '--drawn': 0 }, { '--drawn': 1, duration: 1.1, ease: 'power3.inOut', scrollTrigger: { trigger: li, start: 'top 90%' } });
      });
      gsap.fromTo('.loop', { '--drawn': 0 }, { '--drawn': 1, ease: 'none', scrollTrigger: { trigger: '.loop', start: 'top 82%', end: 'top 34%', scrub: 0.5 } });

      ScrollTrigger.addEventListener('refresh', measure);
    }, page);
    measure();
    // Late images and fonts move the sections
    const sizes = new ResizeObserver(() => measure());
    sizes.observe(page);

    return () => {
      sizes.disconnect();
      ScrollTrigger.removeEventListener('refresh', measure);
      context.revert();
      gsap.ticker.remove(travel);
      gsap.ticker.remove(scroll);
      lenis.destroy();
    };
  }, [root, orb, motion]);
}
