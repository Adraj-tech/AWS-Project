import { guestStatus } from '../core/planner.mjs';
import { deleteItem, getWeddingData, weddingKey } from './client.mjs';

export const delayOf = (legs, guestId) =>
  legs.find((l) => l.guestId === guestId && l.legNo === 1)?.delayMin ?? 0;

function secondLeg(legs, guestId) {
  const l = legs.find((x) => x.guestId === guestId && x.legNo === 2);
  return l ? { train2: l.trainNo, departure2: hhmm(l.eta) } : {};
}

// Sirf 2 ya zyada legs wale mehman ka connection status hota hai
export function riskOf(guest, legs) {
  const mine = legs.filter((l) => l.guestId === guest.guestId);
  return mine.length > 1 ? guestStatus(guest, mine).status : undefined;
}

const hhmm = (min) => {
  const x = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

// Database ka data frontend ke shape mein badalta hai.
// GET /state sabke liye khula hai (driver link), isliye ye kuch create nahi karta.
export async function loadState(weddingId) {
  const { guests, legs, cars, pickups } = await getWeddingData(weddingId);
  const guestById = new Map(guests.map((g) => [g.guestId, g]));

  return {
    cars: cars.map((c) => ({
      carId: c.carId,
      name: c.name,
      driver: c.driver,
      seats: c.seats,
      wheelchair: !!c.wheelchairSpace,
    })),
    guests: guests.map((g) => ({
      guestId: g.guestId,
      name: g.name,
      count: g.count,
      elderly: !!g.elderly,
      wheelchair: !!g.wheelchair,
      train: g.train,
      arrival: g.arrival,
      delayMin: delayOf(legs, g.guestId),
      // Doosri train (connection) ho to uska number aur chhutne ka time
      ...secondLeg(legs, g.guestId),
    })),
    pickups: pickups.map((p) => ({
      pickupId: p.pickupId,
      guestId: p.guestId,
      carId: p.carId,
      status: p.status,
      version: p.version,
      risk: guestById.has(p.guestId) ? riskOf(guestById.get(p.guestId), legs) : undefined,
    })),
  };
}

// Gaadi delete. Claimed pickup ho to mana. Open pickups bhi saath mein jaayenge.
export async function removeCar(weddingId, carId) {
  const PK = weddingKey(weddingId);
  const { cars, pickups } = await getWeddingData(weddingId);
  if (!cars.some((c) => c.carId === carId)) return { ok: false, status: 404, message: 'car not found' };
  if (pickups.some((p) => p.carId === carId && p.status === 'claimed'))
    return { ok: false, status: 409, message: 'is gaadi ke pickup claim ho chuke hain, pehle unhe hatao' };

  await deleteItem(PK, `CAR#${carId}`);
  for (const p of pickups.filter((x) => x.carId === carId)) await deleteItem(PK, p.SK);
  return { ok: true };
}

// Mehman (family) delete. Legs aur open pickups bhi hatenge.
export async function removeGuest(weddingId, guestId) {
  const PK = weddingKey(weddingId);
  const { guests, legs, pickups } = await getWeddingData(weddingId);
  if (!guests.some((g) => g.guestId === guestId)) return { ok: false, status: 404, message: 'guest not found' };
  if (pickups.some((p) => p.guestId === guestId && p.status === 'claimed'))
    return { ok: false, status: 409, message: 'is mehman ka pickup claim ho chuka hai, pehle use hatao' };

  await deleteItem(PK, `GUEST#${guestId}`);
  for (const l of legs.filter((x) => x.guestId === guestId)) await deleteItem(PK, l.SK);
  for (const p of pickups.filter((x) => x.guestId === guestId)) await deleteItem(PK, p.SK);
  return { ok: true };
}