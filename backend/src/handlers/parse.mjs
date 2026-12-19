import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { parseWithModel } from '../core/aiparse.mjs';
import { parse, reply, userOf } from '../http.mjs';

const client = new BedrockRuntimeClient({});

async function converse({ system, text }) {
  const out = await client.send(
    new ConverseCommand({
      modelId: process.env.MODEL_ID,
      system: [{ text: system }],
      messages: [{ role: 'user', content: [{ text }] }],
      inferenceConfig: { maxTokens: 800, temperature: 0 },
    })
  );
  return (out.output?.message?.content ?? []).map((c) => c.text ?? '').join('');
}

// POST /parse  { kind: 'guests' | 'delay', text }  (login zaroori)
export const handler = async (event) => {
  if (!userOf(event)) return reply(401, { message: 'login required' });
  if (!process.env.MODEL_ID) return reply(503, { message: 'AI is not set up on this backend (MODEL_ID is empty).' });

  const b = parse(event);
  if (!b) return reply(400, { message: 'invalid JSON' });
  try {
    const r = await parseWithModel(b.kind, b.text, converse);
    return reply(r.status, r.body);
  } catch (err) {
    console.error('bedrock error', err?.name, err?.message);
    return reply(502, { message: 'The AI service could not answer right now. Add the details manually.' });
  }
};