import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import { deleteItem, doc, getWeddingData, listItems, TABLE, weddingKey } from './client.mjs';

const idOf = (PK) => PK.replace('WEDDING#', '');

// Sab weddings ki list. Har wedding ka META item scan karke, phir uska count nikalta hai.
export async function listWeddings() {
  const metas = [];
  let ExclusiveStartKey;
  do {
    const res = await doc.send(
      new ScanCommand({
        TableName: TABLE,
        FilterExpression: '#sk = :meta',
        ExpressionAttributeNames: { '#sk': 'SK' },
        ExpressionAttributeValues: { ':meta': 'META' },
        ExclusiveStartKey,
      })
    );
    metas.push(...(res.Items ?? []));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  const list = await Promise.all(
    metas.map(async (m) => {
      const weddingId = idOf(m.PK);
      const d = await getWeddingData(weddingId);
      return {
        weddingId,
        createdAt: m.createdAt ?? '',
        cars: d.cars.length,
        guests: d.guests.length,
      };
    })
  );
  return list.sort((a, b) => a.weddingId.localeCompare(b.weddingId));
}

// Wedding ka saara data delete. Claimed pickup ho to force ke bina nahi.
// Return: 'deleted' | 'not_found' | 'claimed'
export async function deleteWedding(weddingId, { force = false } = {}) {
  const PK = weddingKey(weddingId);
  const items = await listItems(PK);
  if (items.length === 0) return 'not_found';

  const hasClaimed = items.some((i) => i.type === 'pickup' && i.status === 'claimed');
  if (hasClaimed && !force) return 'claimed';

  for (const i of items) await deleteItem(PK, i.SK);
  return 'deleted';
}