import { test, expect } from '@playwright/test';

test('user can browse concerts, pick a seat, pay via Midtrans Snap flow, and open e-ticket page', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __snapTokens?: string[] }).__snapTokens = [];
    (window as unknown as { snap?: unknown }).snap = {
      pay: (token: string, callbacks?: { onSuccess?: (res: Record<string, unknown>) => void }) => {
        (window as unknown as { __snapTokens: string[] }).__snapTokens.push(token);
        window.setTimeout(() => {
          callbacks?.onSuccess?.({
            transaction_status: 'settlement',
            status_code: '200',
            payment_type: 'bank_transfer',
          });
        }, 150);
      },
    };
  });

  let createdOrder: Record<string, unknown> | null = null;
  await page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const json = await response.json();
    if (json?.success && json?.data) {
      createdOrder = json.data;
    }
    await route.fulfill({ response, json });
  });

  await page.route('**/api/v1/orders/*/sync-payment', async (route) => {
    if (!createdOrder) {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        message: 'Pembayaran terverifikasi dan E-Ticket resmi telah terbit.',
        data: {
          ...createdOrder,
          status: 'ISSUED',
          paymentStatus: 'settlement',
          paymentMethod: createdOrder.paymentMethod || 'BCA_VA',
        },
      }),
    });
  });

  await page.goto('/events');

  const firstTicketLink = page.getByRole('link', { name: 'Lihat Tiket' }).first();
  await expect(firstTicketLink).toBeVisible({ timeout: 15000 });
  await firstTicketLink.click();

  await expect(page).toHaveURL(/\/concert\//);

  const buyButton = page.getByRole('button', { name: /Pesan ·/i }).first();
  await expect(buyButton).toBeVisible({ timeout: 15000 });
  await buyButton.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('1. Pilih Zona & Nomor Kursi')).toBeVisible({ timeout: 10000 });

  const availableSeat = dialog.locator('svg [role="button"][aria-label*="Tersedia"]').first();
  await expect(availableSeat).toBeVisible({ timeout: 10000 });
  await availableSeat.click();

  const uniqueEmail = `e2e_${Date.now()}@example.com`;
  await dialog.getByLabel(/Nama Lengkap/i).fill('Penonton E2E');
  await dialog.getByLabel(/Alamat Email/i).fill(uniqueEmail);

  await expect(dialog.getByText('5. Metode Pembayaran')).toBeVisible();
  const proceedButton = dialog.locator('aside button[type="submit"]:has-text("Lanjut ke Pembayaran")');
  await expect(proceedButton).toBeEnabled({ timeout: 10000 });
  await proceedButton.click();

  await expect(page.getByText('Periksa Ringkasan Sebelum Bayar')).toBeVisible({ timeout: 10000 });
  const confirmOrderButton = page.getByRole('button', { name: /Ya, Buat Pesanan & Bayar/i });
  await expect(confirmOrderButton).toBeEnabled();
  await confirmOrderButton.click();

  await expect(page.getByText('Pembayaran Terkonfirmasi')).toBeVisible({ timeout: 15000 });
  const viewTicketButton = page.getByRole('button', { name: /Lihat E-Ticket Saya/i });
  await expect(viewTicketButton).toBeVisible();
  await viewTicketButton.click();

  await expect(page.getByText('Tiket Berhasil Diterbitkan')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('BCA Virtual Account')).toBeVisible();

  const invokedTokens = await page.evaluate(() => (window as unknown as { __snapTokens?: string[] }).__snapTokens || []);
  expect(invokedTokens.length).toBeGreaterThan(0);

  const orderCodeEl = page.locator('[data-ticket-card="true"] span.font-mono', { hasText: /^SYM-/ }).first();
  await expect(orderCodeEl).toBeVisible();
  const fullCode = (await orderCodeEl.textContent())?.trim() || '';
  const orderCodeMatch = fullCode.match(/SYM-[A-Z0-9]+/);
  expect(orderCodeMatch).not.toBeNull();
  const orderCode = orderCodeMatch![0];

  await expect(page.locator('#ticket-real-qrcode')).toBeVisible();

  const openTicketLink = page.getByRole('link', { name: 'Buka Halaman Tiket' });
  await expect(openTicketLink).toBeVisible();
  await openTicketLink.click();

  await expect(page).toHaveURL(new RegExp(`/ticket/${orderCode}`));
  await expect(page.getByText(orderCode).first()).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Penonton E2E').first()).toBeVisible();
});
