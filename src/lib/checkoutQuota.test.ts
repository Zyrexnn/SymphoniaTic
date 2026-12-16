import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countActiveEventTickets,
  computeCheckoutQuota,
} from './checkoutQuota.ts';

test('countActiveEventTickets sums only active orders for the target event', () => {
  const orders = [
    { eventId: 'evt-1', quantity: 2, status: 'ISSUED' },
    { eventId: 'evt-1', quantity: 1, status: 'CHECKED_IN' },
    { eventId: 'evt-1', quantity: 1, status: 'PENDING_PAYMENT' },
    { eventId: 'evt-1', quantity: 2, status: 'REFUNDED' },
    { eventId: 'evt-1', quantity: 1, status: 'CANCELLED' },
    { eventId: 'evt-1', quantity: 2, status: 'EXPIRED' },
    { eventId: 'evt-1', quantity: 1, status: 'FAILED' },
    { eventId: 'evt-2', quantity: 4, status: 'ISSUED' },
  ];

  assert.equal(countActiveEventTickets(orders, 'evt-1'), 4);
  assert.equal(countActiveEventTickets(orders, 'evt-2'), 4);
  assert.equal(countActiveEventTickets(orders, 'evt-3'), 0);
});

test('computeCheckoutQuota clamps allowance by account limit, existing purchases, and category stock', () => {
  assert.deepEqual(
    computeCheckoutQuota({ isAuthenticated: true, alreadyPurchased: 2, categoryRemaining: 10 }),
    {
      userMaxLimit: 4,
      remainingAccountAllowance: 2,
      maxAllowedTickets: 2,
      isAccountLimitReached: false,
    }
  );

  assert.deepEqual(
    computeCheckoutQuota({ isAuthenticated: true, alreadyPurchased: 4, categoryRemaining: 10 }),
    {
      userMaxLimit: 4,
      remainingAccountAllowance: 0,
      maxAllowedTickets: 0,
      isAccountLimitReached: true,
    }
  );

  assert.deepEqual(
    computeCheckoutQuota({ isAuthenticated: true, alreadyPurchased: 1, categoryRemaining: 2 }),
    {
      userMaxLimit: 4,
      remainingAccountAllowance: 3,
      maxAllowedTickets: 2,
      isAccountLimitReached: false,
    }
  );

  assert.deepEqual(
    computeCheckoutQuota({ isAuthenticated: false, alreadyPurchased: 0, categoryRemaining: 10 }),
    {
      userMaxLimit: 2,
      remainingAccountAllowance: 2,
      maxAllowedTickets: 2,
      isAccountLimitReached: false,
    }
  );
});
