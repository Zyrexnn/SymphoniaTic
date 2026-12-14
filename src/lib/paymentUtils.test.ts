import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAYMENT_METHODS,
  isEWalletPaymentMethod,
  formatPaymentMethodLabel,
  defaultBankNameFromPaymentMethod,
  maskPaymentAccount,
  generateDummyVANumber,
} from './paymentUtils.ts';

test('isEWalletPaymentMethod identifies GOPAY, OVO, and DANA case-insensitively', () => {
  assert.equal(isEWalletPaymentMethod('GOPAY'), true);
  assert.equal(isEWalletPaymentMethod('ovo'), true);
  assert.equal(isEWalletPaymentMethod(' DANA '), true);
  assert.equal(isEWalletPaymentMethod('BCA_VA'), false);
  assert.equal(isEWalletPaymentMethod('QRIS'), false);
  assert.equal(isEWalletPaymentMethod(''), false);
});

test('formatPaymentMethodLabel formats known methods and legacy SANDBOX_PAYMENT', () => {
  assert.equal(formatPaymentMethodLabel('BCA_VA'), 'BCA Virtual Account');
  assert.equal(formatPaymentMethodLabel('GOPAY'), 'GoPay');
  assert.equal(formatPaymentMethodLabel('QRIS'), 'QRIS');
  assert.equal(formatPaymentMethodLabel('SANDBOX_PAYMENT'), 'Simulasi Pembayaran');
  assert.equal(formatPaymentMethodLabel(''), 'Simulasi Pembayaran');
});

test('defaultBankNameFromPaymentMethod maps VA and E-Wallet codes to refund bank presets', () => {
  assert.equal(defaultBankNameFromPaymentMethod('BCA_VA'), 'Bank BCA');
  assert.equal(defaultBankNameFromPaymentMethod('MANDIRI_VA'), 'Bank Mandiri');
  assert.equal(defaultBankNameFromPaymentMethod('BNI_VA'), 'Bank BNI');
  assert.equal(defaultBankNameFromPaymentMethod('BRI_VA'), 'Bank BRI');
  assert.equal(defaultBankNameFromPaymentMethod('GOPAY'), 'GoPay');
  assert.equal(defaultBankNameFromPaymentMethod('QRIS'), '');
});

test('maskPaymentAccount hides middle digits and handles short strings safely', () => {
  assert.equal(maskPaymentAccount('081234567890'), '0812••••7890');
  assert.equal(maskPaymentAccount('0812 3456 7890'), '0812••••7890');
  assert.equal(maskPaymentAccount('123456'), '123456');
  assert.equal(maskPaymentAccount(''), '');
});

test('generateDummyVANumber uses bank-specific prefix with 15-digit numeric output', () => {
  const bcaVa = generateDummyVANumber('BCA_VA');
  assert.ok(bcaVa.startsWith('88010'));
  assert.match(bcaVa, /^\d{15}$/);

  const mandiriVa = generateDummyVANumber('MANDIRI_VA');
  assert.ok(mandiriVa.startsWith('89020'));
  assert.match(mandiriVa, /^\d{15}$/);

  assert.equal(PAYMENT_METHODS.length, 8);
});
