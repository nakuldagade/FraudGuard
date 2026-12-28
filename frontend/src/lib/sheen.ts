import type { PointerEvent } from 'react';

// Moves the soft highlight on a glass surface to the pointer. CSS variables only, so React does not re-render.
export const sheen = {
  onPointerMove(e: PointerEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - box.top}px`);
    e.currentTarget.style.setProperty('--sheen', '1');
  },
  onPointerLeave(e: PointerEvent<HTMLElement>) {
    e.currentTarget.style.setProperty('--sheen', '0.5');
  },
};
