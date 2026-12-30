import { test } from 'node:test';
import assert from 'node:assert/strict';
import smartAction from '../middleware/smartActions.js';

const timeout = { timeout: 3000 };

test('empty successful responses resolve to an empty string', timeout, async () => {
  for (const status of [201, 204]) {
    const response = {
      status,
      ok: true,
      text: async () => '',
      json: async () => { throw new SyntaxError('Empty body'); },
    };
    assert.equal(await smartAction(response), '', `HTTP ${status}`);
  }
});

test('JSON response text unwraps data and preserves plain text', timeout, async () => {
  const response = { ok: true, text: async () => '{"data":{"id":7}}' };
  assert.deepEqual(await smartAction(response), { id: 7 });
  assert.equal(await smartAction({ ok: true, text: async () => 'created' }), 'created');
});

test('responses with only json() remain supported', timeout, async () => {
  const response = { ok: true, json: async () => ({ data: { id: 8 } }) };
  assert.deepEqual(await smartAction(response), { id: 8 });
});

test('invalid JSON and failed response reads reject', timeout, async () => {
  await assert.rejects(smartAction({ ok: true, text: async () => '{invalid}' }), SyntaxError);
  const readError = new Error('Response read failed');
  await assert.rejects(smartAction({ ok: true, text: async () => { throw readError; } }), (error) => error === readError);
  await assert.rejects(smartAction({ ok: true, json: async () => { throw readError; } }), (error) => error === readError);
});

test('JSON error payloads reject with the reported error', timeout, async () => {
  const error = { message: 'Request failed' };
  const response = { ok: true, text: async () => JSON.stringify({ errors: [error] }) };
  await assert.rejects(smartAction(response), (reason) => reason.message === error.message);
  const typedError = { errorMessage: 'Request failed', errorType: 'Failure' };
  await assert.rejects(smartAction({ ok: true, json: async () => typedError }), (reason) => reason === typedError);
});

test('native fetch bodies are consumed once, including empty failures', timeout, async () => {
  const created = new Response(null, { status: 201 });
  assert.equal(await smartAction(created), '');
  const failure = new Response(null, { status: 404 });
  await assert.rejects(smartAction(failure), reason => reason === failure);
  const items = new Response('[1, null, {"at":"2024-01-02T12:30:00.000Z"}]');
  assert.deepEqual(await smartAction(items), [1, null, { at: new Date('2024-01-02T12:30:00.000Z') }]);
  const scalar = new Response('false', { headers: { 'Content-Type': 'application/json' } });
  assert.equal(await smartAction(scalar), false);
});

test('plain actions and synchronous json adapters retain their fallback', timeout, async () => {
  assert.equal(smartAction({}), false);
  const response = { ok: true, json() { throw new SyntaxError('Unexpected token'); } };
  assert.equal(await smartAction(response), response);
});
