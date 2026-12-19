import { randomUUID } from 'node:crypto';
import { addGuest } from '../db/client.mjs';
import { toMinutes } from '../core/planner.mjs';
import { authorizeWedding } from '../db/owner.mjs';
import { removeGuest } from '../db/store.mjs';
import { parse, reply, userOf, validId } from '../http.mjs';

const TIME = /^\d{2}:\d{2}$/;

async function createGuest(event) {
  const b = parse(event);
  if (!b || !validId(b.weddingId) || !b.name || !b.train || !TIME.test(b.arrival ?? '')) {
    return reply(400, { message: 'weddingId, name, train and arrival (HH:MM) are required' });
  }
  const count = Number(b.count);
  if (!Number.isInteger(count) || count < 1 || count > 12) {
    return reply(400, { message: 'count must be between 1 and 12' });
  }

  // Pehli leg: pehli train junction par kab pahunchegi.
  // Optional doosri leg (train2 + departure2): agli train junction se kab chhutegi.
  const legs = [{ trainNo: String(b.train), from: '', to: 'Junction', eta: toMinutes(b.arrival) }];
  if (b.train2 && TIME.test(b.departure2 ?? '')) {
    legs.push({ trainNo: String(b.train2), from: 'Junction', to: 'Patna', eta: toMinutes(b.departure2) });
  }

  const auth = await authorizeWedding(b.weddingId, userOf(event));
  if (!auth.ok) return reply(auth.status, { message: auth.message });
  const guestId = randomUUID().slice(0, 8);
  await addGuest(b.weddingId, guestId, {
    name: String(b.name),
    count,
    elderly: Boolean(b.elderly),
    wheelchair: Boolean(b.wheelchair),
    train: String(b.train),
    arrival: b.arrival,
    legs,
  });
  return reply(201, { guestId });
}

export const handler = async (event) => {
  // DELETE /guests?weddingId=&guestId=
  if (event.requestContext?.http?.method === 'DELETE') {
    const q = event.queryStringParameters ?? {};
    if (!validId(q.weddingId) || !validId(q.guestId)) {
      return reply(400, { message: 'weddingId and guestId are required' });
    }
    const auth = await authorizeWedding(q.weddingId, userOf(event), { createIfMissing: false });
    if (!auth.ok) return reply(auth.status, { message: auth.message });
    const r = await removeGuest(q.weddingId, q.guestId);
    return r.ok ? reply(200, { ok: true }) : reply(r.status, { message: r.message });
  }
  return createGuest(event);
};