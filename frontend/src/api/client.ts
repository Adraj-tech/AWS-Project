export type Car = { carId: string; name: string; driver: string; seats: number; wheelchair: boolean };
export type Guest = { guestId: string; name: string; count: number; elderly: boolean; wheelchair: boolean; train: string; arrival: string; delayMin: number };
export type Pickup = { pickupId: string; guestId: string; carId: string; status: 'open' | 'claimed'; version: number; risk?: 'safe' | 'risk' | 'missed' };
export type State = { cars: Car[]; guests: Guest[]; pickups: Pickup[] };

const API_URL = import.meta.env.VITE_API_URL ?? '';
const WEDDING = 'w1';
export const DEMO = !API_URL; // no backend: data stays in this browser tab

const mock: State = { cars: [], guests: [], pickups: [] };
const id = () => Math.random().toString(36).slice(2, 8);

async function call<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, body && {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ weddingId: WEDDING, ...body }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? `Request failed (${res.status})`);
  return res.json();
}

export async function getState(): Promise<State> {
  return DEMO ? structuredClone(mock) : call<State>(`/state?weddingId=${WEDDING}`);
}

export async function addCar(car: Omit<Car, 'carId'>) {
  if (DEMO) mock.cars.push({ ...car, carId: id() });
  else await call('/cars', car);
}

export async function addGuest(guest: Omit<Guest, 'guestId' | 'delayMin'>) {
  if (DEMO) mock.guests.push({ ...guest, guestId: id(), delayMin: 0 });
  else await call('/guests', guest);
}

export async function makePlan() {
  if (!DEMO) { await call('/planner', {}); return; }
  // Rough stand-in only. The real solver belongs in the backend.
  const free = new Map(mock.cars.map((c) => [c.carId, c.seats]));
  mock.pickups = mock.guests.flatMap((g) => {
    const car = mock.cars.find((c) => free.get(c.carId)! >= g.count && (!g.wheelchair || c.wheelchair));
    if (!car) return [];
    free.set(car.carId, free.get(car.carId)! - g.count);
    return [{ pickupId: id(), guestId: g.guestId, carId: car.carId, status: 'open' as const, version: 1 }];
  });
}

export async function claim(p: Pickup) {
  if (!DEMO) { await call('/claim', { pickupId: p.pickupId, carId: p.carId, version: p.version }); return; }
  const found = mock.pickups.find((x) => x.pickupId === p.pickupId);
  if (!found || found.status !== 'open') throw new Error('Already claimed');
  found.status = 'claimed';
  found.version++;
}

export async function addDelay(guestId: string, delayMin: number) {
  if (!DEMO) { await call('/delay', { guestId, delayMin }); return; }
  const g = mock.guests.find((x) => x.guestId === guestId);
  if (g) g.delayMin += delayMin;
}