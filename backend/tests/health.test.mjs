import test from 'node:test';
import assert from 'node:assert';
import { handler } from '../src/handlers/health.mjs';

test('health returns 200', async () => assert.equal((await handler()).statusCode, 200));
