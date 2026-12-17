export type PaymentMethodCode =
  | 'BCA_VA'
  | 'MANDIRI_VA'
  | 'BNI_VA'
  | 'BRI_VA'
  | 'GOPAY'
  | 'OVO'
  | 'DANA'
  | 'QRIS';

export interface PaymentMethodOption {
  code: PaymentMethodCode;
  group: 'VA' | 'EWALLET' | 'QRIS';
  label: string;
  shortLabel: string;
  description: string;
  refundHint: string;
}

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    code: 'BCA_VA',
    group: 'VA',
    label: 'BCA Virtual Account',
    shortLabel: 'BCA VA',
    description: 'Verifikasi otomatis melalui m-BCA, myBCA, atau ATM BCA.',
    refundHint: 'Pengembalian dana diproses ke rekening bank pilihan Anda.',
  },
  {
    code: 'MANDIRI_VA',
    group: 'VA',
    label: 'Mandiri Virtual Account',
    shortLabel: 'Mandiri VA',
    description: 'Verifikasi otomatis melalui Livin by Mandiri atau ATM Mandiri.',
    refundHint: 'Pengembalian dana diproses ke rekening bank pilihan Anda.',
  },
  {
    code: 'BNI_VA',
    group: 'VA',
    label: 'BNI Virtual Account',
    shortLabel: 'BNI VA',
    description: 'Verifikasi otomatis melalui wondr by BNI atau ATM BNI.',
    refundHint: 'Pengembalian dana diproses ke rekening bank pilihan Anda.',
  },
  {
    code: 'BRI_VA',
    group: 'VA',
    label: 'BRI Virtual Account',
    shortLabel: 'BRI VA',
    description: 'Verifikasi otomatis melalui BRImo atau ATM BRI.',
    refundHint: 'Pengembalian dana diproses ke rekening bank pilihan Anda.',
  },
  {
    code: 'GOPAY',
    group: 'EWALLET',
    label: 'GoPay',
    shortLabel: 'GoPay',
    description: 'Bayar cepat memakai nomor HP terdaftar di GoPay.',
    refundHint: 'Nomor GoPay tersimpan otomatis untuk pengajuan refund 1-klik.',
  },
  {
    code: 'OVO',
    group: 'EWALLET',
    label: 'OVO',
    shortLabel: 'OVO',
    description: 'Bayar cepat memakai nomor HP terdaftar di OVO.',
    refundHint: 'Nomor OVO tersimpan otomatis untuk pengajuan refund 1-klik.',
  },
  {
    code: 'DANA',
    group: 'EWALLET',
    label: 'DANA',
    shortLabel: 'DANA',
    description: 'Bayar cepat memakai nomor HP terdaftar di DANA.',
    refundHint: 'Nomor DANA tersimpan otomatis untuk pengajuan refund 1-klik.',
  },
  {
    code: 'QRIS',
    group: 'QRIS',
    label: 'QRIS',
    shortLabel: 'QRIS',
    description: 'Pindai QR dari aplikasi mobile banking atau e-wallet mana pun.',
    refundHint: 'Pengembalian dana diproses ke rekening bank atau e-wallet pilihan Anda.',
  },
];

export const isEWalletPaymentMethod = (method?: string): boolean => {
  const normalized = String(method || '').trim().toUpperCase();
  return normalized === 'GOPAY' || normalized === 'OVO' || normalized === 'DANA' || normalized === 'SHOPEEPAY';
};

export const isPendingPaymentStatus = (status?: string): boolean => {
  return String(status || '').trim().toUpperCase() === 'PENDING_PAYMENT';
};

export const REFUND_STATUS_FILTERS = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'COMPLETED',
  'WITHDRAWN',
] as const;

export const isExpiredOrCancelledStatus = (status?: string): boolean => {
  const normalized = String(status || '').trim().toUpperCase();
  return normalized === 'EXPIRED' || normalized === 'CANCELLED' || normalized === 'FAILED';
};

export const getAllowedAdminOrderStatusOptions = (currentStatus?: string): string[] => {
  const curr = String(currentStatus || '').trim().toUpperCase();
  switch (curr) {
    case 'PENDING_PAYMENT':
      return ['PENDING_PAYMENT', 'CANCELLED'];
    case 'EXPIRED':
      return ['EXPIRED'];
    case 'FAILED':
      return ['FAILED'];
    case 'REFUNDED':
      return ['REFUNDED'];
    case 'CHECKED_IN':
      return ['CHECKED_IN'];
    case 'CANCELLED':
    case 'PAID_AFTER_CANCEL':
      return [curr, 'REFUNDED'];
    case 'REFUND_REQUESTED':
      return ['REFUND_REQUESTED'];
    default:
      return [
        'ISSUED',
        'VERIFIED',
        'REMINDED',
        'CHECKED_IN',
        'REFUND_REQUESTED',
        'REFUNDED',
        'CANCELLED',
      ];
  }
};

export const formatPaymentMethodLabel = (method?: string): string => {
  const normalized = String(method || '').trim().toUpperCase();
  const matched = PAYMENT_METHODS.find((m) => m.code === normalized);
  if (matched) return matched.label;
  if (normalized === 'CREDIT_CARD') return 'Kartu Kredit / Debit';
  if (normalized === 'PERMATA_VA') return 'Permata Virtual Account';
  if (normalized === 'CIMB_VA') return 'CIMB Niaga Virtual Account';
  if (normalized === 'BANK_TRANSFER') return 'Virtual Account';
  if (normalized === 'SHOPEEPAY') return 'ShopeePay';
  if (normalized === 'CSTORE') return 'Alfamart / Indomaret';
  if (normalized === 'AKULAKU') return 'Akulaku PayLater';
  if (normalized === 'FREE') return 'Gratis (Promo)';
  if (normalized === 'MIDTRANS_SNAP') return 'Midtrans Snap';
  if (!normalized || normalized === 'SANDBOX_PAYMENT') return 'Simulasi Pembayaran';
  return normalized;
};

export const describePaymentMethod = (method?: string, status?: string): string => {
  const normalized = String(method || '').trim().toUpperCase();
  if (normalized === 'FREE') return 'Gratis (Promo)';
  if (normalized === 'MIDTRANS_SNAP') {
    return isPendingPaymentStatus(status) ? 'Dipilih di jendela Midtrans' : 'Midtrans';
  }
  return formatPaymentMethodLabel(method);
};

export const defaultBankNameFromPaymentMethod = (method?: string): string => {
  switch (String(method || '').trim().toUpperCase()) {
    case 'BCA_VA':
      return 'Bank BCA';
    case 'MANDIRI_VA':
      return 'Bank Mandiri';
    case 'BNI_VA':
      return 'Bank BNI';
    case 'BRI_VA':
      return 'Bank BRI';
    case 'PERMATA_VA':
      return 'Bank Permata';
    case 'CIMB_VA':
      return 'Bank CIMB Niaga';
    case 'GOPAY':
      return 'GoPay';
    case 'OVO':
      return 'OVO';
    case 'DANA':
      return 'DANA';
    case 'SHOPEEPAY':
      return 'ShopeePay';
    default:
      return '';
  }
};

export const maskPaymentAccount = (account?: string): string => {
  const clean = String(account || '').replace(/\s+/g, '');
  if (!clean) return '';
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
};
