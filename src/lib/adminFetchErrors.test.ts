import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchAdminMetricsWith,
  fetchAdminOrdersWith,
  fetchAdminRefundsWith,
} from './adminApi.ts';

const BASE = 'http://localhost:8082/api/v1';
const HEADERS = { Authorization: 'Bearer tok' };

test('admin fetchers reject on HTTP error instead of returning empty/null', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('unauthorized', { status: 401 });
  try {
    await assert.rejects(() => fetchAdminMetricsWith(BASE, HEADERS));
    await assert.rejects(() => fetchAdminOrdersWith(BASE, HEADERS));
    await assert.rejects(() => fetchAdminRefundsWith(BASE, HEADERS));
  } finally {
    globalThis.fetch = original;
  }
});

test('admin fetchers reject when API returns success: false', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ success: false, message: 'Akses ditolak' }), { status: 200 });
  try {
    await assert.rejects(() => fetchAdminMetricsWith(BASE, HEADERS));
    await assert.rejects(() => fetchAdminOrdersWith(BASE, HEADERS));
    await assert.rejects(() => fetchAdminRefundsWith(BASE, HEADERS));
  } finally {
    globalThis.fetch = original;
  }
});
