import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAccountNumber,
  validateRefundAccount,
  resolveRefundDestination,
} from './refundDestination.ts';

test('normalizeAccountNumber strips non-digits cleanly', () => {
  assert.equal(normalizeAccountNumber('0812-3456 7890'), '081234567890');
  assert.equal(normalizeAccountNumber('12ab5'), '125');
});

test('validateRefundAccount validates ewallet (9-15) and bank (5-20) digit bounds', () => {
  assert.ok(validateRefundAccount('12345678', 'ewallet'));
  assert.equal(validateRefundAccount('0812-3456 7890', 'ewallet'), null);
  assert.ok(validateRefundAccount('08123456789abc', 'ewallet'));
  assert.ok(validateRefundAccount('12ab', 'bank'));
  assert.ok(validateRefundAccount('12345abc', 'bank'));
  assert.ok(validateRefundAccount('1234****5678', 'bank'));
  assert.equal(validateRefundAccount('1234567890', 'bank'), null);
});

test('resolveRefundDestination resolves original ewallet, saved profile match, and VA suggestion', () => {
  const fromOrder = resolveRefundDestination({
    paymentMethod: 'GOPAY',
    paymentAccount: '081234567890',
    paymentAccountHolder: 'Budi',
  });
  assert.equal(fromOrder.original.available, true);
  assert.equal(fromOrder.original.accountSource, 'order');
  assert.equal(fromOrder.original.accountNumber, '081234567890');
  assert.equal(fromOrder.initialMode, 'original');

  const fromSavedMatch = resolveRefundDestination({
    paymentMethod: 'GOPAY',
    userName: 'Budi',
    saved: { bank: 'gopay', account: '081299998888', holder: 'Budi S' },
  });
  assert.equal(fromSavedMatch.original.available, true);
  assert.equal(fromSavedMatch.original.accountSource, 'saved');
  assert.equal(fromSavedMatch.original.accountNumber, '081299998888');
  assert.equal(fromSavedMatch.original.accountHolder, 'Budi S');

  const fromSavedBank = resolveRefundDestination({
    paymentMethod: 'GOPAY',
    userName: 'Budi',
    saved: { bank: 'Bank BCA', account: '1234567890', holder: 'Budi' },
  });
  assert.equal(fromSavedBank.original.available, true);
  assert.equal(fromSavedBank.original.accountSource, 'none');
  assert.equal(fromSavedBank.other.bankName, 'Bank BCA');
  assert.equal(fromSavedBank.other.accountNumber, '1234567890');

  const vaOrder = resolveRefundDestination({
    paymentMethod: 'BCA_VA',
    userName: 'Budi',
  });
  assert.equal(vaOrder.original.available, false);
  assert.equal(vaOrder.initialMode, 'other');
  assert.equal(vaOrder.other.bankName, 'Bank BCA');

  for (const method of ['MIDTRANS_SNAP', 'QRIS', 'FREE', undefined]) {
    const res = resolveRefundDestination({ paymentMethod: method });
    assert.equal(res.original.available, false);
    assert.equal(res.initialMode, 'other');
  }
});

test('resolveRefundDestination falls back to editable none when saved ewallet account is invalid', () => {
  const invalidSaved = resolveRefundDestination({
    paymentMethod: 'GOPAY',
    userName: 'Budi',
    saved: { bank: 'GoPay', account: '123', holder: 'Budi S' },
  });
  assert.equal(invalidSaved.original.available, true);
  assert.equal(invalidSaved.original.accountSource, 'none');
  assert.equal(invalidSaved.original.accountNumber, '123');
  assert.equal(invalidSaved.original.accountHolder, 'Budi S');
});
