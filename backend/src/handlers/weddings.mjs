import { deleteWedding, listWeddings } from '../db/weddings.mjs';
import { reply, validId } from '../http.mjs';

export const handler = async (event) => {
  // DELETE /weddings?weddingId=w2&force=1
  if (event.requestContext?.http?.method === 'DELETE') {
    const q = event.queryStringParameters ?? {};
    if (!validId(q.weddingId)) return reply(400, { message: 'weddingId is required' });

    const r = await deleteWedding(q.weddingId, { force: q.force === '1' });
    if (r === 'not_found') return reply(404, { message: 'wedding not found' });
    if (r === 'claimed') return reply(409, { message: 'is wedding mein claimed pickups hain' });
    return reply(200, { ok: true });
  }

  // GET /weddings: sab weddings ki list
  return reply(200, { weddings: await listWeddings() });
};
