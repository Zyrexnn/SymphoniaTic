import { concertInstantMs } from './timeUtils.ts';

const DEFAULT_CONCERT_END_GRACE_HOURS = 6;
const HOUR_MS = 60 * 60 * 1000;

export function resolveEventGraceMs(rawHours?: string | number | null): number {
  if (rawHours === undefined || rawHours === null) {
    return DEFAULT_CONCERT_END_GRACE_HOURS * HOUR_MS;
  }
  const parsed = typeof rawHours === 'number' ? rawHours : Number(String(rawHours).trim());
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_CONCERT_END_GRACE_HOURS * HOUR_MS;
  }
  return parsed * HOUR_MS;
}

function getConfiguredGraceMs(): number {
  const envHours = (import.meta as { env?: Record<string, string | undefined> }).env?.PUBLIC_EVENT_GRACE_HOURS;
  return resolveEventGraceMs(envHours);
}

export function isConcertExpiredAt(
  order: { date?: string; eventTime?: string } | null | undefined,
  nowMs: number = Date.now(),
  graceMs: number = getConfiguredGraceMs()
): boolean {
  if (!order?.date) return false;
  const effectiveTime = order.eventTime && order.eventTime.trim() !== '' ? order.eventTime : '23:59 WIB';
  const instant = concertInstantMs(order.date, effectiveTime);
  if (instant === null) {
    const parsed = Date.parse(order.date);
    return Number.isNaN(parsed) ? false : parsed + graceMs < nowMs;
  }
  return instant + graceMs < nowMs;
}
