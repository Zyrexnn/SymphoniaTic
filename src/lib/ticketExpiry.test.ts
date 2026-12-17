import test from 'node:test';
import assert from 'node:assert/strict';
import { isConcertExpiredAt, resolveEventGraceMs } from './ticketExpiry.ts';

test('resolveEventGraceMs uses default 6 hours for empty or invalid values', () => {
  assert.equal(resolveEventGraceMs(undefined), 6 * 60 * 60 * 1000);
  assert.equal(resolveEventGraceMs(''), 6 * 60 * 60 * 1000);
  assert.equal(resolveEventGraceMs('0'), 6 * 60 * 60 * 1000);
  assert.equal(resolveEventGraceMs('-3'), 6 * 60 * 60 * 1000);
  assert.equal(resolveEventGraceMs('abc'), 6 * 60 * 60 * 1000);
  assert.equal(resolveEventGraceMs('8'), 8 * 60 * 60 * 1000);
});

test('isConcertExpiredAt treats empty eventTime as end of day (23:59 WIB) instead of 19:30 WIB', () => {
  // 2026-12-18 02:30 WIB = 2026-12-17T19:30:00Z
  // With 19:30 WIB + 6h = 01:30 WIB (would falsely expire); with 23:59 WIB + 6h = 05:59 WIB (still active)
  const checkMs = Date.parse('2026-12-17T19:30:00Z');
  assert.equal(
    isConcertExpiredAt({ date: '2026-12-17', eventTime: '' }, checkMs),
    false
  );

  // 2026-12-18 06:30 WIB = 2026-12-17T23:30:00Z -> past 23:59 WIB + 6h
  const afterMs = Date.parse('2026-12-17T23:30:00Z');
  assert.equal(
    isConcertExpiredAt({ date: '2026-12-17', eventTime: '' }, afterMs),
    true
  );
});

test('isConcertExpiredAt respects explicit eventTime and custom graceMs', () => {
  // 2026-12-17 19:00 WIB = 2026-12-17T12:00:00Z; + 2h grace = 14:00:00Z
  const beforeGrace = Date.parse('2026-12-17T13:59:00Z');
  const afterGrace = Date.parse('2026-12-17T14:01:00Z');
  assert.equal(
    isConcertExpiredAt({ date: '2026-12-17', eventTime: '19:00 WIB' }, beforeGrace, 2 * 60 * 60 * 1000),
    false
  );
  assert.equal(
    isConcertExpiredAt({ date: '2026-12-17', eventTime: '19:00 WIB' }, afterGrace, 2 * 60 * 60 * 1000),
    true
  );
});

test('isConcertExpiredAt respects WITA offset with default 6-hour grace', () => {
  const order = { date: '17 Desember 2026', eventTime: '19:00 WITA' };
  // 19:00 WITA = 11:00 UTC; +6 jam = 17:00 UTC
  assert.equal(isConcertExpiredAt(order, Date.UTC(2026, 11, 17, 16, 59)), false);
  assert.equal(isConcertExpiredAt(order, Date.UTC(2026, 11, 17, 17, 1)), true);
});
