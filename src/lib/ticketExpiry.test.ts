import test from 'node:test';
import assert from 'node:assert/strict';
import { isConcertExpiredAt } from './ticketExpiry.ts';

test('isConcertExpiredAt uses 6-hour window and WIB timezone', () => {
  const order = { date: '17 Desember 2026', eventTime: '19:00 WIB' };
  // 19:00 WIB = 12:00 UTC; +6 jam = 18:00 UTC
  assert.equal(isConcertExpiredAt(order, Date.UTC(2026, 11, 17, 17, 59)), false);
  assert.equal(isConcertExpiredAt(order, Date.UTC(2026, 11, 17, 18, 1)), true);
});

test('isConcertExpiredAt respects WITA offset', () => {
  const order = { date: '17 Desember 2026', eventTime: '19:00 WITA' };
  // 19:00 WITA = 11:00 UTC; +6 jam = 17:00 UTC
  assert.equal(isConcertExpiredAt(order, Date.UTC(2026, 11, 17, 16, 59)), false);
  assert.equal(isConcertExpiredAt(order, Date.UTC(2026, 11, 17, 17, 1)), true);
});
