import React, { useEffect, useState, useCallback, useMemo, useId, useRef } from 'react';
import {
  LayoutDashboard, Ticket as TicketIcon, RefreshCw, LogOut, ArrowLeft,
  ShoppingBag, CalendarClock, CheckCircle2, AlertCircle, Loader2, Download, Copy, Check, QrCode,
  ExternalLink, Eye, EyeOff, ShieldCheck, Lock, UserCheck, ChevronRight, Tag, Search, XCircle, Mail
} from 'lucide-react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import {
  getUserDashboardSummaryAPI, getUserOrdersAPI, getUserRefundsAPI,
  updateUserProfileAPI, changeUserPasswordAPI, submitUserRefundAPI, fetchActivePromosAPI, syncOrderPaymentAPI, simulateSandboxPaymentAPI,
  cancelOrderAPI, resendETicketAPI, withdrawRefundAPI, formatIDR,
  describePaymentMethod, maskPaymentAccount,
} from '@/components/landing/data';
import type { UserDashboardSummary, OrderRecord, RefundRecord, PromotionItem } from '@/components/landing/data';
import { openMidtransSnapPopup, hideMidtransSnapPopup, canUseSandboxSimulation } from '@/lib/midtrans';
import { isPendingPaymentStatus, isExpiredOrCancelledStatus } from '@/lib/paymentUtils';
import { resolveOrderTickets, downloadOrderPNG, downloadOrderPDF } from '@/lib/ticketCanvas';
import {
  resolveRefundDestination,
  validateRefundAccount,
  normalizeAccountNumber,
} from '@/lib/refundDestination';
import type { RefundMode } from '@/lib/refundDestination';
import { FullscreenWorkspace } from '@/components/ui/fullscreen-sheet';
import { TextInputField, fieldInputLight, FormField } from '@/components/ui/form-controls';
import { TicketPassSwitcher } from '@/components/ui/TicketPassSwitcher';
import { InfoAlert } from '@/components/ui/InfoAlert';

type Tab = 'summary' | 'orders' | 'refunds' | 'profile';

const ORDER_STATUSES = ['PENDING_PAYMENT', 'ISSUED', 'VERIFIED', 'CHECKED_IN', 'REMINDED', 'REFUND_REQUESTED', 'REFUNDED', 'EXPIRED', 'CANCELLED', 'FAILED'];

const STATUS_CONFIG: Record<string, { label: string; style: string }> = {
  PENDING_PAYMENT: { label: 'Menunggu Pembayaran', style: 'border-[#8A5A00]/45 text-[#8A5A00] bg-[#8A5A00]/10' },
  ISSUED: { label: 'Aktif / Tiket Terbit', style: 'border-[#156E3F]/35 text-[#156E3F] bg-[#156E3F]/10' },
  VERIFIED: { label: 'Terverifikasi Gate', style: 'border-[#141413] text-[#141413] bg-[#D4FF2A]' },
  CHECKED_IN: { label: 'Sudah Check-In', style: 'border-[#156E3F]/35 text-[#156E3F] bg-[#156E3F]/10' },
  REMINDED: { label: 'Pengingat Dikirim', style: 'border-[#8A5A00]/35 text-[#8A5A00] bg-[#8A5A00]/10' },
  REFUND_REQUESTED: { label: 'Menunggu Refund', style: 'border-[#8A5A00]/35 text-[#8A5A00] bg-[#8A5A00]/10' },
  REFUNDED: { label: 'Direfund', style: 'border-[#C81E1E]/35 text-[#C81E1E] bg-[#C81E1E]/10' },
  EXPIRED: { label: 'Kedaluwarsa', style: 'border-[#DFDDD6] text-[#52514D] bg-[#EAE8E1]' },
  CANCELLED: { label: 'Dibatalkan', style: 'border-[#DFDDD6] text-[#52514D] bg-[#EAE8E1]' },
  FAILED: { label: 'Gagal', style: 'border-[#C81E1E]/35 text-[#C81E1E] bg-[#C81E1E]/10' },
};

const REFUND_STATUS_CONFIG: Record<string, { label: string; style: string; step: number }> = {
  PENDING: { label: 'Menunggu Peninjauan', style: 'border-[#8A5A00]/35 text-[#8A5A00] bg-[#8A5A00]/10', step: 1 },
  APPROVED: { label: 'Disetujui Admin', style: 'border-[#141413] text-[#141413] bg-[#D4FF2A]', step: 2 },
  COMPLETED: { label: 'Dana Dicairkan', style: 'border-[#156E3F]/35 text-[#156E3F] bg-[#156E3F]/10', step: 3 },
  REJECTED: { label: 'Ditolak', style: 'border-[#C81E1E]/35 text-[#C81E1E] bg-[#C81E1E]/10', step: 0 },
  WITHDRAWN: { label: 'Dibatalkan Pemohon', style: 'border-[#DFDDD6] text-[#52514D] bg-[#EAE8E1]', step: 0 },
};

function StatusBadge({ status }: { status: string }) {
  const conf = STATUS_CONFIG[status] || { label: status, style: 'border-[#DFDDD6] text-[#52514D] bg-[#EAE8E1]' };
  return (
    <span className={`inline-flex items-center px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider border rounded-none font-bold ${conf.style}`}>
      {conf.label}
    </span>
  );
}

function KPICard({
  icon: Icon,
  label,
  value,
  subtext,
  badge,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  subtext?: string;
  badge?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div>
        <div className="flex items-center justify-between text-[#52514D] mb-4 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Icon className="w-4 h-4 text-[#141413] shrink-0" strokeWidth={2} aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-wider truncate text-[#141413]">{label}</span>
          </div>
          {badge && (
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 border border-[#141413] text-[#141413] bg-[#D4FF2A] rounded-none shrink-0 font-bold">
              {badge}
            </span>
          )}
        </div>
        <div className="font-display text-4xl font-extrabold tracking-[-0.04em] text-[#141413] leading-none mb-2 tabular-nums">
          {value}
        </div>
      </div>
      {subtext && <p className="text-xs text-[#52514D] font-normal mt-2 mb-0">{subtext}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left border border-[#DFDDD6] bg-white rounded-none p-5 flex flex-col justify-between transition-colors hover:border-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="border border-[#DFDDD6] bg-white rounded-none p-5 flex flex-col justify-between">
      {content}
    </div>
  );
}

function TicketModal({ order, onClose }: { order: OrderRecord; onClose: () => void }) {
  const tickets = useMemo(() => resolveOrderTickets(order), [order]);
  const [activeTab, setActiveTab] = useState<number>(() => (tickets.length > 1 ? 0 : -1));
  const [downloading, setDownloading] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const activeTicket = activeTab >= 0 ? tickets[activeTab] || null : null;
  const activeQRValue = activeTicket?.qrCode || order.qrCode || order.orderCode;
  const activeSeatLabel = activeTicket?.seatCode || order.seatNumbers || 'Sesuai Kategori';
  const activeAttendee = activeTicket?.attendeeName || order.userName;
  const activeDisplayCode = activeTicket?.seatCode
    ? `${order.orderCode}-${activeTicket.seatCode}`
    : order.orderCode;

  const copyCode = () => {
    navigator.clipboard.writeText(order.orderCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const dlPNG = async () => {
    setDownloading('PNG');
    try {
      downloadOrderPNG(order, activeTicket, activeTab >= 0 ? activeTab : undefined);
    } catch (e) {
      console.error('PNG download error:', e);
    } finally {
      setDownloading(null);
    }
  };

  const dlPDF = async () => {
    setDownloading('PDF');
    try {
      await downloadOrderPDF(order);
    } catch (e) {
      console.error('PDF download error:', e);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <FullscreenWorkspace
      isOpen={true}
      onClose={onClose}
      theme="light"
      eyebrow="SymphoniaTic. Official Pass"
      title={order.eventTitle}
      subtitle={`${order.artist} · ${order.orderCode}`}
      maxWidthClass="max-w-3xl"
      backLabel="Tutup Pass"
    >
      <div className="space-y-6">
        <TicketPassSwitcher tickets={tickets} activeTab={activeTab} onChangeTab={setActiveTab} />

        <div className="rounded-none border border-[#141413] bg-white overflow-hidden">
          <div className="h-2 w-full bg-[#D4FF2A] border-b border-[#141413]" />
          <div className="bg-[#F4F3EF] p-6 sm:p-8 flex flex-col items-center justify-center text-center">
            <div className="p-3 bg-white border border-[#141413] rounded-none">
              <QRCodeCanvas
                value={activeQRValue}
                size={200}
                level="H"
                includeMargin={false}
                bgColor="#FFFFFF"
                fgColor="#141413"
              />
            </div>
            <div className="mt-4 flex items-center gap-3 bg-white text-[#141413] px-4 py-2 rounded-none border border-[#141413]">
              <span className="font-mono text-base font-bold tracking-wider break-all">{activeDisplayCode}</span>
              <button
                type="button"
                onClick={copyCode}
                aria-label="Salin kode pesanan"
                className="h-9 w-9 shrink-0 inline-flex items-center justify-center text-[#52514D] hover:text-[#141413] rounded-none"
              >
                {copied ? <Check className="w-4 h-4 text-[#156E3F]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
            <span className="text-xs font-medium text-[#52514D] mt-3">
              Tingkatkan kecerahan layar perangkat Anda saat pemindaian QR di pintu masuk gate.
            </span>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-[#DFDDD6]">
            <div>
              <span className="text-xs text-[#6E6D68] block mb-1">Tanggal &amp; Waktu</span>
              <span className="text-[#141413] font-bold block">{order.date}</span>
            </div>
            <div>
              <span className="text-xs text-[#6E6D68] block mb-1">Open Gate</span>
              <span className="text-[#141413] font-bold block">{order.openGate || 'Sesuai Jadwal Venue'}</span>
            </div>
            <div>
              <span className="text-xs text-[#6E6D68] block mb-1">Venue</span>
              <span className="text-[#141413] font-bold block">{order.venue}</span>
            </div>
            <div>
              <span className="text-xs text-[#6E6D68] block mb-1">Pemegang Tiket</span>
              <span className="text-[#141413] font-bold block">{activeAttendee}</span>
            </div>
            <div>
              <span className="text-xs text-[#6E6D68] block mb-1">Kategori Kursi</span>
              <span className="text-[#141413] font-bold block">
                {activeTicket && tickets.length > 1 ? order.categoryName : `${order.categoryName} (${order.quantity}x Tiket)`}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#6E6D68] block mb-1">Nomor Kursi</span>
              <span className="bg-[#D4FF2A] text-[#141413] px-2 py-0.5 font-mono font-bold inline-block">
                {activeSeatLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={dlPNG}
            disabled={!!downloading}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold uppercase tracking-wider text-[#141413] border border-[#141413] bg-white hover:bg-[#EAE8E1] rounded-none transition-colors disabled:opacity-40"
          >
            <Download className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            <span>
              {downloading === 'PNG'
                ? 'Memproses...'
                : activeTicket?.seatCode
                ? `Unduh PNG (${activeTicket.seatCode})`
                : 'Unduh Gambar (PNG)'}
            </span>
          </button>
          <button
            type="button"
            onClick={dlPDF}
            disabled={!!downloading}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold uppercase tracking-wider text-[#141413] bg-[#D4FF2A] border border-[#141413] hover:bg-[#C2EE1A] rounded-none transition-colors disabled:opacity-40"
          >
            <Download className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            <span>
              {downloading === 'PDF'
                ? 'Memproses...'
                : tickets.length > 1
                ? `Unduh ${tickets.length} Tiket (PDF)`
                : 'Unduh Dokumen (PDF)'}
            </span>
          </button>
        </div>
      </div>
    </FullscreenWorkspace>
  );
}

const DIRECT_REFUND_BANK_PRESETS = [
  'Bank BCA',
  'Bank Mandiri',
  'Bank BNI',
  'Bank BRI',
  'GoPay',
  'OVO',
  'DANA',
  'ShopeePay',
];

function DirectRefundModal({
  order,
  onClose,
  onSubmitted,
}: {
  order: OrderRecord;
  onClose: () => void;
  onSubmitted: (message: string) => void;
}) {
  const { user, updateUser } = useAuth();
  const accountInputRef = useRef<HTMLInputElement | null>(null);
  const accountFieldId = useId();
  const holderFieldId = useId();
  const saveDefaultFieldId = useId();

  const plan = useMemo(
    () =>
      resolveRefundDestination({
        paymentMethod: order.paymentMethod,
        paymentAccount: order.paymentAccount,
        paymentAccountHolder: order.paymentAccountHolder,
        userName: order.userName,
        saved: user
          ? {
              bank: user.defaultRefundBank,
              account: user.defaultRefundAccount,
              holder: user.defaultRefundHolder,
            }
          : undefined,
      }),
    [order, user]
  );

  const [mode, setMode] = useState<RefundMode>(plan.initialMode);
  const [originalAccount, setOriginalAccount] = useState<string>(plan.original.accountNumber);
  const [originalHolder, setOriginalHolder] = useState<string>(plan.original.accountHolder);
  const [otherBankName, setOtherBankName] = useState<string>(plan.other.bankName);
  const [otherAccount, setOtherAccount] = useState<string>(plan.other.accountNumber);
  const [otherHolder, setOtherHolder] = useState<string>(plan.other.accountHolder);
  const [saveAsDefault, setSaveAsDefault] = useState<boolean>(true);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (nextMode: RefundMode) => {
    setMode(nextMode);
    setError(null);
    if (
      nextMode === 'other' ||
      (nextMode === 'original' && plan.original.accountSource === 'none')
    ) {
      window.requestAnimationFrame(() => {
        accountInputRef.current?.focus();
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const isUsingOriginal = plan.original.available && mode === 'original';
    if (isUsingOriginal) {
      if (plan.original.accountSource !== 'order') {
        const accountErr = validateRefundAccount(originalAccount, 'ewallet');
        if (accountErr) {
          setError(accountErr);
          accountInputRef.current?.focus();
          return;
        }
        if (!originalHolder.trim()) {
          setError('Nama pemilik akun e-wallet wajib diisi.');
          return;
        }
      }
    } else {
      if (!otherBankName.trim()) {
        setError('Nama bank atau e-wallet tujuan wajib diisi.');
        return;
      }
      const accountErr = validateRefundAccount(otherAccount, 'bank');
      if (accountErr) {
        setError(accountErr);
        accountInputRef.current?.focus();
        return;
      }
      if (!otherHolder.trim()) {
        setError('Nama pemilik rekening wajib diisi.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = isUsingOriginal
        ? {
            accountNumber:
              plan.original.accountSource === 'order' ? '' : normalizeAccountNumber(originalAccount),
            accountHolder: originalHolder.trim(),
            useOriginalPaymentMethod: true,
            saveAsDefault,
            reason: reason.trim(),
          }
        : {
            bankName: otherBankName.trim(),
            accountNumber: normalizeAccountNumber(otherAccount),
            accountHolder: otherHolder.trim(),
            reason: reason.trim(),
            useOriginalPaymentMethod: false,
            saveAsDefault,
          };
      const res = await submitUserRefundAPI(order.orderCode, payload);
      if (res.success) {
        const resolvedBank = isUsingOriginal ? plan.original.bankName : otherBankName.trim();
        const resolvedAccount = isUsingOriginal
          ? plan.original.accountSource === 'order'
            ? (order.paymentAccount || '').trim()
            : normalizeAccountNumber(originalAccount)
          : normalizeAccountNumber(otherAccount);
        const resolvedHolder = isUsingOriginal ? originalHolder.trim() : otherHolder.trim();

        if (user && saveAsDefault) {
          updateUser({
            ...user,
            defaultRefundBank: resolvedBank,
            defaultRefundAccount: resolvedAccount,
            defaultRefundHolder: resolvedHolder,
          });
        }
        const maskedAcc = maskPaymentAccount(resolvedAccount);
        onSubmitted(
          `${res.message || 'Pengajuan refund berhasil dikirim tanpa perlu verifikasi OTP tambahan.'} Tujuan: ${resolvedBank}${maskedAcc ? ` (${maskedAcc})` : ''}.`
        );
      } else {
        setError(res.message || 'Gagal mengajukan pengembalian dana.');
      }
    } catch {
      setError('Gagal terhubung ke server backend.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FullscreenWorkspace
      isOpen={true}
      onClose={onClose}
      theme="light"
      eyebrow="Refund Anggota"
      title={`Pengembalian Dana ${order.orderCode}`}
      subtitle={`${order.eventTitle} · ${formatIDR(order.totalPrice)}`}
      maxWidthClass="max-w-xl"
      backLabel="Batal"
    >
      <form onSubmit={handleSubmit} className="bg-white border border-[#141413] rounded-none p-5 sm:p-8 space-y-5">
        <div className="p-3.5 bg-[#F4F3EF] border border-[#DFDDD6] rounded-none flex items-start gap-2.5 text-xs text-[#52514D]">
          <ShieldCheck className="w-4 h-4 text-[#156E3F] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Karena Anda masuk sebagai anggota terverifikasi, permohonan refund diproses langsung tanpa kode OTP email tambahan.
          </span>
        </div>

        {error && (
          <div role="alert" className="p-3.5 bg-[#C81E1E]/10 border border-[#C81E1E] text-[#C81E1E] text-xs rounded-none flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {plan.original.available && mode === 'original' ? (
          plan.original.accountSource !== 'none' ? (
            <div
              data-testid="refund-destination-summary"
              className="p-4 sm:p-5 bg-[#F4F3EF] border border-[#141413] rounded-none space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#156E3F]">
                  Tujuan Refund Otomatis (Metode Bayar Awal)
                </span>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 bg-[#D4FF2A] text-[#141413] border border-[#141413]">
                  1-Klik
                </span>
              </div>
              <div className="space-y-1 text-sm">
                <p className="font-bold text-[#141413] m-0">{plan.original.bankName}</p>
                <p className="font-mono text-[#141413] font-semibold m-0 tabular-nums">
                  {originalAccount}
                </p>
                <p className="text-xs text-[#52514D] m-0">a.n. {originalHolder}</p>
              </div>
              <div className="pt-2 border-t border-[#DFDDD6] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#52514D]">
                  Tidak perlu mengetik ulang nomor rekening.
                </span>
                <button
                  type="button"
                  data-testid="refund-mode-other"
                  onClick={() => switchMode('other')}
                  className="min-h-[44px] text-xs font-bold text-[#141413] underline hover:opacity-80 bg-transparent border-none p-0"
                >
                  Gunakan rekening lain
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-5 bg-[#F4F3EF] border border-[#141413] rounded-none space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#141413]">
                    Metode Bayar Awal:
                  </span>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 bg-[#D4FF2A] text-[#141413] border border-[#141413]">
                    {plan.original.bankName}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="refund-mode-other"
                  onClick={() => switchMode('other')}
                  className="min-h-[44px] text-xs font-bold text-[#141413] underline hover:opacity-80 bg-transparent border-none p-0"
                >
                  Gunakan rekening lain
                </button>
              </div>

              <FormField
                theme="light"
                htmlFor={accountFieldId}
                required
                label={`Nomor ${plan.original.bankName} yang dipakai membayar`}
              >
                <input
                  ref={accountInputRef}
                  id={accountFieldId}
                  data-testid="refund-account-input"
                  type="tel"
                  inputMode="numeric"
                  required
                  placeholder="Contoh: 081234567890"
                  value={originalAccount}
                  onChange={(e) => setOriginalAccount(e.target.value)}
                  className={`${fieldInputLight} font-mono`}
                />
              </FormField>

              <FormField
                theme="light"
                htmlFor={holderFieldId}
                required
                label="Nama Pemilik Akun"
              >
                <input
                  id={holderFieldId}
                  data-testid="refund-holder-input"
                  type="text"
                  required
                  placeholder="Nama sesuai akun e-wallet"
                  value={originalHolder}
                  onChange={(e) => setOriginalHolder(e.target.value)}
                  className={fieldInputLight}
                />
              </FormField>
            </div>
          )
        ) : (
          <div className="space-y-4">
            {plan.original.available && (
              <div className="p-3 bg-[#F4F3EF] border border-[#DFDDD6] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#52514D]">
                  Pembayaran awal menggunakan {plan.original.bankName}.
                </span>
                <button
                  type="button"
                  data-testid="refund-mode-original"
                  onClick={() => switchMode('original')}
                  className="min-h-[44px] font-bold text-[#141413] underline hover:opacity-80 bg-transparent border-none p-0"
                >
                  Pakai metode bayar awal ({plan.original.bankName})
                </button>
              </div>
            )}

            {!plan.original.available && plan.other.accountNumber && (
              <div className="p-3 bg-[#156E3F]/10 border border-[#156E3F] text-xs text-[#141413] leading-relaxed">
                Tujuan pengembalian dana terisi otomatis dari rekening tersimpan di akun Anda. Anda dapat langsung mengirim atau mengubahnya bila perlu.
              </div>
            )}

            <div className="space-y-2.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-[#141413]">
                Pilih Cepat Bank / E-Wallet
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DIRECT_REFUND_BANK_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setOtherBankName(preset)}
                    className={`min-h-[44px] py-2 px-2.5 text-xs font-bold border rounded-none transition-colors ${
                      otherBankName === preset
                        ? 'border-[#141413] bg-[#D4FF2A] text-[#141413]'
                        : 'border-[#DFDDD6] bg-[#F4F3EF] text-[#141413] hover:border-[#141413]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <TextInputField
              theme="light"
              label="Nama Bank / E-Wallet Tujuan"
              required
              placeholder="Contoh: Bank BCA, Bank Mandiri, GoPay"
              value={otherBankName}
              onValueChange={setOtherBankName}
            />

            <FormField
              theme="light"
              htmlFor={accountFieldId}
              required
              label="Nomor Rekening / Nomor HP E-Wallet"
            >
              <input
                ref={accountInputRef}
                id={accountFieldId}
                data-testid="refund-account-input"
                type="text"
                inputMode="numeric"
                required
                placeholder="Masukkan nomor rekening penerima"
                value={otherAccount}
                onChange={(e) => setOtherAccount(e.target.value)}
                className={`${fieldInputLight} font-mono`}
              />
            </FormField>

            <FormField
              theme="light"
              htmlFor={holderFieldId}
              required
              label="Nama Pemilik Rekening"
            >
              <input
                id={holderFieldId}
                data-testid="refund-holder-input"
                type="text"
                required
                placeholder="Nama sesuai rekening atau akun e-wallet"
                value={otherHolder}
                onChange={(e) => setOtherHolder(e.target.value)}
                className={fieldInputLight}
              />
            </FormField>
          </div>
        )}

        <label
          htmlFor={saveDefaultFieldId}
          className="flex items-start gap-2.5 text-xs text-[#141413] cursor-pointer select-none min-h-[44px] py-1"
        >
          <input
            id={saveDefaultFieldId}
            data-testid="refund-save-default"
            type="checkbox"
            checked={saveAsDefault}
            onChange={(e) => setSaveAsDefault(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#141413] rounded-none shrink-0"
          />
          <span>Simpan sebagai tujuan refund default di akun saya</span>
        </label>

        <TextInputField
          theme="light"
          label="Alasan Pengajuan Refund (Opsional)"
          placeholder="Contoh: Perubahan jadwal pribadi"
          value={reason}
          onValueChange={setReason}
        />

        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-[#141413] bg-[#F4F3EF] border border-[#141413] hover:bg-[#EAE8E1] rounded-none transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[46px] flex-1 py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-[#141413] bg-[#D4FF2A] border border-[#141413] hover:bg-[#C2EE1A] disabled:opacity-45 rounded-none inline-flex items-center justify-center gap-2 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Mengirim...</span>
              </>
            ) : (
              <span>Kirim Pengajuan Refund</span>
            )}
          </button>
        </div>
      </form>
    </FullscreenWorkspace>
  );
}

type OrderActionNotice = { type: 'success' | 'error' | 'info'; text: string };

function TicketCard({
  order,
  onOpenModal,
  onRequestRefund,
  onPaymentUpdated,
}: {
  order: OrderRecord;
  onOpenModal: (order: OrderRecord) => void;
  onRequestRefund?: (order: OrderRecord) => void;
  onPaymentUpdated?: (notice?: OrderActionNotice) => void;
}) {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const syncInFlightRef = useRef(false);
  const [cancelling, setCancelling] = useState(false);
  const [resending, setResending] = useState(false);
  const [withdrawingRefund, setWithdrawingRefund] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmWithdrawRefund, setConfirmWithdrawRefund] = useState(false);
  const [copied, setCopied] = useState(false);

  const normStatus = String(order.status || '').toUpperCase();
  const isPendingPayment = isPendingPaymentStatus(normStatus);
  const isInactivePayment = isExpiredOrCancelledStatus(normStatus);
  const isRefunded = normStatus === 'REFUNDED';
  const isRefundRequested = normStatus === 'REFUND_REQUESTED';
  const isEventCancelled = order.eventStatus === 'CANCELLED';
  const canShowPassAndQR =
    !isPendingPayment && !isInactivePayment && !isRefunded && !isRefundRequested && !isEventCancelled;

  const handleSyncPayment = async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncing(true);
    try {
      const res = await syncOrderPaymentAPI(order.orderCode);
      if (onPaymentUpdated) {
        const updatedStatus = String(res?.data?.status || '').toUpperCase();
        onPaymentUpdated({
          type: res?.success ? (updatedStatus === 'ISSUED' ? 'success' : 'info') : 'error',
          text: res?.message || (res?.success ? 'Status pembayaran berhasil diperbarui.' : 'Gagal memeriksa status pembayaran.'),
        });
      }
    } catch {
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: 'error',
          text: 'Gagal terhubung ke server untuk memeriksa status pembayaran.',
        });
      }
    } finally {
      syncInFlightRef.current = false;
      setSyncing(false);
    }
  };

  const handleCancelOrder = async () => {
    if (cancelling) return;
    setCancelling(true);
    hideMidtransSnapPopup();
    try {
      const res = await cancelOrderAPI(order.orderCode, order.userEmail);
      setConfirmCancel(false);
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: res?.success ? 'success' : 'error',
          text: res?.message || (res?.success ? 'Pesanan berhasil dibatalkan.' : 'Gagal membatalkan pesanan.'),
        });
      }
    } catch {
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: 'error',
          text: 'Gagal terhubung ke server untuk membatalkan pesanan.',
        });
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleResendETicket = async () => {
    if (resending) return;
    setResending(true);
    try {
      const res = await resendETicketAPI(order.orderCode);
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: res?.success ? 'success' : 'error',
          text: res?.message || (res?.success ? 'E-Ticket berhasil dikirim ulang ke email Anda.' : 'Gagal mengirim ulang E-Ticket ke email.'),
        });
      }
    } catch {
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: 'error',
          text: 'Gagal mengirim ulang E-Ticket ke email.',
        });
      }
    } finally {
      setResending(false);
    }
  };

  const handleWithdrawRefund = async () => {
    if (withdrawingRefund) return;
    setWithdrawingRefund(true);
    try {
      const res = await withdrawRefundAPI(order.orderCode);
      setConfirmWithdrawRefund(false);
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: res?.success ? 'success' : 'error',
          text: res?.message || (res?.success ? 'Pengajuan refund dibatalkan. Tiket Anda kembali aktif.' : 'Gagal membatalkan pengajuan refund.'),
        });
      }
    } catch {
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: 'error',
          text: 'Gagal terhubung ke server untuk membatalkan pengajuan refund.',
        });
      }
    } finally {
      setWithdrawingRefund(false);
    }
  };

  const handleContinuePayment = () => {
    const mode = openMidtransSnapPopup(order.snapToken || '', order.snapRedirectUrl, {
      onSuccess: () => {
        void handleSyncPayment();
      },
      onPending: () => {
        void handleSyncPayment();
      },
      onClose: () => {
        void handleSyncPayment();
      },
    });
    if (mode === 'redirect' && onPaymentUpdated) {
      onPaymentUpdated({
        type: 'info',
        text: 'Halaman pembayaran Midtrans dibuka di tab baru. Setelah selesai membayar, kembali ke halaman ini dan klik "Periksa Status".',
      });
    } else if (mode === 'unavailable' && onPaymentUpdated) {
      onPaymentUpdated({
        type: 'error',
        text: 'Sesi pembayaran Midtrans tidak tersedia. Muat ulang halaman atau buat pesanan baru.',
      });
    }
  };

  const handleSandboxSimulate = async (action: 'settlement' | 'expire') => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncing(true);
    hideMidtransSnapPopup();
    try {
      const res = await simulateSandboxPaymentAPI(order.orderCode, action);
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: res?.success ? 'success' : 'error',
          text: res?.message || (res?.success ? 'Simulasi pembayaran selesai.' : 'Gagal menjalankan simulasi sandbox.'),
        });
      }
    } catch {
      if (onPaymentUpdated) {
        onPaymentUpdated({
          type: 'error',
          text: 'Gagal terhubung ke server untuk simulasi pembayaran sandbox.',
        });
      }
    } finally {
      syncInFlightRef.current = false;
      setSyncing(false);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(order.orderCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const dlPNG = async () => {
    setDownloading('PNG');
    try {
      downloadOrderPNG(order);
    } catch (e) {
      console.error('PNG download error:', e);
    } finally {
      setDownloading(null);
    }
  };

  const dlPDF = async () => {
    setDownloading('PDF');
    try {
      await downloadOrderPDF(order);
    } catch (e) {
      console.error('PDF download error:', e);
    } finally {
      setDownloading(null);
    }
  };

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.venue)}`;

  return (
    <div className="border border-[#DFDDD6] bg-white rounded-none flex flex-col justify-between transition-colors hover:border-[#141413] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-[#DFDDD6] bg-[#F4F3EF]">
        <div className="flex flex-col">
          <span className="text-xs font-mono text-[#141413] uppercase tracking-wider font-bold">
            {order.orderCode}
          </span>
          <span className="text-xs text-[#6E6D68] mt-0.5">
            {order.createdAt ? new Date(order.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : order.date}
            {' · '}
            {describePaymentMethod(order.paymentMethod, order.status)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {order.discountAmount && order.discountAmount > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-bold border border-[#156E3F]/30 bg-[#156E3F]/10 text-[#156E3F] rounded-none">
              <Tag className="w-3 h-3" aria-hidden="true" />
              {order.promoCode ? `${order.promoCode} (-${formatIDR(order.discountAmount)})` : `Hemat ${formatIDR(order.discountAmount)}`}
            </span>
          ) : null}
          <span className="text-sm font-mono text-[#141413] font-bold tabular-nums">{formatIDR(order.totalPrice)}</span>
          <StatusBadge status={order.status} />
        </div>
      </div>

      <div className="p-5 flex flex-col gap-5">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#52514D] block mb-1">
            • Pertunjukan Resmi
          </span>
          <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#141413] tracking-[-0.03em] m-0">
            {order.eventTitle}
          </h3>
          <p className="text-xs text-[#52514D] mt-1 mb-0">{order.artist}</p>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs border-y border-[#DFDDD6] py-3.5">
          <div>
            <span className="text-[#6E6D68] block mb-0.5">Tanggal &amp; Waktu</span>
            <span className="text-[#141413] font-bold">{order.date}</span>
          </div>
          <div>
            <span className="text-[#6E6D68] block mb-0.5">Open Gate</span>
            <span className="text-[#141413] font-bold">{order.openGate || 'Sesuai Jadwal Venue'}</span>
          </div>
          <div>
            <span className="text-[#6E6D68] block mb-0.5">Venue</span>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#141413] font-bold hover:underline inline-flex items-center gap-1"
            >
              <span>{order.venue}</span>
              <ExternalLink className="w-3 h-3 text-[#6E6D68]" aria-hidden="true" />
            </a>
          </div>
          <div>
            <span className="text-[#6E6D68] block mb-0.5">Pemegang Tiket</span>
            <span className="text-[#141413] font-bold">{order.userName}</span>
          </div>
          <div>
            <span className="text-[#6E6D68] block mb-0.5">Kategori &amp; Jumlah</span>
            <span className="text-[#141413] font-bold">
              {order.categoryName} ({order.quantity}x)
            </span>
          </div>
          <div>
            <span className="text-[#6E6D68] block mb-0.5">Nomor Kursi</span>
            <span className="bg-[#D4FF2A] text-[#141413] px-1.5 py-0.5 font-mono font-bold inline-block">
              {order.seatNumbers || 'Sesuai Kategori'}
            </span>
          </div>
        </div>

        {isPendingPayment ? (
          <div className="p-3.5 bg-[#8A5A00]/10 border border-[#8A5A00] text-xs text-[#141413] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#8A5A00] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="m-0">
                Pembayaran melalui Midtrans belum selesai. Selesaikan pembayaran sebelum batas waktu habis agar kursi tidak dilepaskan otomatis.
              </p>
              {order.paymentExpiredAt && (
                <p className="m-0 font-mono text-[11px] font-bold text-[#8A5A00]">
                  Batas bayar: {new Date(order.paymentExpiredAt).toLocaleString('id-ID')}
                </p>
              )}
            </div>
          </div>
        ) : isInactivePayment || isRefunded ? (
          <div className="p-3.5 bg-[#EAE8E1] border border-[#DFDDD6] text-xs text-[#52514D]">
            {isRefunded
              ? 'Dana pesanan ini telah di-refund. QR Code dan akses gate telah dinonaktifkan.'
              : `Pesanan ini sudah tidak aktif (${order.status}). Kursi dan kuota telah dilepaskan kembali.`}
          </div>
        ) : isRefundRequested ? (
          <div className="p-3.5 bg-[#8A5A00]/10 border border-[#8A5A00] text-xs text-[#141413] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#8A5A00] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Pengajuan refund sedang ditinjau tim kami. QR Code dan unduhan pass dinonaktifkan sementara hingga proses selesai.
            </span>
          </div>
        ) : isEventCancelled ? (
          <div className="p-3.5 bg-[#C81E1E]/10 border border-[#C81E1E] text-xs text-[#141413] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#C81E1E] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Konser ini dibatalkan oleh penyelenggara. QR Code gate tidak berlaku; Anda berhak mengajukan refund penuh.
            </span>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-1.5 bg-[#F4F3EF] border border-[#DFDDD6] rounded-none flex items-center justify-center shrink-0">
                <QRCodeSVG value={order.qrCode || order.orderCode} size={48} level="M" fgColor="#141413" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono font-bold text-[#141413] tracking-wider">{order.orderCode}</span>
                  <button
                    type="button"
                    onClick={copyCode}
                    aria-label="Salin kode pesanan"
                    className="h-9 w-9 inline-flex items-center justify-center text-[#52514D] hover:text-[#141413] rounded-none"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#156E3F]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                  </button>
                </div>
                <span className="text-xs text-[#6E6D68]">Scan di gate konser</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenModal(order)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-[#141413] border border-[#141413] bg-[#F4F3EF] hover:bg-[#141413] hover:text-[#D4FF2A] rounded-none transition-colors"
            >
              <Eye className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
              <span>Buka QR Gate</span>
            </button>
          </div>
        )}
      </div>

      <div className="p-4 bg-[#F4F3EF] border-t border-[#DFDDD6] flex flex-wrap gap-2.5">
        {isPendingPayment ? (
          <>
            <button
              type="button"
              onClick={handleContinuePayment}
              disabled={!order.snapToken && !order.snapRedirectUrl}
              className="flex-1 min-w-[160px] min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold uppercase tracking-wider text-[#141413] bg-[#D4FF2A] border border-[#141413] hover:bg-[#C2EE1A] rounded-none transition-colors disabled:opacity-40"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>Lanjutkan Pembayaran</span>
            </button>
            <button
              type="button"
              onClick={handleSyncPayment}
              disabled={syncing}
              className="flex-1 min-w-[140px] min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold uppercase tracking-wider text-[#141413] bg-white border border-[#141413] hover:bg-[#EAE8E1] rounded-none transition-colors disabled:opacity-40"
            >
              {syncing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              )}
              <span>{syncing ? 'Memeriksa...' : 'Periksa Status'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmCancel((prev) => !prev)}
              disabled={syncing || cancelling}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold uppercase tracking-wider text-[#C81E1E] bg-white border border-[#C81E1E] hover:bg-[#C81E1E]/10 rounded-none transition-colors disabled:opacity-40"
            >
              <XCircle className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>Batalkan</span>
            </button>
            {confirmCancel && (
              <div className="w-full p-3.5 bg-white border border-[#C81E1E] space-y-2.5">
                <p className="text-xs text-[#141413] m-0">
                  Batalkan pesanan <strong className="font-mono">{order.orderCode}</strong>? Kursi dan kode promo akan langsung dilepaskan.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCancelOrder}
                    disabled={cancelling}
                    className="min-h-[38px] px-4 py-1.5 bg-[#C81E1E] text-white border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none disabled:opacity-40"
                  >
                    {cancelling ? 'Membatalkan...' : 'Ya, Batalkan Pesanan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    disabled={cancelling}
                    className="min-h-[38px] px-4 py-1.5 bg-[#F4F3EF] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none"
                  >
                    Kembali
                  </button>
                </div>
              </div>
            )}
            {canUseSandboxSimulation() && (
              <>
                <button
                  type="button"
                  onClick={() => handleSandboxSimulate('settlement')}
                  disabled={syncing}
                  className="flex-1 min-w-[140px] min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold uppercase tracking-wider text-white bg-[#156E3F] border border-[#141413] hover:bg-[#115832] rounded-none transition-colors disabled:opacity-40"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                  <span>Simulasi Lunas</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSandboxSimulate('expire')}
                  disabled={syncing}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold uppercase tracking-wider text-[#C81E1E] bg-white border border-[#C81E1E] hover:bg-[#EAE8E1] rounded-none transition-colors disabled:opacity-40"
                >
                  <span>Expire</span>
                </button>
              </>
            )}
          </>
        ) : isRefundRequested ? (
          confirmWithdrawRefund ? (
            <div className="w-full p-3.5 bg-[#C81E1E]/5 border border-[#C81E1E] space-y-2.5">
              <p className="text-xs text-[#141413] m-0">
                Yakin membatalkan pengajuan refund untuk <strong className="font-mono">{order.orderCode}</strong>? Tiket Anda akan kembali aktif.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleWithdrawRefund}
                  disabled={withdrawingRefund}
                  className="min-h-[44px] px-4 py-2 bg-[#C81E1E] text-white border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none disabled:opacity-40"
                >
                  {withdrawingRefund ? 'Memproses...' : 'Ya, Batalkan Refund'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmWithdrawRefund(false)}
                  disabled={withdrawingRefund}
                  className="min-h-[44px] px-4 py-2 bg-[#F4F3EF] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none"
                >
                  Kembali
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmWithdrawRefund(true)}
              disabled={withdrawingRefund}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-[#C81E1E] bg-white border border-[#C81E1E] hover:bg-[#C81E1E]/10 rounded-none transition-colors disabled:opacity-40"
            >
              <XCircle className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>Batalkan Pengajuan Refund</span>
            </button>
          )
        ) : isEventCancelled && onRequestRefund && ['ISSUED', 'VERIFIED', 'REMINDED'].includes(normStatus) ? (
          <button
            type="button"
            onClick={() => onRequestRefund(order)}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-none transition-colors text-white bg-[#C81E1E] border border-[#C81E1E] hover:bg-[#A01616]"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
            <span>Konser Dibatalkan: Klaim Refund Penuh</span>
          </button>
        ) : canShowPassAndQR ? (
          <>
            <button
              type="button"
              onClick={dlPNG}
              disabled={!!downloading}
              className="flex-1 min-w-[110px] min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#141413] bg-white border border-[#141413] hover:bg-[#EAE8E1] rounded-none transition-colors disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>{downloading === 'PNG' ? '...' : 'PNG Pass'}</span>
            </button>
            <button
              type="button"
              onClick={dlPDF}
              disabled={!!downloading}
              className="flex-1 min-w-[110px] min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#141413] bg-[#D4FF2A] border border-[#141413] hover:bg-[#C2EE1A] rounded-none transition-colors disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>{downloading === 'PDF' ? '...' : 'PDF Document'}</span>
            </button>
            {['ISSUED', 'VERIFIED', 'REMINDED'].includes(normStatus) && (
              <button
                type="button"
                onClick={handleResendETicket}
                disabled={resending}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold uppercase tracking-wider text-[#141413] bg-white border border-[#141413] hover:bg-[#EAE8E1] rounded-none transition-colors disabled:opacity-40"
              >
                <Mail className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>{resending ? 'Mengirim...' : 'Kirim Ulang Email'}</span>
              </button>
            )}
            {onRequestRefund && ['ISSUED', 'VERIFIED', 'REMINDED'].includes(normStatus) && (
              <button
                type="button"
                onClick={() => onRequestRefund(order)}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-none transition-colors text-[#C81E1E] bg-white border border-[#C81E1E] hover:bg-[#C81E1E] hover:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>Ajukan Refund</span>
              </button>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

function SummaryPanel({ onSelectTab }: { onSelectTab: (t: Tab) => void }) {
  const [summary, setSummary] = useState<UserDashboardSummary | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [pendingOrders, setPendingOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<OrderRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, ordRes] = await Promise.all([
        getUserDashboardSummaryAPI(),
        getUserOrdersAPI(),
      ]);
      if (sumRes.success && sumRes.data) setSummary(sumRes.data);
      if (ordRes.success && Array.isArray(ordRes.data)) {
        setOrders(ordRes.data.filter((o) => ['ISSUED', 'VERIFIED', 'REMINDED'].includes(o.status)));
        setPendingOrders(ordRes.data.filter((o) => isPendingPaymentStatus(o.status)));
      }
      if (!sumRes.success && !ordRes.success) {
        setError('Gagal memuat ringkasan tiket akun Anda.');
      }
    } catch {
      setError('Tidak dapat terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <Loader2 className="w-6 h-6 text-[#141413] animate-spin mb-3" strokeWidth={1.8} aria-hidden="true" />
        <span className="text-xs font-mono text-[#52514D] uppercase tracking-wider">Memuat Ringkasan Akun...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="border border-[#C81E1E] bg-[#C81E1E]/10 rounded-none p-6 text-center space-y-3">
        <p className="text-sm text-[#C81E1E] font-medium m-0">{error}</p>
        <button
          type="button"
          onClick={load}
          className="min-h-[44px] px-5 py-2 rounded-none bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider hover:bg-[#2A2A28]"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  const activeTicket = orders.length > 0 ? orders[0] : null;

  return (
    <div className="flex flex-col gap-8">
      {pendingOrders.length > 0 && (
        <div
          role="status"
          className="p-4 sm:p-5 bg-[#8A5A00]/10 border border-[#8A5A00] rounded-none flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#8A5A00] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#8A5A00] m-0">
                {pendingOrders.length} Pesanan Menunggu Pembayaran
              </p>
              <p className="text-xs sm:text-sm text-[#141413] mt-1 mb-0">
                Selesaikan pembayaran untuk <strong className="font-mono">{pendingOrders[0].orderCode}</strong> ({pendingOrders[0].eventTitle}) sebelum batas waktu habis agar kursi tidak dilepaskan otomatis.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('orders')}
            className="min-h-[44px] px-4 py-2.5 bg-[#D4FF2A] hover:bg-[#C2EE1A] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none shrink-0 transition-colors"
          >
            Lihat &amp; Bayar Sekarang
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#DFDDD6] border border-[#DFDDD6]">
        <KPICard
          icon={ShoppingBag}
          label="Total Tiket"
          value={summary?.totalTicketsBought ?? 0}
          subtext="Seluruh tiket resmi terbeli"
          onClick={() => onSelectTab('orders')}
        />
        <KPICard
          icon={CalendarClock}
          label="Akan Datang"
          value={summary?.upcomingEventsCount ?? 0}
          subtext="Pertunjukan aktif mendatang"
          badge="Aktif"
          onClick={() => onSelectTab('orders')}
        />
        <KPICard
          icon={CheckCircle2}
          label="Selesai"
          value={summary?.pastEventsCount ?? 0}
          subtext="Konser terverifikasi checked-in"
        />
        <KPICard
          icon={AlertCircle}
          label="Refund Aktif"
          value={summary?.activeRefundsCount ?? 0}
          subtext="Pengajuan dalam proses admin"
          onClick={() => onSelectTab('refunds')}
        />
      </div>

      {activeTicket ? (
        <div className="border border-[#141413] bg-white rounded-none p-6 sm:p-8 flex flex-col lg:flex-row justify-between gap-6">
          <div className="flex flex-col justify-between max-w-xl">
            <div>
              <span className="inline-flex items-center px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider border border-[#141413] text-[#141413] bg-[#D4FF2A] rounded-none mb-4 font-bold">
                Tiket Konser Mendatang
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#141413] tracking-[-0.03em] mb-1">
                {activeTicket.eventTitle}
              </h2>
              <p className="text-sm text-[#52514D] mb-6">{activeTicket.artist}</p>

              <div className="grid grid-cols-2 gap-4 text-xs border-t border-[#DFDDD6] pt-4 mb-6">
                <div>
                  <span className="text-[#6E6D68] block mb-0.5">Tanggal &amp; Jam</span>
                  <span className="text-[#141413] font-bold">{activeTicket.date}</span>
                </div>
                <div>
                  <span className="text-[#6E6D68] block mb-0.5">Open Gate</span>
                  <span className="text-[#141413] font-bold">{activeTicket.openGate || 'Sesuai Jadwal Venue'}</span>
                </div>
                <div>
                  <span className="text-[#6E6D68] block mb-0.5">Lokasi Venue</span>
                  <span className="text-[#141413] font-bold">{activeTicket.venue}</span>
                </div>
                <div>
                  <span className="text-[#6E6D68] block mb-0.5">Kategori</span>
                  <span className="text-[#141413] font-bold">{activeTicket.categoryName} ({activeTicket.quantity}x)</span>
                </div>
                <div>
                  <span className="text-[#6E6D68] block mb-0.5">Nomor Kursi</span>
                  <span className="bg-[#D4FF2A] text-[#141413] px-1.5 py-0.5 font-mono font-bold inline-block">
                    {activeTicket.seatNumbers || 'Sesuai Kategori'}
                  </span>
                </div>
                <div>
                  <span className="text-[#6E6D68] block mb-0.5">Kode Order</span>
                  <span className="text-[#141413] font-mono font-bold">{activeTicket.orderCode}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setSelectedTicket(activeTicket)}
                className="min-h-[46px] inline-flex items-center gap-2 py-2.5 px-5 bg-[#D4FF2A] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider hover:bg-[#C2EE1A] rounded-none transition-colors"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>Buka Pass Gate</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('orders')}
                className="min-h-[46px] inline-flex items-center gap-2 py-2.5 px-5 text-xs font-bold uppercase tracking-wider text-[#141413] border border-[#141413] hover:bg-[#141413] hover:text-[#F4F3EF] rounded-none transition-colors"
              >
                <span>Lihat Semua Tiket</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center p-6 border border-[#DFDDD6] bg-[#F4F3EF] rounded-none text-center min-w-[240px]">
            <div className="p-3 bg-white border border-[#141413] rounded-none mb-3">
              <QRCodeSVG value={activeTicket.qrCode || activeTicket.orderCode} size={128} level="H" fgColor="#141413" />
            </div>
            <span className="text-xs font-mono font-bold text-[#141413] tracking-widest">{activeTicket.orderCode}</span>
            <span className="text-xs text-[#52514D] mt-1">Tunjukkan di pintu masuk</span>
          </div>
        </div>
      ) : (
        <div className="border border-[#DFDDD6] bg-white rounded-none p-8 sm:p-12 text-center flex flex-col items-center justify-center">
          <TicketIcon className="w-10 h-10 text-[#6E6D68] mb-4" strokeWidth={1.3} aria-hidden="true" />
          <h3 className="font-display text-2xl font-extrabold tracking-tight text-[#141413] mb-1">Belum Ada Tiket Mendatang</h3>
          <p className="text-sm text-[#52514D] max-w-md mb-6">
            Anda belum memiliki tiket konser yang akan datang. Jelajahi jadwal pertunjukan kami untuk memesan tiket.
          </p>
          <a
            href="/events"
            className="min-h-[46px] inline-flex items-center gap-2 py-2.5 px-6 bg-[#D4FF2A] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider hover:bg-[#C2EE1A] rounded-none transition-colors"
          >
            <span>Jelajahi Konser</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#DFDDD6] border border-[#DFDDD6]">
        <button
          type="button"
          onClick={() => onSelectTab('orders')}
          className="text-left p-6 bg-white hover:bg-[#F9F8F5] transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
        >
          <TicketIcon className="w-6 h-6 text-[#141413] mb-4" strokeWidth={1.8} aria-hidden="true" />
          <div className="text-sm font-bold text-[#141413] flex items-center justify-between mb-1">
            <span>Kelola Tiket &amp; E-Pass</span>
            <ChevronRight className="w-4 h-4 text-[#6E6D68] group-hover:translate-x-1 transition-transform" aria-hidden="true" />
          </div>
          <p className="text-xs text-[#52514D] m-0">Unduh E-Ticket PNG/PDF dan lihat kode QR gate.</p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('refunds')}
          className="text-left p-6 bg-white hover:bg-[#F9F8F5] transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
        >
          <RefreshCw className="w-6 h-6 text-[#141413] mb-4" strokeWidth={1.8} aria-hidden="true" />
          <div className="text-sm font-bold text-[#141413] flex items-center justify-between mb-1">
            <span>Status Refund &amp; Pencairan</span>
            <ChevronRight className="w-4 h-4 text-[#6E6D68] group-hover:translate-x-1 transition-transform" aria-hidden="true" />
          </div>
          <p className="text-xs text-[#52514D] m-0">Pantau peninjauan dan pencairan dana tiket Anda.</p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          className="text-left p-6 bg-white hover:bg-[#F9F8F5] transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
        >
          <UserCheck className="w-6 h-6 text-[#141413] mb-4" strokeWidth={1.8} aria-hidden="true" />
          <div className="text-sm font-bold text-[#141413] flex items-center justify-between mb-1">
            <span>Profil &amp; Keamanan Akun</span>
            <ChevronRight className="w-4 h-4 text-[#6E6D68] group-hover:translate-x-1 transition-transform" aria-hidden="true" />
          </div>
          <p className="text-xs text-[#52514D] m-0">Perbarui data diri dan ubah kata sandi akses.</p>
        </button>
      </div>

      {selectedTicket && <TicketModal order={selectedTicket} onClose={() => setSelectedTicket(null)} />}
    </div>
  );
}

function OrdersPanel() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<OrderRecord | null>(null);
  const [refundOrder, setRefundOrder] = useState<OrderRecord | null>(null);
  const [orderNotice, setOrderNotice] = useState<OrderActionNotice | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getUserOrdersAPI(filter || undefined);
      if (res.success && Array.isArray(res.data)) setOrders(res.data);
      else setOrders([]);
    } catch {
      setError('Gagal memuat daftar tiket Anda.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) =>
      o.orderCode.toLowerCase().includes(q) ||
      o.eventTitle.toLowerCase().includes(q) ||
      o.venue.toLowerCase().includes(q) ||
      o.categoryName.toLowerCase().includes(q)
    );
  }, [orders, searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      <InfoAlert
        variant="info"
        description="Pesanan berstatus Menunggu Pembayaran dapat dilanjutkan atau dibatalkan langsung dari kartu tiket. Untuk tiket aktif, Anda dapat mengunduh PDF/PNG atau mengirim ulang salinan E-Ticket ke email."
      />

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6E6D68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode order (SYM-...), judul konser, atau venue..."
            aria-label="Cari pesanan tiket"
            className={`${fieldInputLight} pl-10`}
          />
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 border-b border-[#DFDDD6]">
        <button
          type="button"
          onClick={() => setFilter('')}
          aria-pressed={!filter}
          className={`min-h-[40px] px-3.5 py-2 text-xs font-mono uppercase tracking-wider border rounded-none whitespace-nowrap transition-colors ${
            !filter
              ? 'border-[#141413] text-[#D4FF2A] bg-[#141413] font-bold'
              : 'border-[#DFDDD6] text-[#52514D] hover:text-[#141413] hover:border-[#141413] bg-white'
          }`}
        >
          Semua Tiket
        </button>
        {ORDER_STATUSES.map((s) => (
          <button
            type="button"
            key={s}
            aria-pressed={filter === s}
            onClick={() => setFilter(s)}
            className={`min-h-[40px] px-3.5 py-2 text-xs font-mono uppercase tracking-wider border rounded-none whitespace-nowrap transition-colors ${
              filter === s
                ? 'border-[#141413] text-[#D4FF2A] bg-[#141413] font-bold'
                : 'border-[#DFDDD6] text-[#52514D] hover:text-[#141413] hover:border-[#141413] bg-white'
            }`}
          >
            {s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {orderNotice && (
        <div
          role={orderNotice.type === 'error' ? 'alert' : 'status'}
          className={`p-4 border text-xs sm:text-sm rounded-none flex items-center justify-between gap-3 ${
            orderNotice.type === 'error'
              ? 'bg-[#C81E1E]/10 border-[#C81E1E] text-[#C81E1E]'
              : orderNotice.type === 'info'
              ? 'bg-[#8A5A00]/10 border-[#8A5A00] text-[#141413]'
              : 'bg-[#156E3F]/10 border-[#156E3F] text-[#156E3F]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            {orderNotice.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#C81E1E] mt-0.5 sm:mt-0" aria-hidden="true" />
            ) : orderNotice.type === 'info' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#8A5A00] mt-0.5 sm:mt-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#156E3F] mt-0.5 sm:mt-0" aria-hidden="true" />
            )}
            <span className="min-w-0 break-words">{orderNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setOrderNotice(null)}
            className="text-xs font-bold uppercase tracking-wider underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-center">
          <Loader2 className="w-6 h-6 text-[#141413] animate-spin mb-3" strokeWidth={1.8} aria-hidden="true" />
          <span className="text-xs font-mono text-[#52514D] uppercase tracking-wider">Memuat Daftar E-Ticket...</span>
        </div>
      ) : error ? (
        <div role="alert" className="border border-[#C81E1E] bg-[#C81E1E]/10 rounded-none p-6 text-center space-y-3">
          <p className="text-sm text-[#C81E1E] m-0">{error}</p>
          <button
            type="button"
            onClick={load}
            className="min-h-[44px] px-5 py-2 rounded-none bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider"
          >
            Muat Ulang
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="border border-[#DFDDD6] bg-white rounded-none py-16 px-6 text-center flex flex-col items-center">
          <TicketIcon className="w-8 h-8 text-[#6E6D68] mb-3" strokeWidth={1.4} aria-hidden="true" />
          <p className="font-display text-xl text-[#141413] font-extrabold mb-1">Tidak Ada Pesanan Tiket</p>
          <p className="text-sm text-[#52514D] max-w-sm">
            {searchQuery
              ? `Tidak ada pesanan yang cocok dengan pencarian "${searchQuery}".`
              : filter
              ? `Tidak ditemukan tiket dengan status "${filter}".`
              : 'Anda belum membeli tiket konser. Tiket yang sudah dipesan akan tampil di sini.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredOrders.map((o) => (
            <TicketCard
              key={o.id}
              order={o}
              onOpenModal={(ord) => setSelectedTicket(ord)}
              onRequestRefund={(ord) => setRefundOrder(ord)}
              onPaymentUpdated={(notice) => {
                if (notice) setOrderNotice(notice);
                load();
              }}
            />
          ))}
        </div>
      )}

      {selectedTicket && <TicketModal order={selectedTicket} onClose={() => setSelectedTicket(null)} />}
      {refundOrder && (
        <DirectRefundModal
          order={refundOrder}
          onClose={() => setRefundOrder(null)}
          onSubmitted={(msg) => {
            setRefundOrder(null);
            setOrderNotice({ type: 'success', text: msg });
            load();
          }}
        />
      )}
    </div>
  );
}

function RefundsPanel() {
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [withdrawingCode, setWithdrawingCode] = useState<string | null>(null);
  const [confirmWithdrawCode, setConfirmWithdrawCode] = useState<string | null>(null);
  const [refundNotice, setRefundNotice] = useState<{ variant: 'success' | 'danger'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getUserRefundsAPI();
      if (res.success && Array.isArray(res.data)) setRefunds(res.data);
      else setRefunds([]);
    } catch {
      setError('Gagal memuat data pengajuan refund.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleWithdrawRefund = async (r: RefundRecord) => {
    if (withdrawingCode) return;
    setWithdrawingCode(r.orderCode);
    setRefundNotice(null);
    try {
      const res = await withdrawRefundAPI(r.orderCode, r.userEmail);
      if (res.success) {
        setConfirmWithdrawCode(null);
        setRefundNotice({
          variant: 'success',
          text: res.message || `Pengajuan refund untuk ${r.orderCode} dibatalkan. Tiket kembali aktif.`,
        });
        await load();
      } else {
        setRefundNotice({ variant: 'danger', text: res.message || 'Gagal membatalkan pengajuan refund.' });
      }
    } catch {
      setRefundNotice({ variant: 'danger', text: 'Gagal terhubung ke server untuk membatalkan pengajuan refund.' });
    } finally {
      setWithdrawingCode(null);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <Loader2 className="w-6 h-6 text-[#141413] animate-spin mb-3" strokeWidth={1.8} aria-hidden="true" />
        <span className="text-xs font-mono text-[#52514D] uppercase tracking-wider">Memuat Data Refund...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="border border-[#C81E1E] bg-[#C81E1E]/10 rounded-none p-6 text-center space-y-3">
        <p className="text-sm text-[#C81E1E] m-0">{error}</p>
        <button
          type="button"
          onClick={load}
          className="min-h-[44px] px-5 py-2 rounded-none bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  if (refunds.length === 0) {
    return (
      <div className="border border-[#DFDDD6] bg-white rounded-none py-16 px-6 text-center flex flex-col items-center">
        <RefreshCw className="w-8 h-8 text-[#6E6D68] mb-3" strokeWidth={1.4} aria-hidden="true" />
        <h3 className="font-display text-2xl font-extrabold text-[#141413] mb-1">Belum Ada Pengajuan Refund</h3>
        <p className="text-sm text-[#52514D] max-w-md mb-5">
          Apabila terdapat kendala jadwal, pengajuan pengembalian dana tiket Anda akan tercatat di sini.
        </p>
        <a
          href="/refund"
          className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-none bg-[#D4FF2A] border border-[#141413] text-[#141413] text-xs font-bold uppercase tracking-wider hover:bg-[#C2EE1A]"
        >
          Ajukan Refund Tiket
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {refundNotice && (
        <InfoAlert variant={refundNotice.variant} description={refundNotice.text} />
      )}
      {refunds.map((r) => {
        const conf = REFUND_STATUS_CONFIG[r.status] || { label: r.status, style: 'border-[#DFDDD6] text-[#52514D]', step: 1 };
        return (
          <div key={r.id} className="border border-[#DFDDD6] bg-white rounded-none p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFDDD6] pb-4">
              <div>
                <span className="text-xs font-mono text-[#6E6D68] uppercase tracking-wider block">Kode Order Refund</span>
                <span className="text-base font-mono text-[#141413] font-bold">{r.orderCode}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-base font-mono text-[#141413] font-bold tabular-nums">
                  {formatIDR(r.refundAmount ?? r.amount)}
                </span>
                <span className={`inline-flex items-center px-3 py-1 text-xs font-mono uppercase tracking-wider border rounded-none font-bold ${conf.style}`}>
                  {conf.label}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-2 border-b border-[#DFDDD6] text-center">
              <div className={`p-2.5 border rounded-none ${conf.step >= 1 ? 'border-[#141413] text-[#141413] bg-[#F4F3EF] font-bold' : 'border-[#DFDDD6] text-[#6E6D68]'}`}>
                <span className="text-xs font-mono block">01. Diajukan</span>
              </div>
              <div className={`p-2.5 border rounded-none ${conf.step >= 2 ? 'border-[#141413] text-[#141413] bg-[#F4F3EF] font-bold' : 'border-[#DFDDD6] text-[#6E6D68]'}`}>
                <span className="text-xs font-mono block">02. Verifikasi Admin</span>
              </div>
              <div className={`p-2.5 border rounded-none ${conf.step >= 3 ? 'border-[#156E3F] text-[#156E3F] bg-[#156E3F]/10 font-bold' : 'border-[#DFDDD6] text-[#6E6D68]'}`}>
                <span className="text-xs font-mono block">03. Cair</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-[#6E6D68] block mb-0.5">Bank Tujuan</span>
                <span className="text-[#141413] font-bold">{r.bankName}</span>
              </div>
              <div>
                <span className="text-[#6E6D68] block mb-0.5">No. Rekening</span>
                <span className="text-[#141413] font-mono font-bold">{r.accountNumber}</span>
              </div>
              <div>
                <span className="text-[#6E6D68] block mb-0.5">Pemilik Rekening</span>
                <span className="text-[#141413] font-bold">{r.accountHolder}</span>
              </div>
              <div>
                <span className="text-[#6E6D68] block mb-0.5">Tanggal Pengajuan</span>
                <span className="text-[#141413] font-bold">
                  {new Date(r.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-[#DFDDD6] text-xs">
              <div>
                <span className="text-[#6E6D68] block mb-1">Alasan Pengajuan</span>
                <p className="text-[#141413] bg-[#F4F3EF] p-3 border border-[#DFDDD6] rounded-none m-0">{r.reason || '-'}</p>
              </div>
              {r.adminNote && (
                <div>
                  <span className="text-[#6E6D68] block mb-1">Catatan Verifikator Admin</span>
                  <p className="text-[#156E3F] bg-[#156E3F]/10 border border-[#156E3F]/30 p-3 rounded-none m-0">{r.adminNote}</p>
                </div>
              )}
              {r.status.toUpperCase() === 'PENDING' && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[#52514D]">
                    Berubah pikiran? Pengajuan yang masih menunggu tinjauan admin dapat dibatalkan agar tiket kembali aktif.
                  </span>
                  {confirmWithdrawCode === r.orderCode ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleWithdrawRefund(r)}
                        disabled={withdrawingCode === r.orderCode}
                        className="min-h-[44px] px-4 py-2 bg-[#C81E1E] text-white border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none disabled:opacity-40"
                      >
                        {withdrawingCode === r.orderCode ? 'Memproses...' : 'Ya, Batalkan Refund'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmWithdrawCode(null)}
                        disabled={withdrawingCode === r.orderCode}
                        className="min-h-[44px] px-4 py-2 bg-white text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none"
                      >
                        Kembali
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmWithdrawCode(r.orderCode)}
                      disabled={withdrawingCode === r.orderCode}
                      className="min-h-[40px] px-4 py-2 bg-white text-[#C81E1E] border border-[#C81E1E] hover:bg-[#C81E1E]/10 text-xs font-bold uppercase tracking-wider rounded-none disabled:opacity-40"
                    >
                      Batalkan Pengajuan Refund
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PasswordInputRow({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <FormField label={label} htmlFor={id} required theme="light">
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          autoComplete={autoComplete}
          className={`${fieldInputLight} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 h-11 w-11 inline-flex items-center justify-center text-[#6E6D68] hover:text-[#141413] rounded-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
        >
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      </div>
    </FormField>
  );
}

function ProfilePanel() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [defaultRefundBank, setDefaultRefundBank] = useState(user?.defaultRefundBank || '');
  const [defaultRefundAccount, setDefaultRefundAccount] = useState(user?.defaultRefundAccount || '');
  const [defaultRefundHolder, setDefaultRefundHolder] = useState(user?.defaultRefundHolder || '');
  const [promoSubscribed, setPromoSubscribed] = useState(!(user?.emailPromoOptOut ?? false));
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [pwdMsg, setPwdMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileMsg(null);
    try {
      const res = await updateUserProfileAPI({
        name: name.trim(),
        phone: phone.trim(),
        defaultRefundBank: defaultRefundBank.trim(),
        defaultRefundAccount: defaultRefundAccount.trim(),
        defaultRefundHolder: defaultRefundHolder.trim(),
        emailPromoOptOut: !promoSubscribed,
      });
      if (res.success && res.data) {
        updateUser(res.data);
        setProfileMsg({ text: 'Data profil dan preferensi berhasil diperbarui.', type: 'success' });
      } else {
        setProfileMsg({ text: res.message || 'Gagal memperbarui profil.', type: 'error' });
      }
    } catch {
      setProfileMsg({ text: 'Gagal terhubung ke server untuk memperbarui profil.', type: 'error' });
    } finally {
      setProfileLoading(false);
    }
  };

  const changePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    if (newPwd.length < 6) {
      setPwdMsg({ text: 'Kata sandi baru minimal 6 karakter.', type: 'error' });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdMsg({ text: 'Konfirmasi kata sandi baru tidak cocok.', type: 'error' });
      return;
    }
    setPwdLoading(true);
    try {
      const res = await changeUserPasswordAPI(oldPwd, newPwd);
      if (res.success) {
        setPwdMsg({ text: 'Kata sandi berhasil diperbarui.', type: 'success' });
        setOldPwd('');
        setNewPwd('');
        setConfirmPwd('');
      } else {
        setPwdMsg({ text: res.message || 'Gagal mengubah kata sandi.', type: 'error' });
      }
    } catch {
      setPwdMsg({ text: 'Gagal terhubung ke server untuk memperbarui kata sandi.', type: 'error' });
    } finally {
      setPwdLoading(false);
    }
  };

  const userInitials = useMemo(() => {
    if (!user?.name) return 'US';
    return user.name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }, [user?.name]);

  return (
    <div className="flex flex-col gap-8">
      <div className="border border-[#DFDDD6] bg-white rounded-none p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="w-16 h-16 bg-[#141413] text-[#D4FF2A] font-display text-2xl font-extrabold flex items-center justify-center shrink-0 rounded-none">
            {userInitials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h2 className="font-display text-2xl font-extrabold text-[#141413] m-0">{user?.name}</h2>
              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 border border-[#156E3F]/30 text-[#156E3F] bg-[#156E3F]/10 rounded-none font-bold">
                Terverifikasi
              </span>
            </div>
            <p className="text-xs text-[#52514D] font-mono m-0">{user?.email}</p>
          </div>
        </div>

        <div className="flex flex-col gap-1 text-xs sm:text-right border-t sm:border-t-0 border-[#DFDDD6] pt-4 sm:pt-0 w-full sm:w-auto">
          <span className="text-xs font-mono text-[#6E6D68] uppercase tracking-wider">Status Keanggotaan</span>
          <span className="text-sm font-bold text-[#141413]">Official SymphoniaTic Member</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={saveProfile} className="border border-[#DFDDD6] bg-white rounded-none p-5 sm:p-7 flex flex-col gap-5">
          <div className="flex items-center gap-2.5 border-b border-[#DFDDD6] pb-4">
            <UserCheck className="w-4 h-4 text-[#141413]" strokeWidth={2} aria-hidden="true" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#141413] m-0">Data Identitas Pemegang Pass</h3>
          </div>

          <TextInputField
            theme="light"
            label="Nama Lengkap Sesuai Identitas"
            required
            value={name}
            onValueChange={setName}
          />

          <TextInputField
            theme="light"
            label="Nomor Telepon / WhatsApp Aktif"
            value={phone}
            onValueChange={setPhone}
            placeholder="08xxxxxxxxxx"
          />

          <TextInputField
            theme="light"
            label="Alamat Email (Akun Utama)"
            value={user?.email || ''}
            onValueChange={() => {}}
            disabled
            hint="Alamat email digunakan untuk pengiriman berkas PDF E-Ticket."
          />

          <div className="pt-3 border-t border-[#DFDDD6] space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#141413] m-0">
              Rekening / E-Wallet Refund Default (Opsional)
            </p>
            <TextInputField
              theme="light"
              label="Nama Bank / E-Wallet"
              value={defaultRefundBank}
              onValueChange={setDefaultRefundBank}
              placeholder="Contoh: Bank BCA, GoPay, OVO"
            />
            <TextInputField
              theme="light"
              label="Nomor Rekening / Nomor E-Wallet"
              value={defaultRefundAccount}
              onValueChange={setDefaultRefundAccount}
              placeholder="Contoh: 1234567890"
            />
            <TextInputField
              theme="light"
              label="Nama Pemilik Rekening"
              value={defaultRefundHolder}
              onValueChange={setDefaultRefundHolder}
              placeholder="Sesuai buku tabungan / e-wallet"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3.5 bg-[#F4F3EF] border border-[#DFDDD6] cursor-pointer text-xs text-[#141413]">
            <input
              type="checkbox"
              checked={promoSubscribed}
              onChange={(e) => setPromoSubscribed(e.target.checked)}
              className="mt-0.5 accent-[#141413]"
            />
            <span>
              Terima info promo eksklusif dan jadwal konser terbaru melalui email (notifikasi e-ticket &amp; refund tetap dikirimkan).
            </span>
          </label>

          {profileMsg && (
            <div
              role={profileMsg.type === 'error' ? 'alert' : 'status'}
              className={`p-3.5 text-sm border rounded-none ${
                profileMsg.type === 'success'
                  ? 'border-[#156E3F]/30 text-[#156E3F] bg-[#156E3F]/10'
                  : 'border-[#C81E1E]/30 text-[#C81E1E] bg-[#C81E1E]/10'
              }`}
            >
              {profileMsg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={profileLoading}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#D4FF2A] border border-[#141413] text-[#141413] hover:bg-[#C2EE1A] text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-40 rounded-none"
          >
            {profileLoading ? <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.8} aria-hidden="true" /> : 'Simpan Perubahan Profil'}
          </button>
        </form>

        <form onSubmit={changePwd} className="border border-[#DFDDD6] bg-white rounded-none p-5 sm:p-7 flex flex-col gap-5">
          <div className="flex items-center gap-2.5 border-b border-[#DFDDD6] pb-4">
            <Lock className="w-4 h-4 text-[#141413]" strokeWidth={2} aria-hidden="true" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#141413] m-0">Keamanan &amp; Kata Sandi</h3>
          </div>

          <PasswordInputRow
            label="Kata Sandi Saat Ini"
            value={oldPwd}
            onChange={setOldPwd}
            autoComplete="current-password"
          />

          <PasswordInputRow
            label="Kata Sandi Baru (Min. 6 Karakter)"
            value={newPwd}
            onChange={setNewPwd}
            autoComplete="new-password"
          />

          <PasswordInputRow
            label="Konfirmasi Kata Sandi Baru"
            value={confirmPwd}
            onChange={setConfirmPwd}
            autoComplete="new-password"
          />

          {pwdMsg && (
            <div
              role={pwdMsg.type === 'error' ? 'alert' : 'status'}
              className={`p-3.5 text-sm border rounded-none ${
                pwdMsg.type === 'success'
                  ? 'border-[#156E3F]/30 text-[#156E3F] bg-[#156E3F]/10'
                  : 'border-[#C81E1E]/30 text-[#C81E1E] bg-[#C81E1E]/10'
              }`}
            >
              {pwdMsg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={pwdLoading}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#141413] text-[#F4F3EF] hover:bg-[#2A2A28] text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-40 rounded-none"
          >
            {pwdLoading ? <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.8} aria-hidden="true" /> : 'Perbarui Kata Sandi'}
          </button>
        </form>
      </div>
    </div>
  );
}

function DashboardInner() {
  const { user, status, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('summary');
  const [activePromos, setActivePromos] = useState<PromotionItem[]>([]);

  useEffect(() => {
    if (status === 'authenticated') {
      fetchActivePromosAPI().then(setActivePromos).catch(() => {});
    }
  }, [status]);

  useEffect(() => {
    if (status === 'unauthenticated') {
      window.location.href = '/login';
    }
  }, [status]);

  if (status !== 'authenticated') {
    return (
      <div className="min-h-screen bg-[#F4F3EF] text-[#141413] flex flex-col items-center justify-center text-center p-4">
        <Loader2 className="w-8 h-8 text-[#141413] animate-spin mb-4" strokeWidth={1.8} aria-hidden="true" />
        <span className="text-xs font-mono text-[#52514D] uppercase tracking-widest">Memuat Akun Anda...</span>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'summary', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'orders', label: 'Tiket Saya', icon: TicketIcon },
    { id: 'refunds', label: 'Refund', icon: RefreshCw },
    { id: 'profile', label: 'Profil & Keamanan', icon: UserCheck },
  ];

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#141413] font-sans antialiased">
      <header className="border-b border-[#DFDDD6] bg-white sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <a
              href="/"
              className="min-h-[44px] inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#52514D] hover:text-[#141413] transition-colors px-2 -ml-2"
            >
              <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </a>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end text-right">
              <span className="text-xs text-[#141413] font-bold">{user?.name}</span>
              <span className="text-xs font-mono text-[#6E6D68]">{user?.email}</span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold uppercase tracking-wider border border-[#141413] bg-[#F4F3EF] text-[#141413] hover:bg-[#141413] hover:text-[#D4FF2A] rounded-none transition-colors"
            >
              <LogOut size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-8 py-8 sm:py-12">
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-5 border-b border-[#DFDDD6] pb-7">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#141413] m-0 mb-2">
              • Portal Penonton
            </p>
            <h1 className="font-display text-3xl sm:text-5xl leading-[0.98] tracking-[-0.04em] font-extrabold text-[#141413] m-0">
              Selamat Datang, {user?.name?.split(' ')[0]}.
            </h1>
            <p className="text-sm text-[#52514D] mt-2 max-w-2xl mb-0">
              Kelola e-ticket konser, pantau status pengembalian dana, dan atur kredensial akun Anda.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider border border-[#141413] text-[#141413] bg-[#D4FF2A] rounded-none font-bold">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" /> Akun Terverifikasi
            </span>
          </div>
        </div>

        <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-px bg-[#DFDDD6] border border-[#141413]">
          <div className="bg-white p-4 flex items-start gap-3">
            <Tag className="w-4 h-4 text-[#141413] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#141413] block">
                Akses Kode Promo
              </span>
              <p className="text-xs text-[#52514D] mt-0.5 mb-0">
                {activePromos.length > 0 ? (
                  <>
                    Tersedia saat ini:{' '}
                    {activePromos.slice(0, 3).map((p, idx) => (
                      <React.Fragment key={p.id}>
                        {idx > 0 && ', '}
                        <strong className="font-mono text-[#141413]">{p.code}</strong>
                      </React.Fragment>
                    ))}
                    .
                  </>
                ) : (
                  'Masukkan kode promo anggota yang berlaku saat melakukan pemesanan tiket.'
                )}
              </p>
            </div>
          </div>
          <div className="bg-white p-4 flex items-start gap-3">
            <TicketIcon className="w-4 h-4 text-[#141413] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#141413] block">
                Kuota Hingga 4 Tiket
              </span>
              <p className="text-xs text-[#52514D] mt-0.5 mb-0">
                Pemesanan lebih leluasa hingga 4 kursi per transaksi (tamu dibatasi 2 tiket).
              </p>
            </div>
          </div>
          <div className="bg-white p-4 flex items-start gap-3">
            <RefreshCw className="w-4 h-4 text-[#141413] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#141413] block">
                Refund 1-Klik Tanpa OTP
              </span>
              <p className="text-xs text-[#52514D] mt-0.5 mb-0">
                Ajukan pengembalian dana langsung dari daftar tiket tanpa verifikasi OTP email.
              </p>
            </div>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Navigasi dashboard pengguna"
          className="flex items-center border-b border-[#DFDDD6] mb-8 overflow-x-auto no-scrollbar gap-2 -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            const isActive = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setTab(t.id)}
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 sm:px-5 py-3 text-xs font-mono uppercase tracking-wider transition-colors whitespace-nowrap rounded-none border-b-2 ${
                  isActive
                    ? 'text-[#D4FF2A] border-[#141413] bg-[#141413] font-bold'
                    : 'text-[#6E6D68] border-transparent hover:text-[#141413]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#D4FF2A]' : 'text-[#6E6D68]'}`} strokeWidth={1.8} aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'summary' && <SummaryPanel onSelectTab={(t) => setTab(t)} />}
        {tab === 'orders' && <OrdersPanel />}
        {tab === 'refunds' && <RefundsPanel />}
        {tab === 'profile' && <ProfilePanel />}
      </main>
    </div>
  );
}

export const UserDashboard: React.FC = () => (
  <AuthProvider>
    <DashboardInner />
  </AuthProvider>
);

export default UserDashboard;
