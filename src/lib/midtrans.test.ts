import test from 'node:test';
import assert from 'node:assert/strict';
import {
  openMidtransSnapPopup,
  resolveSandboxSimulationFlag,
  canUseSandboxSimulation,
} from './midtrans.ts';

test('resolveSandboxSimulationFlag only enables simulation in non-production when explicitly allowed', () => {
  assert.equal(resolveSandboxSimulationFlag('false', 'true'), true);
  assert.equal(resolveSandboxSimulationFlag('', 'true'), true);
  assert.equal(resolveSandboxSimulationFlag('false', 'false'), false);
  assert.equal(resolveSandboxSimulationFlag('false', ''), false);
  assert.equal(resolveSandboxSimulationFlag('', ''), false);
  assert.equal(resolveSandboxSimulationFlag(undefined, undefined), false);
  assert.equal(resolveSandboxSimulationFlag('true', 'true'), false);
  assert.equal(resolveSandboxSimulationFlag('TRUE', 'TRUE'), false);
});

test('canUseSandboxSimulation returns a boolean safely outside Vite', () => {
  assert.equal(typeof canUseSandboxSimulation(), 'boolean');
});

test('openMidtransSnapPopup returns unavailable when window is undefined', () => {
  const originalWindow = globalThis.window;
  try {
    // @ts-expect-error testing SSR environment without window
    delete globalThis.window;
    assert.equal(openMidtransSnapPopup('snap-tok', 'https://app.sandbox.midtrans.com/snap/v2/vtweb/tok'), 'unavailable');
  } finally {
    if (originalWindow !== undefined) {
      globalThis.window = originalWindow;
    }
  }
});

test('openMidtransSnapPopup invokes window.snap.pay and returns popup when available', () => {
  const originalWindow = globalThis.window;
  let capturedToken = '';
  try {
    // @ts-expect-error mock minimal browser window for unit test
    globalThis.window = {
      snap: {
        pay: (token: string) => {
          capturedToken = token;
        },
      },
      open: () => null,
    };

    const mode = openMidtransSnapPopup('  snap-123  ', 'https://app.sandbox.midtrans.com/snap/v2/vtweb/123');
    assert.equal(mode, 'popup');
    assert.equal(capturedToken, 'snap-123');
  } finally {
    if (originalWindow === undefined) {
      // @ts-expect-error restore undefined window
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  }
});

test('openMidtransSnapPopup falls back to window.open and returns redirect when window.snap is missing', () => {
  const originalWindow = globalThis.window;
  let openedUrl = '';
  let openedTarget = '';
  try {
    globalThis.window = {
      open: (url?: string | URL, target?: string) => {
        openedUrl = String(url ?? '');
        openedTarget = String(target ?? '');
        return null;
      },
    } as unknown as Window & typeof globalThis;

    const mode = openMidtransSnapPopup('snap-123', 'https://app.sandbox.midtrans.com/snap/v2/vtweb/123');
    assert.equal(mode, 'redirect');
    assert.equal(openedUrl, 'https://app.sandbox.midtrans.com/snap/v2/vtweb/123');
    assert.equal(openedTarget, '_blank');
  } finally {
    if (originalWindow === undefined) {
      // @ts-expect-error restore undefined window
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  }
});

test('openMidtransSnapPopup returns unavailable when both snap and redirectUrl are missing', () => {
  const originalWindow = globalThis.window;
  try {
    // @ts-expect-error mock minimal browser window without snap
    globalThis.window = {
      open: () => null,
    };

    assert.equal(openMidtransSnapPopup('', ''), 'unavailable');
    assert.equal(openMidtransSnapPopup('snap-only', '   '), 'unavailable');
  } finally {
    if (originalWindow === undefined) {
      // @ts-expect-error restore undefined window
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  }
});
