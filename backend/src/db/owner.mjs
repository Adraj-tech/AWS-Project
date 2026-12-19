import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { createWedding, doc, getItem, ownerKeys, TABLE, weddingKey } from './client.mjs';

const isConflict = (e) => e?.name === 'ConditionalCheckFailedException';

// Purani wedding (ownerSub nahi) ko pehla login karne wala host apna bana leta hai.
async function adoptWedding(weddingId, sub) {
  const keys = ownerKeys(sub, weddingId);
  await doc.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: { PK: weddingKey(weddingId), SK: 'META' },
      UpdateExpression: 'SET ownerSub = :s, GSI1PK = :p, GSI1SK = :k',
      ConditionExpression: 'attribute_exists(PK) AND attribute_not_exists(ownerSub)',
      ExpressionAttributeValues: { ':s': sub, ':p': keys.GSI1PK, ':k': keys.GSI1SK },
    })
  );
}

// Host ke kaam (gaadi, mehman, plan, delete) ke liye: ye wedding is user ki hai ya nahi.
// - wedding nahi hai: createIfMissing ho to user ke naam par ban jaati hai
// - ownerSub same hai: ok
// - ownerSub nahi hai (purana data): pehla login karne wala owner banta hai
// - kisi aur ki hai: 403
// deps sirf tests ke liye hai.
export async function authorizeWedding(weddingId, sub, { createIfMissing = true, deps = {} } = {}) {
  const { get = getItem, create = createWedding, adopt = adoptWedding } = deps;
  if (!sub) return { ok: false, status: 401, message: 'login required' };

  let meta = await get(weddingKey(weddingId), 'META');
  if (!meta) {
    if (!createIfMissing) return { ok: false, status: 404, message: 'wedding not found' };
    try {
      await create(weddingId, { name: 'Wedding', date: '', ownerSub: sub });
      return { ok: true };
    } catch (e) {
      if (!isConflict(e)) throw e;
      meta = await get(weddingKey(weddingId), 'META'); // koi aur ne abhi bana di
    }
  }

  if (meta?.ownerSub === sub) return { ok: true };
  if (meta && !meta.ownerSub) {
    try {
      await adopt(weddingId, sub);
      return { ok: true };
    } catch (e) {
      if (!isConflict(e)) throw e;
    }
  }
  return { ok: false, status: 403, message: 'this wedding belongs to another host' };
}