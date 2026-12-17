import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  QrCode,
  Download,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  ShieldCheck,
  RefreshCw,
  CreditCard,
  XCircle,
  Mail,
  Lock,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { resolveOrderTickets, downloadOrderPNG, downloadOrderPDF } from '@/lib/ticketCanvas';
import { TicketPassSwitcher } from '@/components/ui/TicketPassSwitcher';
import { InfoAlert } from '@/components/ui/InfoAlert';
import { openMidtransSnapPopup } from '@/lib/midtrans';
import { isConcertExpiredAt as isConcertExpired } from '@/lib/ticketExpiry';
import {
  cancelOrderAPI,
  syncOrderPaymentAPI,
  resendETicketAPI,
  withdrawRefundAPI,
  getUserToken,
  getUserOrderByCodeAPI,
} from '../landing/data';
import type { OrderRecord } from '../landing/data';

interface TicketDetailPageProps {
  orderCode?: string;
  code?: string;
}

export const TicketDetailPage: React.FC<TicketDetailPageProps> = ({ orderCode, code }) => {
  const initialCode = orderCode || code || '';
  const [, setOrderCode] = useState(initialCode);
  const [foundOrder, setFoundOrder] = useState<OrderRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncInFlightRef = useRef(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isWithdrawingRefund, setIsWithdrawingRefund] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);
  const [cancelEmailInput, setCancelEmailInput] = useState('');
  const [actionNotice, setActionNotice] = useState<{ variant: 'info' | 'warning' | 'danger' | 'success'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<number>(-1);
  const hasUserToken = typeof window !== 'undefined' && Boolean(getUserToken());

  const tickets = useMemo(() => (foundOrder ? resolveOrderTickets(foundOrder) : []), [foundOrder]);

  useEffect(() => {
    setActiveTab(tickets.length > 1 ? 0 : -1);
  }, [tickets.length, foundOrder?.orderCode]);

  const activeTicket = activeTab >= 0 ? tickets[activeTab] || null : null;

  useEffect(() => {
    let targetCode = initialCode;
    if (!targetCode && typeof window !== 'undefined') {
      const pathParts = window.location.pathname.split('/');
      targetCode = pathParts[pathParts.length - 1];
    }
    if (targetCode) {
      setOrderCode(targetCode.toUpperCase());
      fetchTicketData(targetCode.toUpperCase());
    } else {
      setIsLoading(false);
      setErrorMessage('Kode pesanan tiket tidak ditentukan.');
    }
  }, [initialCode]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const fetchTicketData = async (targetCode: string) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const { lookupTicketAPI } = await import('../landing/data');
      if (hasUserToken) {
        try {
          const authedRes = await getUserOrderByCodeAPI(targetCode);
          if (authedRes.success && authedRes.data) {
            setFoundOrder(authedRes.data);
            return;
          }
        } catch {
          // Lanjutkan ke lookup publik jika sesi user tidak berlaku atau gagal
        }
      }
      const res = await lookupTicketAPI(targetCode);
      if (res.success && res.data) {
        setFoundOrder(res.data);
      } else {
        setErrorMessage(res.message || 'Kode tiket tidak ditemukan.');
      }
    } catch {
      setErrorMessage('Gagal menghubungi server untuk memverifikasi tiket.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyCode = () => {
    if (!foundOrder) return;
    navigator.clipboard.writeText(foundOrder.orderCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    showToast(`Kode pesanan ${foundOrder.orderCode} berhasil disalin`);
  };

  const handleDownloadImage = async () => {
    if (!foundOrder) return;
    setIsDownloading(true);
    try {
      downloadOrderPNG(foundOrder, activeTicket, activeTab >= 0 ? activeTab : undefined);
      showToast('E-Ticket PNG berhasil diunduh');
    } catch {
      showToast('Gagal memproses gambar tiket');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!foundOrder) return;
    setIsDownloading(true);
    try {
      await downloadOrderPDF(foundOrder);
      showToast('Dokumen E-Ticket PDF berhasil diunduh');
    } catch {
      showToast('Gagal membuat dokumen PDF');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSyncPayment = async () => {
    if (!foundOrder || syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setIsSyncing(true);
    setActionNotice(null);
    try {
      const res = await syncOrderPaymentAPI(foundOrder.orderCode);
      if (res.success && res.data) {
        setFoundOrder(res.data);
        setActionNotice({
          variant: String(res.data.status).toUpperCase() === 'ISSUED' ? 'success' : 'info',
          text: res.message || 'Status pembayaran berhasil diperbarui.',
        });
      } else {
        setActionNotice({ variant: 'danger', text: res.message || 'Gagal memeriksa status pembayaran.' });
      }
    } catch {
      setActionNotice({ variant: 'danger', text: 'Gagal terhubung ke server untuk memeriksa status.' });
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
    }
  };

  const handleContinuePayment = () => {
    if (!foundOrder) return;
    setActionNotice(null);
    const mode = openMidtransSnapPopup(foundOrder.snapToken || '', foundOrder.snapRedirectUrl, {
      onSuccess: () => void handleSyncPayment(),
      onPending: () => void handleSyncPayment(),
      onClose: () => void handleSyncPayment(),
    });
    if (mode === 'redirect') {
      setActionNotice({
        variant: 'info',
        text: 'Halaman pembayaran Midtrans dibuka di tab baru. Setelah selesai membayar, kembali ke halaman ini dan klik "Periksa Status Pembayaran".',
      });
    } else if (mode === 'unavailable') {
      setActionNotice({
        variant: 'danger',
        text: 'Sesi pembayaran Midtrans tidak tersedia. Muat ulang halaman atau buat pesanan baru.',
      });
    }
  };

  const handleCancelOrder = async () => {
    if (!foundOrder || isCancelling) return;
    const emailToSend = cancelEmailInput.trim() || (!hasUserToken ? '' : foundOrder.userEmail);
    if (!hasUserToken && !emailToSend) {
      setActionNotice({ variant: 'warning', text: 'Masukkan alamat email pemesan untuk mengonfirmasi pembatalan pesanan.' });
      return;
    }
    setIsCancelling(true);
    setActionNotice(null);
    try {
      const res = await cancelOrderAPI(foundOrder.orderCode, emailToSend || undefined);
      if (res.success && res.data) {
        setFoundOrder(res.data);
        setShowCancelConfirm(false);
        setActionNotice({
          variant: 'info',
          text: res.message || 'Pesanan berhasil dibatalkan. Kuota tiket dan kursi telah dilepaskan.',
        });
      } else {
        setActionNotice({ variant: 'danger', text: res.message || 'Gagal membatalkan pesanan.' });
      }
    } catch {
      setActionNotice({ variant: 'danger', text: 'Gagal terhubung ke server untuk membatalkan pesanan.' });
    } finally {
      setIsCancelling(false);
    }
  };

  const handleResendETicket = async () => {
    if (!foundOrder || isResending) return;
    setIsResending(true);
    setActionNotice(null);
    try {
      const res = await resendETicketAPI(foundOrder.orderCode);
      if (res.success) {
        setActionNotice({ variant: 'success', text: res.message || 'E-Ticket berhasil dikirim ulang ke email Anda.' });
      } else {
        setActionNotice({ variant: 'danger', text: res.message || 'Gagal mengirim ulang E-Ticket.' });
      }
    } catch {
      setActionNotice({ variant: 'danger', text: 'Gagal terhubung ke server saat mengirim ulang E-Ticket.' });
    } finally {
      setIsResending(false);
    }
  };

  const handleWithdrawRefund = async () => {
    if (!foundOrder || isWithdrawingRefund) return;
    const emailToSend = cancelEmailInput.trim() || foundOrder.userEmail;
    setIsWithdrawingRefund(true);
    setActionNotice(null);
    try {
      const res = await withdrawRefundAPI(foundOrder.orderCode, emailToSend);
      if (res.success) {
        setShowWithdrawConfirm(false);
        await fetchTicketData(foundOrder.orderCode);
        setActionNotice({ variant: 'success', text: res.message || 'Pengajuan refund berhasil dibatalkan. Tiket kembali aktif.' });
      } else {
        setActionNotice({ variant: 'danger', text: res.message || 'Gagal membatalkan pengajuan refund.' });
      }
    } catch {
      setActionNotice({ variant: 'danger', text: 'Gagal terhubung ke server saat membatalkan pengajuan refund.' });
    } finally {
      setIsWithdrawingRefund(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F4F3EF] text-[#141413] flex flex-col items-center justify-center gap-4">
        <RefreshCw className="w-6 h-6 animate-spin text-[#141413]" aria-hidden="true" />
        <p className="text-xs font-mono tracking-widest uppercase text-[#52514D]">
          Memverifikasi E-Ticket &amp; Gate Data...
        </p>
      </div>
    );
  }

  if (errorMessage || !foundOrder) {
    return (
      <div className="min-h-screen bg-[#F4F3EF] text-[#141413] flex flex-col items-center justify-center px-6 text-center">
        <AlertCircle className="w-10 h-10 text-[#C81E1E] mb-4" strokeWidth={1.6} aria-hidden="true" />
        <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#141413] mb-2">E-Ticket Tidak Ditemukan</h1>
        <p className="text-sm text-[#52514D] mb-8 max-w-md leading-relaxed">
          {errorMessage || 'Kode pesanan tiket yang Anda cari tidak terdaftar atau telah kadaluarsa.'}
        </p>
        <a
          href="/redeem"
          className="min-h-[44px] text-xs font-bold uppercase tracking-wider text-[#141413] bg-[#D4FF2A] border border-[#141413] px-6 py-2.5 rounded-none hover:bg-[#C2EE1A] transition-colors inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
          <span>Kembali ke Portal Cek Tiket</span>
        </a>
      </div>
    );
  }

  const normStatus = String(foundOrder.status || '').toUpperCase();
  const isPendingPayment = normStatus === 'PENDING_PAYMENT';
  const isCheckedIn = normStatus === 'CHECKED_IN';
  const isRefundRequested = normStatus === 'REFUND_REQUESTED';
  const isRefunded =
    normStatus === 'REFUNDED' ||
    normStatus === 'CANCELLED' ||
    normStatus === 'EXPIRED' ||
    normStatus === 'FAILED';
  const isExpired = isConcertExpired(foundOrder);
  const isTicketExpired = isExpired && !isCheckedIn && !isPendingPayment;
  const isEventCancelled = foundOrder.eventStatus === 'CANCELLED';
  const canShowQRAndDownload = !isPendingPayment && !isRefunded && !isRefundRequested && !isEventCancelled;

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#141413] pb-24 md:pb-16 relative font-sans">
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-5 z-50 bg-white border border-[#141413] text-[#141413] px-4 py-3 rounded-none text-xs font-semibold flex items-center gap-2"
        >
          <Check className="w-4 h-4 text-[#156E3F]" strokeWidth={2} aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white border-b border-[#DFDDD6]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <a
            href="/redeem"
            className="min-h-[44px] inline-flex items-center gap-2 px-2 -ml-2 text-xs font-bold uppercase tracking-wider text-[#52514D] hover:text-[#141413] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#141413]" strokeWidth={1.8} aria-hidden="true" />
            <span>Cari Kode Lain</span>
          </a>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-none bg-[#D4FF2A] border border-[#141413]">
            <QrCode className="w-3.5 h-3.5 text-[#141413]" strokeWidth={2} aria-hidden="true" />
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#141413] uppercase">E-Ticket Pass</span>
          </div>
        </div>
      </header>

      <main className="max-w-[960px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="flex flex-col gap-6 sm:gap-8">
          {foundOrder.eventStatus === 'CANCELLED' && (
            <div
              role="alert"
              className="p-5 rounded-none border-2 border-[#C81E1E] bg-[#C81E1E]/10 text-[#141413] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="m-0 text-xs font-bold uppercase tracking-wider text-[#C81E1E]">
                  Konser Dibatalkan — Tiket Tidak Berlaku di Gate
                </p>
                <p className="m-0 text-xs text-[#141413]/85">
                  Penyelenggara telah membatalkan konser ini. Anda berhak mengajukan refund penuh tanpa batas waktu 24 jam.
                </p>
              </div>
              <a
                href={`/refund?orderCode=${encodeURIComponent(foundOrder.orderCode)}`}
                className="shrink-0 inline-flex items-center justify-center px-4 py-2.5 bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider rounded-none"
              >
                Klaim Refund Penuh
              </a>
            </div>
          )}

          {foundOrder.eventStatus === 'RESCHEDULED' && (
            <div
              role="status"
              className="p-4 rounded-none border border-[#8A5A00] bg-[#8A5A00]/10 text-[#141413] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <span>
                <strong>Perubahan Jadwal:</strong> Konser ini dijadwalkan ulang menjadi{' '}
                <strong>{foundOrder.date}</strong>. Tiket Anda tetap berlaku, atau Anda dapat mengajukan refund jika berhalangan hadir.
              </span>
              <a
                href={`/refund?orderCode=${encodeURIComponent(foundOrder.orderCode)}`}
                className="shrink-0 underline font-bold text-[#141413]"
              >
                Ajukan Refund
              </a>
            </div>
          )}

          <div className="p-5 rounded-none border border-[#DFDDD6] bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {isCheckedIn ? (
                <CheckCircle2 className="w-5 h-5 text-[#156E3F] shrink-0 mt-0.5" strokeWidth={1.8} aria-hidden="true" />
              ) : isPendingPayment ? (
                <AlertCircle className="w-5 h-5 text-[#8A5A00] shrink-0 mt-0.5" strokeWidth={1.8} aria-hidden="true" />
              ) : isTicketExpired ? (
                <AlertCircle className="w-5 h-5 text-[#8A5A00] shrink-0 mt-0.5" strokeWidth={1.8} aria-hidden="true" />
              ) : isRefunded ? (
                <AlertCircle className="w-5 h-5 text-[#C81E1E] shrink-0 mt-0.5" strokeWidth={1.8} aria-hidden="true" />
              ) : isRefundRequested ? (
                <AlertCircle className="w-5 h-5 text-[#8A5A00] shrink-0 mt-0.5" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-[#156E3F] shrink-0 mt-0.5" strokeWidth={1.8} aria-hidden="true" />
              )}
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#141413] font-bold m-0">
                  {isCheckedIn
                    ? 'TIKET SUDAH CHECKED-IN'
                    : isPendingPayment
                    ? 'MENUNGGU PEMBAYARAN MIDTRANS'
                    : isTicketExpired
                    ? 'TIKET KEDALUWARSA / KONSER TELAH BERAKHIR'
                    : isRefunded
                    ? 'TIKET DIBATALKAN / KEDALUWARSA / REFUND'
                    : isRefundRequested
                    ? 'TIKET DALAM PROSES REFUND'
                    : 'E-TICKET RESMI TERVERIFIKASI'}
                </p>
                <p className="text-xs text-[#52514D] mt-1 mb-0">
                  {isCheckedIn
                    ? 'Tiket telah dipindai di pintu masuk gate.'
                    : isPendingPayment
                    ? 'Pesanan ini belum dilunasi. Selesaikan pembayaran di Midtrans agar E-Ticket aktif untuk gate.'
                    : isTicketExpired
                    ? 'Pertunjukan konser telah selesai diselenggarakan.'
                    : isRefunded
                    ? 'Tiket ini tidak berlaku untuk masuk hall konser.'
                    : isRefundRequested
                    ? 'Tiket sedang dalam tinjauan pengajuan refund.'
                    : 'Siap digunakan untuk akses masuk hall konser.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span className="text-xs font-mono text-[#141413] bg-[#F4F3EF] border border-[#DFDDD6] px-3 py-2 rounded-none font-bold">
                {foundOrder.orderCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label="Salin kode pesanan"
                className="h-10 w-10 inline-flex items-center justify-center rounded-none border border-[#DFDDD6] bg-[#F4F3EF] text-[#141413] hover:border-[#141413] transition-colors"
              >
                {copied ? <Check size={15} className="text-[#156E3F]" aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {actionNotice && (
            <InfoAlert
              variant={actionNotice.variant}
              description={actionNotice.text}
            />
          )}

          {isPendingPayment && (
            <InfoAlert
              variant="warning"
              title="Pesanan Menunggu Pembayaran"
              description={
                <span>
                  Kursi dan kuota Anda ditahan sementara. Selesaikan pembayaran melalui Midtrans agar QR Code dan E-Ticket resmi dapat diterbitkan.
                  {foundOrder.paymentExpiredAt && (
                    <span className="block mt-1 font-mono text-[11px] font-bold">
                      Batas waktu: {new Date(foundOrder.paymentExpiredAt).toLocaleString('id-ID')}
                    </span>
                  )}
                </span>
              }
              action={
                <div className="flex flex-wrap gap-2">
                  {(foundOrder.snapToken || foundOrder.snapRedirectUrl) && (
                    <button
                      type="button"
                      onClick={handleContinuePayment}
                      disabled={isSyncing || isCancelling}
                      className="min-h-[42px] px-4 py-2 bg-[#141413] text-[#D4FF2A] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center gap-1.5 hover:bg-[#2A2A27] disabled:opacity-40"
                    >
                      <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Lanjutkan Pembayaran</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSyncPayment}
                    disabled={isSyncing || isCancelling}
                    className="min-h-[42px] px-4 py-2 bg-[#D4FF2A] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center gap-1.5 hover:bg-[#C2EE1A] disabled:opacity-40"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{isSyncing ? 'Memeriksa...' : 'Periksa Status'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCancelConfirm((prev) => !prev)}
                    disabled={isSyncing || isCancelling}
                    className="min-h-[42px] px-4 py-2 bg-white text-[#C81E1E] border border-[#C81E1E] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center gap-1.5 hover:bg-[#C81E1E]/10 disabled:opacity-40"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Batalkan Pesanan</span>
                  </button>
                </div>
              }
            />
          )}

          {isPendingPayment && showCancelConfirm && (
            <div className="p-5 bg-white border-2 border-[#C81E1E] rounded-none space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#C81E1E] m-0">
                Konfirmasi Pembatalan Pesanan {foundOrder.orderCode}
              </p>
              <p className="text-xs text-[#52514D] m-0 leading-relaxed">
                Pesanan yang dibatalkan tidak dapat diaktifkan kembali. Kursi dan kode promo akan langsung dilepaskan agar dapat digunakan kembali.
              </p>
              {!hasUserToken && (
                <div>
                  <label htmlFor="ticket-cancel-email" className="block text-[11px] font-bold uppercase tracking-wider text-[#141413] mb-1">
                    Konfirmasi Email Pemesan
                  </label>
                  <input
                    id="ticket-cancel-email"
                    type="email"
                    value={cancelEmailInput}
                    onChange={(e) => setCancelEmailInput(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full sm:max-w-sm min-h-[42px] px-3 py-2 bg-[#F4F3EF] border border-[#141413] text-xs text-[#141413] rounded-none"
                  />
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCancelOrder}
                  disabled={isCancelling}
                  className="min-h-[40px] px-4 py-2 bg-[#C81E1E] text-white border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none disabled:opacity-40"
                >
                  {isCancelling ? 'Membatalkan...' : 'Ya, Batalkan Pesanan'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCancelConfirm(false)}
                  disabled={isCancelling}
                  className="min-h-[40px] px-4 py-2 bg-[#F4F3EF] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none"
                >
                  Kembali
                </button>
              </div>
            </div>
          )}

          {isRefundRequested && (
            <InfoAlert
              variant="warning"
              title="Pengajuan Refund Sedang Diproses"
              description="Selama pengajuan refund ditinjau tim kami, QR Code tiket dinonaktifkan sementara. Anda dapat membatalkan pengajuan jika berubah pikiran."
              action={
                hasUserToken ? (
                  showWithdrawConfirm ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleWithdrawRefund}
                        disabled={isWithdrawingRefund}
                        className="min-h-[44px] px-4 py-2 bg-[#C81E1E] text-white border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none disabled:opacity-40"
                      >
                        {isWithdrawingRefund ? 'Memproses...' : 'Ya, Batalkan Refund'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowWithdrawConfirm(false)}
                        disabled={isWithdrawingRefund}
                        className="min-h-[44px] px-4 py-2 bg-white text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none"
                      >
                        Kembali
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowWithdrawConfirm(true)}
                      disabled={isWithdrawingRefund}
                      className="min-h-[40px] px-4 py-2 bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider rounded-none disabled:opacity-40"
                    >
                      Batalkan Pengajuan Refund
                    </button>
                  )
                ) : (
                  <a
                    href={`/refund?orderCode=${encodeURIComponent(foundOrder.orderCode)}`}
                    className="min-h-[40px] px-4 py-2 bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center"
                  >
                    Cek Status Refund
                  </a>
                )
              }
            />
          )}

          {isRefunded && !isEventCancelled && (
            <InfoAlert
              variant="danger"
              title={`Tiket Tidak Berlaku (${normStatus})`}
              description="Pesanan ini telah dibatalkan, kedaluwarsa, atau selesai direfund. QR Code dan pencetakan pass telah dinonaktifkan."
              action={
                <a
                  href="/events"
                  className="min-h-[40px] px-4 py-2 bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center"
                >
                  Lihat Jadwal Konser Lain
                </a>
              }
            />
          )}

          {canShowQRAndDownload && !isCheckedIn && !isTicketExpired && (
            <InfoAlert
              variant="info"
              title="Panduan Masuk Gate Venue"
              description="Hadir minimal 30 menit sebelum waktu Open Gate. Siapkan QR Code di bawah atau unduh salinan PDF/PNG agar tetap bisa dipindai saat sinyal seluler lemah."
              action={
                hasUserToken ? (
                  <button
                    type="button"
                    onClick={handleResendETicket}
                    disabled={isResending}
                    className="min-h-[40px] px-3.5 py-2 bg-white border border-[#141413] text-[#141413] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center gap-1.5 hover:bg-[#EAE8E1] disabled:opacity-40"
                  >
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isResending ? 'Mengirim...' : 'Kirim Ulang ke Email'}</span>
                  </button>
                ) : undefined
              }
            />
          )}

          <TicketPassSwitcher tickets={tickets} activeTab={activeTab} onChangeTab={setActiveTab} />

          <div className="rounded-none border border-[#141413] bg-white overflow-hidden">
            <div className="h-2 w-full bg-[#D4FF2A] border-b border-[#141413]" />
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#DFDDD6]">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="px-2.5 py-1 bg-[#141413] text-[10px] font-bold text-[#D4FF2A] uppercase tracking-[0.14em]">
                      {activeTicket && tickets.length > 1
                        ? `Pass Tiket ${activeTab + 1} dari ${tickets.length}`
                        : 'Konser Simfoni Resmi'}
                    </span>
                    <span className="text-xs font-mono text-[#6E6D68]">
                      ID: {foundOrder.id.slice(0, 8)}
                    </span>
                  </div>

                  <div>
                    <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-[-0.035em] text-[#141413] leading-[1.02] m-0">
                      {foundOrder.eventTitle}
                    </h1>
                    <p className="text-sm text-[#52514D] mt-1 mb-0">{foundOrder.artist}</p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-[#DFDDD6] text-xs">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6D68] block">Jadwal</span>
                      <span className="text-[#141413] font-bold block mt-0.5">{foundOrder.date}</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6D68] block">Open Gate</span>
                      <span className="text-[#141413] font-bold block mt-0.5">{foundOrder.openGate || 'Sesuai Jadwal Venue'}</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6D68] block">Kategori</span>
                      <span className="text-[#141413] font-bold block mt-0.5">{foundOrder.categoryName}</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6D68] block">Nomor Kursi</span>
                      <span className="text-[#141413] bg-[#D4FF2A] px-2 py-0.5 font-mono font-bold inline-block mt-0.5">
                        {activeTicket?.seatCode || foundOrder.seatNumbers || 'Sesuai Kategori'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6D68] block">Jumlah Tiket</span>
                      <span className="text-[#141413] font-bold block mt-0.5">{foundOrder.quantity}x Kursi</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6D68] block">Pemegang Tiket</span>
                      <span className="text-[#141413] font-bold block mt-0.5">
                        {activeTicket?.attendeeName || foundOrder.userName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6D68] block">Venue &amp; Lokasi</span>
                      <span className="text-[#141413] font-bold block mt-0.5 truncate">{foundOrder.venue}</span>
                    </div>
                  </div>
                </div>

                {canShowQRAndDownload ? (
                  <div className="pt-8 flex flex-col sm:flex-row sm:items-center gap-3">
                    <button
                      type="button"
                      onClick={handleDownloadPDF}
                      disabled={isDownloading}
                      className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-none bg-[#D4FF2A] border border-[#141413] text-[#141413] font-bold text-xs uppercase tracking-wider hover:bg-[#C2EE1A] transition-colors disabled:opacity-50"
                    >
                      <Download size={15} aria-hidden="true" />
                      <span>{tickets.length > 1 ? `Cetak ${tickets.length} Tiket (PDF)` : 'Cetak PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadImage}
                      disabled={isDownloading}
                      className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-none bg-[#141413] text-[#F4F3EF] font-bold text-xs uppercase tracking-wider hover:bg-[#2A2A28] transition-colors disabled:opacity-50"
                    >
                      <Download size={15} aria-hidden="true" />
                      <span>{activeTicket?.seatCode ? `Simpan PNG (${activeTicket.seatCode})` : 'Simpan PNG'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="pt-6 border-t border-[#DFDDD6] mt-6">
                    <p className="text-xs text-[#52514D] m-0 leading-relaxed">
                      Unduhan E-Ticket (PDF/PNG) hanya tersedia untuk tiket dengan status aktif dan lunas.
                    </p>
                  </div>
                )}
              </div>

              <div
                className={`lg:col-span-4 p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 bg-[#F4F3EF] transition-opacity ${
                  isTicketExpired ? 'opacity-70' : ''
                }`}
              >
                {canShowQRAndDownload ? (
                  <>
                    <div className="p-3 bg-white border border-[#141413] rounded-none inline-block relative">
                      <QRCodeCanvas
                        value={activeTicket?.qrCode || foundOrder.qrCode || foundOrder.orderCode}
                        size={164}
                        level="H"
                        bgColor="#FFFFFF"
                        fgColor="#141413"
                      />
                      {isTicketExpired && (
                        <div className="absolute inset-0 flex items-center justify-center bg-[#141413]/80 rounded-none">
                          <span className="bg-[#C81E1E] px-3 py-1.5 text-xs font-mono font-bold tracking-widest text-white uppercase">
                            EXPIRED
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="text-center">
                      <span className="text-[11px] font-mono uppercase tracking-widest text-[#6E6D68] block">
                        {activeTicket?.seatCode ? `Kode Pass Kursi ${activeTicket.seatCode}` : 'Kode Scanner Gate'}
                      </span>
                      <span className="text-sm font-mono font-bold text-[#141413] tracking-wider block mt-1 break-all">
                        {activeTicket?.seatCode ? `${foundOrder.orderCode}-${activeTicket.seatCode}` : foundOrder.orderCode}
                      </span>
                      <p className="text-xs text-[#52514D] mt-2 max-w-[220px] leading-relaxed">
                        {isTicketExpired
                          ? 'Acara konser telah berakhir. Tiket ini tidak lagi dapat digunakan.'
                          : activeTicket && tickets.length > 1
                          ? 'QR Code ini dapat dipindai mandiri untuk kursi ini jika pengunjung datang terpisah.'
                          : 'Tunjukkan QR Code ini di gerbang masuk venue saat Open Gate.'}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="p-6 bg-white border border-dashed border-[#141413] rounded-none flex flex-col items-center gap-3 max-w-[240px]">
                    <Lock className="w-8 h-8 text-[#6E6D68]" strokeWidth={1.6} aria-hidden="true" />
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#141413]">
                      {isPendingPayment ? 'QR Terkunci (Belum Lunas)' : 'QR Tidak Berlaku'}
                    </span>
                    <p className="text-xs text-[#52514D] m-0 leading-relaxed">
                      {isPendingPayment
                        ? 'QR Code gate akan terbit otomatis setelah pembayaran Midtrans Anda terverifikasi.'
                        : 'Tiket berstatus non-aktif tidak dapat dipindai di gerbang venue.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TicketDetailPage;
