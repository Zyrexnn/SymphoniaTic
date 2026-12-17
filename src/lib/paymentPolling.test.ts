import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAYMENT_POLL_BASE_MS,
  PAYMENT_POLL_MAX_MS,
  nextPollDelayMs,
  isPollableStatus,
} from './paymentPolling.ts';

test('nextPollDelayMs computes exponential backoff capped at PAYMENT_POLL_MAX_MS', () => {
  assert.equal(PAYMENT_POLL_BASE_MS, 5000);
  assert.equal(PAYMENT_POLL_MAX_MS, 30000);
  assert.equal(nextPollDelayMs(0), 5000);
  assert.equal(nextPollDelayMs(1), 10000);
  assert.equal(nextPollDelayMs(2), 20000);
  assert.equal(nextPollDelayMs(3), 30000);
  assert.equal(nextPollDelayMs(10), 30000);
  assert.equal(nextPollDelayMs(-2), 5000);
});

test('isPollableStatus only returns true for PENDING_PAYMENT case-insensitively', () => {
  assert.equal(isPollableStatus('PENDING_PAYMENT'), true);
  assert.equal(isPollableStatus('pending_payment'), true);
  assert.equal(isPollableStatus('ISSUED'), false);
  assert.equal(isPollableStatus('EXPIRED'), false);
  assert.equal(isPollableStatus('CANCELLED'), false);
  assert.equal(isPollableStatus(undefined), false);
});
