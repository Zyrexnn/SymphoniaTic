import {
  isEWalletPaymentMethod,
  defaultBankNameFromPaymentMethod,
  formatPaymentMethodLabel,
} from './paymentUtils.ts';

export type RefundMode = 'original' | 'other';

export interface RefundDestinationInput {
  paymentMethod?: string;
  paymentAccount?: string;
  paymentAccountHolder?: string;
  userName?: string;
  saved?: {
    bank?: string;
    account?: string;
    holder?: string;
  };
}

export interface RefundDestinationPlan {
  original: {
    available: boolean;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    accountSource: 'order' | 'saved' | 'none';
  };
  other: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  };
  initialMode: RefundMode;
}

export function normalizeAccountNumber(raw: string): string {
  return String(raw || '').replace(/\D/g, '');
}

export function validateRefundAccount(raw: string, kind: 'ewallet' | 'bank'): string | null {
  const stripped = String(raw || '').replace(/[ \t-]/g, '');
  if (/[^\d]/.test(stripped)) {
    return kind === 'ewallet'
      ? 'Nomor e-wallet hanya boleh berisi angka'
      : 'Nomor rekening hanya boleh berisi angka';
  }
  const clean = stripped;
  if (kind === 'ewallet') {
    if (clean.length < 9 || clean.length > 15) {
      return 'Nomor e-wallet harus 9 sampai 15 digit angka';
    }
    return null;
  }
  if (clean.length < 5 || clean.length > 20) {
    return 'Nomor rekening harus 5 sampai 20 digit angka';
  }
  return null;
}

export function resolveRefundDestination(input: RefundDestinationInput): RefundDestinationPlan {
  const isOriginalEWallet = isEWalletPaymentMethod(input.paymentMethod);
  const originalBankName = isOriginalEWallet ? formatPaymentMethodLabel(input.paymentMethod) : '';
  const orderAccount = String(input.paymentAccount || '').trim();
  const savedBank = String(input.saved?.bank || '').trim();
  const savedAccount = String(input.saved?.account || '').trim();
  const savedHolder = String(input.saved?.holder || '').trim();
  const defaultHolder =
    String(input.paymentAccountHolder || '').trim() || String(input.userName || '').trim();

  let accountSource: 'order' | 'saved' | 'none' = 'none';
  let originalAccount = '';
  let originalHolder = defaultHolder;

  if (isOriginalEWallet && orderAccount) {
    accountSource = 'order';
    originalAccount = orderAccount;
  } else if (
    isOriginalEWallet &&
    savedAccount &&
    savedBank.toLowerCase() === originalBankName.toLowerCase()
  ) {
    originalAccount = savedAccount;
    originalHolder = savedHolder || defaultHolder;
    accountSource = validateRefundAccount(savedAccount, 'ewallet') === null ? 'saved' : 'none';
  }

  const suggestedBank = defaultBankNameFromPaymentMethod(input.paymentMethod);
  const otherBankName = savedBank || (!isOriginalEWallet ? suggestedBank : '');

  return {
    original: {
      available: isOriginalEWallet,
      bankName: originalBankName,
      accountNumber: originalAccount,
      accountHolder: originalHolder,
      accountSource,
    },
    other: {
      bankName: otherBankName,
      accountNumber: savedAccount,
      accountHolder: savedHolder || defaultHolder,
    },
    initialMode: isOriginalEWallet ? 'original' : 'other',
  };
}
