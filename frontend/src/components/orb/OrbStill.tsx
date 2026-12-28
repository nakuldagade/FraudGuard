// A drawn version of the orb: shown while the 3D one loads, and instead of it when the browser has no WebGL.
const RADIUS = 92;

const STRATA = Array.from({ length: 19 }, (_, i) => {
  const lat = -0.94 + (i / 18) * 1.88;
  const half = Math.sqrt(1 - lat * lat) * RADIUS;
  const points = Array.from({ length: 33 }, (_, j) => {
    const u = (j / 32) * 2 - 1;
    const edge = 1 - u * u; // waves flatten towards the silhouette
    const wave = Math.sin(u * 3.1 + lat * 4.2) * 7.5 + Math.sin(u * 6.4 - lat * 6) * 3;
    return `${(100 + u * half).toFixed(1)} ${(100 - lat * RADIUS + wave * edge).toFixed(1)}`;
  });
  return { d: `M${points.join('L')}`, light: 0.25 + 0.75 * ((lat + 1) / 2) };
});

export function OrbStill() {
  return (
    <svg className="orb-still" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <radialGradient id="orb-body" cx="36%" cy="28%" r="80%">
          <stop offset="0" stopColor="#0f4a34" />
          <stop offset="0.5" stopColor="#072117" />
          <stop offset="1" stopColor="#030906" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r={RADIUS + 2} fill="url(#orb-body)" />
      <g fill="none" strokeWidth="1" strokeLinejoin="round">
        {STRATA.map((s) => <path key={s.d} d={s.d} stroke={s.light > 0.62 ? '#6ee7b7' : '#10b981'} opacity={s.light} />)}
      </g>
    </svg>
  );
}
