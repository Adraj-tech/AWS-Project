import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { staleLegs, staleMessage } from '../core/stale.mjs';
import { doc, getItem, TABLE } from '../db/client.mjs';

const sns = new SNSClient({});

// Har 15 minute (EventBridge): purane delay ke liye ek email, phir flag lagao taaki dobara na jaye.
// Scan chhote table ke liye theek hai; badi scale par delayAt ka index lagana hoga.
export const handler = async () => {
  const legs = [];
  let ExclusiveStartKey;
  do {
    const res = await doc.send(
      new ScanCommand({
        TableName: TABLE,
        FilterExpression: '#t = :leg AND delayMin > :zero AND attribute_exists(delayAt) AND attribute_not_exists(staleAlerted)',
        ExpressionAttributeNames: { '#t': 'type' },
        ExpressionAttributeValues: { ':leg': 'leg', ':zero': 0 },
        ExclusiveStartKey,
      })
    );
    legs.push(...(res.Items ?? []));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  const now = Date.now();
  const stale = staleLegs(legs, now);
  const lines = [];
  for (const l of stale) {
    const guest = await getItem(l.PK, `GUEST#${l.guestId}`);
    lines.push(staleMessage(l, guest?.name ?? l.guestId, now));
    await doc.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { PK: l.PK, SK: l.SK },
        UpdateExpression: 'SET staleAlerted = :t',
        ExpressionAttributeValues: { ':t': true },
      })
    );
  }
  if (lines.length && process.env.ALERT_TOPIC_ARN) {
    await sns.send(
      new PublishCommand({ TopicArn: process.env.ALERT_TOPIC_ARN, Subject: 'StationSaathi: purani delay info', Message: lines.join('\n') })
    );
  }
  return { checked: legs.length, stale: lines.length };
};