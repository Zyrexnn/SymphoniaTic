export interface MidtransSnapResult {
  order_id?: string;
  transaction_status?: string;
  status_code?: string;
  payment_type?: string;
  status_message?: string;
}

export interface MidtransSnapCallbacks {
  onSuccess?: (result: MidtransSnapResult) => void;
  onPending?: (result: MidtransSnapResult) => void;
  onError?: (result: MidtransSnapResult) => void;
  onClose?: () => void;
}

declare global {
  interface Window {
    snap?: {
      pay: (snapToken: string, callbacks?: MidtransSnapCallbacks) => void;
      hide?: () => void;
    };
  }
}

export function isMidtransSandboxMode(): boolean {
  try {
    return String(import.meta.env.PUBLIC_MIDTRANS_IS_PRODUCTION || '').toLowerCase() !== 'true';
  } catch {
    return true;
  }
}

export function resolveSandboxSimulationFlag(
  isProductionEnv?: string,
  allowSimulationEnv?: string
): boolean {
  const isProd = String(isProductionEnv || '').trim().toLowerCase() === 'true';
  if (isProd) return false;
  return String(allowSimulationEnv || '').trim().toLowerCase() === 'true';
}

export function canUseSandboxSimulation(): boolean {
  try {
    return resolveSandboxSimulationFlag(
      import.meta.env.PUBLIC_MIDTRANS_IS_PRODUCTION,
      import.meta.env.PUBLIC_ALLOW_SANDBOX_SIMULATION
    );
  } catch {
    return false;
  }
}

export function hideMidtransSnapPopup(): void {
  if (typeof window !== 'undefined' && typeof window.snap?.hide === 'function') {
    try {
      window.snap.hide();
    } catch {
      // Abaikan jika popup Snap belum terbuka
    }
  }
}

export function openMidtransSnapPopup(
  snapToken: string,
  redirectUrl?: string,
  callbacks?: MidtransSnapCallbacks
): 'popup' | 'redirect' | 'unavailable' {
  if (typeof window === 'undefined') {
    return 'unavailable';
  }

  const cleanToken = (snapToken || '').trim();
  if (cleanToken && typeof window.snap?.pay === 'function') {
    window.snap.pay(cleanToken, callbacks);
    return 'popup';
  }

  const cleanRedirect = (redirectUrl || '').trim();
  if (cleanRedirect) {
    window.open(cleanRedirect, '_blank', 'noopener,noreferrer');
    return 'redirect';
  }

  return 'unavailable';
}
