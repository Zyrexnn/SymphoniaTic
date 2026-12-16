import test from 'node:test';
import assert from 'node:assert/strict';
import { mapAdminOrderRecord } from './adminOrderMapper.ts';

test('mapAdminOrderRecord keeps payment, promo, and raw status fields', () => {
  const mapped = mapAdminOrderRecord({
    id: 'o1',
    orderCode: 'SYM-1',
    eventId: 'evt-1',
    eventStatus: 'SCHEDULED',
    status: '',
    midtransTransactionId: 'tx-1',
    midtransPaymentType: 'gopay',
    paymentStatus: 'pending',
    paymentExpiredAt: '2026-12-17T10:15:00Z',
    promoCode: 'SYMPHONIA10',
    discountAmount: '50000',
    paidAt: '2026-12-17T09:00:00Z',
    snapToken: 'snap-1',
    snapRedirectUrl: 'https://snap',
    userId: 'usr-1',
  });
  assert.equal(mapped.status, '');
  assert.equal(mapped.eventStatus, 'SCHEDULED');
  assert.equal(mapped.midtransTransactionId, 'tx-1');
  assert.equal(mapped.midtransPaymentType, 'gopay');
  assert.equal(mapped.paymentStatus, 'pending');
  assert.equal(mapped.paymentExpiredAt, '2026-12-17T10:15:00Z');
  assert.equal(mapped.promoCode, 'SYMPHONIA10');
  assert.equal(mapped.discountAmount, 50000);
  assert.equal(mapped.paidAt, '2026-12-17T09:00:00Z');
  assert.equal(mapped.snapToken, 'snap-1');
  assert.equal(mapped.snapRedirectUrl, 'https://snap');
  assert.equal(mapped.userId, 'usr-1');
});
