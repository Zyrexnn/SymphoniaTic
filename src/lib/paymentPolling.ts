export const PAYMENT_POLL_BASE_MS = 5000;
export const PAYMENT_POLL_MAX_MS = 30000;

export function nextPollDelayMs(consecutiveFailures: number): number {
  const safeFailures =
    Number.isFinite(consecutiveFailures) && consecutiveFailures > 0
      ? Math.floor(consecutiveFailures)
      : 0;
  return Math.min(PAYMENT_POLL_BASE_MS * Math.pow(2, safeFailures), PAYMENT_POLL_MAX_MS);
}

export function isPollableStatus(status?: string): boolean {
  return String(status || '').trim().toUpperCase() === 'PENDING_PAYMENT';
}
