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
