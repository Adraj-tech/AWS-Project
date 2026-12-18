import { loadState } from '../db/store.mjs';
import { reply, validId } from '../http.mjs';

export const handler = async (event) => {
  const weddingId = event.queryStringParameters?.weddingId;
  if (!validId(weddingId)) return reply(400, { message: 'weddingId is required' });
  return reply(200, await loadState(weddingId));
};