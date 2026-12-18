import { guestStatus } from '../core/planner.mjs';
import { createWedding, getItem, getWeddingData, weddingKey } from './client.mjs';

export async function ensureWedding(weddingId) {
  if (await getItem(weddingKey(weddingId), 'META')) return;
  try {
    await createWedding(weddingId, { name: 'Wedding', date: '' });
  } catch (err) {
    if (err.name !== 'ConditionalCheckFailedException') throw err;
  }
}

export const delayOf = (legs, guestId) =>
  legs.find((l) => l.guestId === guestId && l.legNo === 1)?.delayMin ?? 0;

// Sirf 2 ya zyada legs wale mehman ka connection status hota hai
export function riskOf(guest, legs) {
  const mine = legs.filter((l) => l.guestId === guest.guestId);
  return mine.length > 1 ? guestStatus(guest, mine).status : undefined;
}

// Database ka data frontend ke shape mein badalta hai
export async function loadState(weddingId) {
  await ensureWedding(weddingId);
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