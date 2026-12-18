import { claimPickupInDb } from '../db/claims.mjs';
import { getItem, weddingKey } from '../db/client.mjs';
import { parse, reply, validId } from '../http.mjs';

export const handler = async (event) => {
  const b = parse(event);
  if (!b || !validId(b.weddingId) || !b.pickupId || !b.carId || !Number.isInteger(b.version)) {
    return reply(400, { message: 'weddingId, pickupId, carId and version are required' });
  }

  const pickup = await getItem(weddingKey(b.weddingId), `PICKUP#${b.pickupId}`);
  if (!pickup) return reply(404, { message: 'pickup not found' });
  if (pickup.carId !== b.carId) return reply(403, { message: 'this pickup belongs to another car' });

  const result = await claimPickupInDb({
    weddingId: b.weddingId,
    pickupId: b.pickupId,
    carId: b.carId,
    claim: { driverId: b.carId, expectedVersion: b.version, seatsNeeded: pickup.count },
  });
  if (!result.ok) return reply(result.status, { message: result.reason });
  return reply(200, { ok: true });
};