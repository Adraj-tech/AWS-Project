import type { Guest } from '../api/client';

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

// 1440 minute ke baad wrap karta hai (raat 12 ke paar delay)
export const fmt = (min: number) => {
  const x = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

export const effectiveMin = (g: Guest) => toMin(g.arrival) + (g.delayMin || 0);
export const effectiveArrival = (g: Guest) => fmt(effectiveMin(g));
export const byArrival = (a: Guest, b: Guest) => effectiveMin(a) - effectiveMin(b);