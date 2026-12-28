// Fixed contour lines behind the whole app: the orb's strata, unrolled. They are what the glass surfaces let through.
// Drawn once and never animated, so blurring them costs nothing while people work.
const LINES = Array.from({ length: 30 }, (_, i) => {
  const v = i / 29;
  const points = Array.from({ length: 61 }, (_, j) => {
    const u = j / 60;
    const right = Math.exp(-((u - 0.86) ** 2) / 0.05 - (v - 0.2) ** 2 / 0.16);
    const left = Math.exp(-((u - 0.05) ** 2) / 0.02 - (v - 0.72) ** 2 / 0.1);
    const y = v * 1000 + Math.sin(u * 5.2 + v * 4) * 20 + Math.sin(u * 11 - v * 7) * 7 - right * 150 * Math.cos(v * 7 + u * 2) + left * 90 * Math.sin(v * 9);
    return `${(u * 1600).toFixed(0)} ${y.toFixed(1)}`;
  });
  return `M${points.join('L')}`;
});

export function Backdrop() {
  return (
    <svg className="backdrop" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="backdrop-line" x1="0" x2="1">
          <stop offset="0" stopColor="#10b981" stopOpacity="0.75" />
          <stop offset="0.3" stopColor="#10b981" stopOpacity="0.2" />
          <stop offset="0.65" stopColor="#10b981" stopOpacity="0.14" />
          <stop offset="1" stopColor="#6ee7b7" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#backdrop-line)" strokeWidth="1.2">
        {LINES.map((d) => <path key={d} d={d} />)}
      </g>
    </svg>
  );
}
