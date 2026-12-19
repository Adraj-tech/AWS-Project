import { authorizeWedding } from '../db/owner.mjs';
import { deleteWedding, listWeddings } from '../db/weddings.mjs';
import { reply, userOf, validId } from '../http.mjs';

export const handler = async (event) => {
  const sub = userOf(event);
  if (!sub) return reply(401, { message: 'login required' });

  // DELETE /weddings?weddingId=w2&force=1  (sirf owner)
  if (event.requestContext?.http?.method === 'DELETE') {
    const q = event.queryStringParameters ?? {};
    if (!validId(q.weddingId)) return reply(400, { message: 'weddingId is required' });

    const auth = await authorizeWedding(q.weddingId, sub, { createIfMissing: false });
    if (!auth.ok) return reply(auth.status, { message: auth.message });

    const r = await deleteWedding(q.weddingId, { force: q.force === '1' });
    if (r === 'not_found') return reply(404, { message: 'wedding not found' });
    if (r === 'claimed') return reply(409, { message: 'is wedding mein claimed pickups hain' });
    return reply(200, { ok: true });
  }

  // GET /weddings: sirf is host ki weddings
  return reply(200, { weddings: await listWeddings(sub) });
};