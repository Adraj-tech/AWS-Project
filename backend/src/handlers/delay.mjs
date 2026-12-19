import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { buildAlerts } from '../core/alert.mjs';
import { guestStatus } from '../core/planner.mjs';
import { doc, getWeddingData, TABLE, weddingKey } from '../db/client.mjs';
import { parse, reply, validId } from '../http.mjs';

const sns = new SNSClient({});

export const handler = async (event) => {
  const b = parse(event);
  const minutes = Number(b?.delayMin);
  if (!b || !validId(b.weddingId) || !b.guestId || !Number.isInteger(minutes) || Math.abs(minutes) > 600) {
    return reply(400, { message: 'weddingId, guestId and delayMin (-600 to 600) are required' });
  }

  const { guests, legs } = await getWeddingData(b.weddingId);
  const guest = guests.find((g) => g.guestId === b.guestId);
  if (!guest) return reply(404, { message: 'guest not found' });

  const mine = legs.filter((l) => l.guestId === b.guestId);
  const before = guestStatus(guest, mine).status;

  await doc.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: { PK: weddingKey(b.weddingId), SK: `LEG#${b.guestId}#1` },
      UpdateExpression: 'SET delayMin = if_not_exists(delayMin, :zero) + :n, delayAt = :now REMOVE staleAlerted',
      ExpressionAttributeValues: { ':zero': 0, ':n': minutes, ':now': new Date().toISOString() },
    })
  );

  const updated = mine.map((l) => (l.legNo === 1 ? { ...l, delayMin: (l.delayMin ?? 0) + minutes } : l));
  const after = guestStatus(guest, updated);

  // Alert sirf tab jab status badle
  const alerts = buildAlerts({
    prevStatuses: { [b.guestId]: before },
    newStatuses: [after],
    guests: [guest],
  });
  if (alerts.length && process.env.ALERT_TOPIC_ARN) {
    await sns.send(
      new PublishCommand({
        TopicArn: process.env.ALERT_TOPIC_ARN,
        Subject: 'StationSaathi alert',
        Message: alerts.map((a) => a.message).join('\n'),
      })
    );
  }
  return reply(200, { status: after.status, alerts: alerts.length });
};