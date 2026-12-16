import { concertInstantMs } from './timeUtils.ts';

const CONCERT_END_GRACE_MS = 6 * 60 * 60 * 1000;

export function isConcertExpiredAt(
  order: { date?: string; eventTime?: string } | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!order?.date) return false;
  const instant = concertInstantMs(order.date, order.eventTime || '19:30 WIB');
  if (instant === null) {
    const parsed = Date.parse(order.date);
    return Number.isNaN(parsed) ? false : parsed + CONCERT_END_GRACE_MS < nowMs;
  }
  return instant + CONCERT_END_GRACE_MS < nowMs;
}
