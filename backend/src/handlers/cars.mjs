import { randomUUID } from 'node:crypto';
import { addCar } from '../db/client.mjs';
import { ensureWedding, loadState } from '../db/store.mjs';
import { parse, reply, validId } from '../http.mjs';

export const handler = async (event) => {
  // POST /cars: nayi gaadi save karo
  if (event.requestContext?.http?.method === 'POST') {
    const b = parse(event);
    const seats = Number(b?.seats);
    if (!b || !validId(b.weddingId) || !b.name || !b.driver || !Number.isInteger(seats) || seats < 1 || seats > 12) {
      return reply(400, { message: 'weddingId, name, driver and seats (1-12) are required' });
    }
    await ensureWedding(b.weddingId);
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

  // GET: state wapas karo (state.mjs jaisa)
  const weddingId = event.queryStringParameters?.weddingId;
  if (!validId(weddingId)) return reply(400, { message: 'weddingId is required' });
  return reply(200, await loadState(weddingId));
};