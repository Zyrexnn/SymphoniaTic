import { useEffect, useRef, useState } from 'react';
import { syncOrderPaymentAPI } from './data';
import type { OrderRecord } from './data';
import { nextPollDelayMs } from '@/lib/paymentPolling';

interface UsePaymentStatusPollingOptions {
  orderCode: string | null;
  enabled: boolean;
  onOrderUpdate: (order: OrderRecord) => void;
}

export function usePaymentStatusPolling({
  orderCode,
  enabled,
  onOrderUpdate,
}: UsePaymentStatusPollingOptions): { lastCheckedAt: Date | null; isChecking: boolean } {
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const onOrderUpdateRef = useRef(onOrderUpdate);
  onOrderUpdateRef.current = onOrderUpdate;

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    setLastCheckedAt(null);
    if (!enabled || !orderCode) {
      setIsChecking(false);
      return;
    }

    let cancelled = false;
    let inFlight = false;
    let failures = 0;
    let timerId: number | null = null;

    const clearScheduledTimer = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const scheduleNext = () => {
      clearScheduledTimer();
      if (cancelled || !enabledRef.current) return;
      const delay = nextPollDelayMs(failures);
      timerId = window.setTimeout(() => {
        void runCheck();
      }, delay);
    };

    const runCheck = async () => {
      if (cancelled || !enabledRef.current || inFlight) return;
      if (typeof document !== 'undefined' && document.hidden) {
        scheduleNext();
        return;
      }

      inFlight = true;
      setIsChecking(true);
      try {
        const res = await syncOrderPaymentAPI(orderCode);
        if (cancelled) return;
        if (res.success && res.data) {
          failures = 0;
          setLastCheckedAt(new Date());
          onOrderUpdateRef.current(res.data);
        } else {
          failures += 1;
        }
      } catch {
        if (cancelled) return;
        failures += 1;
      } finally {
        inFlight = false;
        if (!cancelled) {
          setIsChecking(false);
          if (enabledRef.current) {
            scheduleNext();
          }
        }
      }
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden && !cancelled && enabledRef.current) {
        clearScheduledTimer();
        void runCheck();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    scheduleNext();

    return () => {
      cancelled = true;
      clearScheduledTimer();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [orderCode, enabled]);

  return { lastCheckedAt, isChecking };
}
