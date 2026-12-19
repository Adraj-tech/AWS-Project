import { randomUUID } from 'node:crypto';
import { addCar } from '../db/client.mjs';
import { authorizeWedding } from '../db/owner.mjs';
import { loadState, removeCar } from '../db/store.mjs';
import { parse, reply, userOf, validId } from '../http.mjs';

// Host ke kaam: sirf wedding ka owner kar sakta hai
const deny = async (weddingId, event, opts) => {
  const a = await authorizeWedding(weddingId, userOf(event), opts);
  return a.ok ? null : reply(a.status, { message: a.message });
};

const methodOf = (event) => event.requestContext?.http?.method;

export const handler = async (event) => {
  // DELETE /cars?weddingId=&carId=
  if (methodOf(event) === 'DELETE') {
    const q = event.queryStringParameters ?? {};
    if (!validId(q.weddingId) || !validId(q.carId)) {
      return reply(400, { message: 'weddingId and carId are required' });
    }
    const denied = await deny(q.weddingId, event, { createIfMissing: false });
    if (denied) return denied;
    const r = await removeCar(q.weddingId, q.carId);
    return r.ok ? reply(200, { ok: true }) : reply(r.status, { message: r.message });
  }

  // POST /cars: nayi gaadi save karo
  if (methodOf(event) === 'POST') {
    const b = parse(event);
    const seats = Number(b?.seats);
    if (!b || !validId(b.weddingId) || !b.name || !b.driver || !Number.isInteger(seats) || seats < 1 || seats > 12) {
      return reply(400, { message: 'weddingId, name, driver and seats (1-12) are required' });
    }
    const denied = await deny(b.weddingId, event);
    if (denied) return denied;
    const carId = randomUUID().slice(0, 8);
    await addCar(b.weddingId, carId, {
      name: String(b.name),
      driver: String(b.driver),
      seats,
      wheelchairSpace: Boolean(b.wheelchair),
      heater: Boolean(b.heater),
    });
    return reply(201, { carId });
  }

  // GET: state wapas karo
  const weddingId = event.queryStringParameters?.weddingId;
  if (!validId(weddingId)) return reply(400, { message: 'weddingId is required' });
  return reply(200, await loadState(weddingId));
};