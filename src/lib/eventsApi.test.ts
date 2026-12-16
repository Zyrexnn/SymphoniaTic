import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchEventsFromApi } from './eventsApi.ts';

const BASE = 'http://localhost:8082/api/v1';

test('fetchEventsFromApi rejects when response is not ok', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('error', { status: 500 });
  try {
    await assert.rejects(() => fetchEventsFromApi(BASE));
  } finally {
    globalThis.fetch = original;
  }
});

test('fetchEventsFromApi rejects when success is false', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ success: false, message: 'gagal' }), { status: 200 });
  try {
    await assert.rejects(() => fetchEventsFromApi(BASE));
  } finally {
    globalThis.fetch = original;
  }
});

test('fetchEventsFromApi returns empty array only when API succeeds with empty list', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
  try {
    const result = await fetchEventsFromApi(BASE);
    assert.deepEqual(result, []);
  } finally {
    globalThis.fetch = original;
  }
});
