export type Car = { carId: string; name: string; driver: string; seats: number; wheelchair: boolean };
import { AUTH_ON, getIdToken, signOut } from './auth';

export type Guest = {
  guestId: string;
  name: string;
  count: number;
  elderly: boolean;
  wheelchair: boolean;
  train: string;
  arrival: string;
  delayMin: number;
  train2?: string; // connecting train (optional)
  departure2?: string; // when it leaves (HH:MM)
};
export type ParsedGuest = Omit<Guest, 'guestId' | 'delayMin'>;
export type ParsedDelay = { train: string; delayMin: number };
export type Pickup = {
  pickupId: string;
  guestId: string;
  carId: string;
  status: 'open' | 'claimed';
  version: number;
  risk?: 'safe' | 'risk' | 'missed';
};
export type State = { cars: Car[]; guests: Guest[]; pickups: Pickup[] };
export type WeddingSummary = { weddingId: string; createdAt: string; cars: number; guests: number };

const API_URL = import.meta.env.VITE_API_URL ?? '';
export const DEMO = !API_URL; // no backend: data stays in this browser tab

// Wedding ID browser mein save hoti hai. Default 'w1'.
const WEDDING_KEY = 'stationsaathi.wedding';
export const getWedding = (): string => localStorage.getItem(WEDDING_KEY) || 'w1';
export const setWedding = (id: string) => localStorage.setItem(WEDDING_KEY, id.trim());
export const isValidWedding = (id: string) => /^[\w-]{1,40}$/.test(id);

let mock: State = { cars: [], guests: [], pickups: [] };
const id = () => Math.random().toString(36).slice(2, 8);

async function send<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: object): Promise<T> {
  const token = AUTH_ON ? await getIdToken() : null;
  const headers: Record<string, string> = {};
  if (body) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: Object.keys(headers).length ? headers : undefined,
    body: body ? JSON.stringify({ weddingId: getWedding(), ...body }) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (res.status === 401 && token) {
    signOut(); // token kharab ya expire: dobara login screen
    location.reload();
  }
  if (!res.ok) {
    throw Object.assign(new Error(data?.message ?? `Request failed (${res.status})`), { status: res.status });
  }
  return data as T;
}

export async function getState(): Promise<State> {
  return DEMO ? structuredClone(mock) : send<State>('GET', `/state?weddingId=${getWedding()}`);
}

export async function addCar(car: Omit<Car, 'carId'>) {
  if (DEMO) mock.cars.push({ ...car, carId: id() });
  else await send('POST', '/cars', car);
}

export async function removeCar(carId: string) {
  if (DEMO) {
    if (mock.pickups.some((p) => p.carId === carId && p.status === 'claimed'))
      throw new Error('is gaadi ke pickup claim ho chuke hain, pehle unhe hatao');
    mock.cars = mock.cars.filter((c) => c.carId !== carId);
    mock.pickups = mock.pickups.filter((p) => p.carId !== carId);
    return;
  }
  await send('DELETE', `/cars?weddingId=${getWedding()}&carId=${carId}`);
}

export async function addGuest(guest: Omit<Guest, 'guestId' | 'delayMin'>) {
  if (DEMO) mock.guests.push({ ...guest, guestId: id(), delayMin: 0 });
  else await send('POST', '/guests', guest);
}

export async function removeGuest(guestId: string) {
  if (DEMO) {
    if (mock.pickups.some((p) => p.guestId === guestId && p.status === 'claimed'))
      throw new Error('is mehman ka pickup claim ho chuka hai, pehle use hatao');
    mock.guests = mock.guests.filter((g) => g.guestId !== guestId);
    mock.pickups = mock.pickups.filter((p) => p.guestId !== guestId);
    return;
  }
  await send('DELETE', `/guests?weddingId=${getWedding()}&guestId=${guestId}`);
}

export async function makePlan() {
  if (!DEMO) {
    await send('POST', '/planner', {});
    return;
  }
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
  if (!DEMO) {
    await send('POST', '/claim', { pickupId: p.pickupId, carId: p.carId, version: p.version });
    return;
  }
  const found = mock.pickups.find((x) => x.pickupId === p.pickupId);
  if (!found || found.status !== 'open') throw new Error('Already claimed');
  found.status = 'claimed';
  found.version++;
}

export async function addDelay(guestId: string, delayMin: number) {
  if (!DEMO) {
    await send('POST', '/delay', { guestId, delayMin });
    return;
  }
  const g = mock.guests.find((x) => x.guestId === guestId);
  if (g) g.delayMin += delayMin;
}

export async function getWeddings(): Promise<WeddingSummary[]> {
  if (DEMO) {
    return [{ weddingId: getWedding(), createdAt: '', cars: mock.cars.length, guests: mock.guests.length }];
  }
  const d = await send<{ weddings: WeddingSummary[] }>('GET', '/weddings');
  return d.weddings;
}

export async function removeWedding(weddingId: string, force = false) {
  if (DEMO) {
    mock = { cars: [], guests: [], pickups: [] };
    return;
  }
  await send('DELETE', `/weddings?weddingId=${weddingId}&force=${force ? 1 : 0}`);
}

const NO_AI = 'The AI helper needs the AWS backend. It is not available in demo mode.';

export async function parseGuestsText(text: string): Promise<ParsedGuest[]> {
  if (DEMO) throw new Error(NO_AI);
  return (await send<{ guests: ParsedGuest[] }>('POST', '/parse', { kind: 'guests', text })).guests;
}

export async function parseDelayText(text: string): Promise<ParsedDelay[]> {
  if (DEMO) throw new Error(NO_AI);
  return (await send<{ delays: ParsedDelay[] }>('POST', '/parse', { kind: 'delay', text })).delays;
}