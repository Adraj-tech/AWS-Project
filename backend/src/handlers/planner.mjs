import { randomUUID } from 'node:crypto';
import { DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { doc, getWeddingData, putItem, TABLE, weddingKey } from '../db/client.mjs';
import { planWedding, toMinutes } from '../core/planner.mjs';
import { authorizeWedding } from '../db/owner.mjs';
import { parse, reply, userOf, validId } from '../http.mjs';

export const handler = async (event) => {
  const b = parse(event);
  if (!b || !validId(b.weddingId)) return reply(400, { message: 'weddingId is required' });

  const auth = await authorizeWedding(b.weddingId, userOf(event));
  if (!auth.ok) return reply(auth.status, { message: auth.message });
  const { guests, legs, cars, pickups } = await getWeddingData(b.weddingId);

  // Jo pickup claim ho chuke hain wo nahi badlenge. Baaki ka plan dobara banega.
  const claimed = pickups.filter((p) => p.status === 'claimed');
  const claimedGuests = new Set(claimed.map((p) => p.guestId));
  const wheelTaken = new Set(
    claimed.filter((p) => guests.find((g) => g.guestId === p.guestId)?.wheelchair).map((p) => p.carId)
  );

  // Effective arrival: original time + delay (leg 1 ka delay, jaisa frontend dikhata hai).
  // Jo pehle pahunchega, use pehle seat milegi.
  const arrivalOf = (g) => {
    const leg1 = legs.find((l) => l.guestId === g.guestId && l.legNo === 1);
    return toMinutes(g.arrival) + (leg1?.delayMin ?? 0);
  };

  const solverCars = cars.map((c) => ({
    carId: c.carId,
    seats: c.seatsFree,
    wheelchairSpace: c.wheelchairSpace && !wheelTaken.has(c.carId),
    heater: !!c.heater,
  }));
  const todo = guests
    .filter((g) => !claimedGuests.has(g.guestId))
    .sort((a, b) => arrivalOf(a) - arrivalOf(b));
  const plan = planWedding({ guests: todo, legs, cars: solverCars });

  for (const p of pickups.filter((x) => x.status === 'open')) {
    await doc.send(new DeleteCommand({ TableName: TABLE, Key: { PK: p.PK, SK: p.SK } }));
  }
  for (const a of plan.assignments) {
    const pickupId = randomUUID().slice(0, 8);
    await putItem({
      PK: weddingKey(b.weddingId),
      SK: `PICKUP#${pickupId}`,
      type: 'pickup',
      pickupId,
      guestId: a.guestId,
      carId: a.carId,
      count: a.seatsUsed,
      status: 'open',
      version: 1,
    });
  }
  return reply(200, { assigned: plan.assignments.length, unassigned: plan.unassigned });
};