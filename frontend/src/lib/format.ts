// Formatting helpers shared by every page

export const formatMoney = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`; // three letters that are not a real currency
  }
};

export const formatNumber = (n: number) => n.toLocaleString('en-IN');

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export const formatDay = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const UNITS: [number, string][] = [[86_400, 'day'], [3_600, 'hour'], [60, 'minute']];

// "5 minutes ago"; older than a week shows the date
export function formatAgo(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds > 7 * 86_400) return formatDay(iso);
  for (const [size, name] of UNITS) {
    const n = Math.floor(seconds / size);
    if (n >= 1) return `${n} ${name}${n === 1 ? '' : 's'} ago`;
  }
  return 'just now';
}

// A gap between two payments: 45 -> "45 seconds", 5400 -> "1.5 hours"
export function formatDuration(seconds: number): string {
  if (seconds < 90) return `${Math.round(seconds)} second${Math.round(seconds) === 1 ? '' : 's'}`;
  if (seconds < 5_400) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 172_800) return `${Number((seconds / 3_600).toFixed(1))} hours`;
  return `${Number((seconds / 86_400).toFixed(1))} days`;
}

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

// 0.4% should not read as 0%
export const formatShare = (part: number, whole: number) => {
  if (part > 0 && percent(part, whole) === 0) return '<1%';
  if (part < whole && percent(part, whole) === 100) return '>99%';
  return `${percent(part, whole)}%`;
};

export const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;

export const shortId = (id: string) => id.slice(0, 8);

// "CONFIRMED_FRAUD" -> "Confirmed fraud"
export const humanize = (value: string) => {
  const s = value.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.trim());
