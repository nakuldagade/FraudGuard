// Round axis steps: 0, 5, 10... or 0, 20, 40... and never a fraction of a payment
export function niceTicks(max: number, count = 4): number[] {
  const raw = Math.max(max, 1) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw && (s >= 5 || Number.isInteger(s))) ?? power * 10);
  const ticks = [];
  for (let t = 0; t < max + step; t += step) ticks.push(Math.round(t));
  return ticks;
}
