import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSafeRedirect } from './redirectUtils.ts';

const ORIGIN = 'http://localhost:4321';

test('resolveSafeRedirect keeps internal paths', () => {
  assert.equal(resolveSafeRedirect('/events?q=beethoven', ORIGIN), '/events?q=beethoven');
  assert.equal(resolveSafeRedirect('/concert/evt-1#pilih-tiket', ORIGIN), '/concert/evt-1#pilih-tiket');
});

test('resolveSafeRedirect blocks protocol-relative, backslash, and absolute URLs', () => {
  assert.equal(resolveSafeRedirect('//evil.com', ORIGIN), '/dashboard');
  assert.equal(resolveSafeRedirect('/\\evil.com', ORIGIN), '/dashboard');
  assert.equal(resolveSafeRedirect('https://evil.com', ORIGIN), '/dashboard');
  assert.equal(resolveSafeRedirect('javascript:alert(1)', ORIGIN), '/dashboard');
  assert.equal(resolveSafeRedirect('/events\nLocation: evil', ORIGIN), '/dashboard');
  assert.equal(resolveSafeRedirect('', ORIGIN), '/dashboard');
});
