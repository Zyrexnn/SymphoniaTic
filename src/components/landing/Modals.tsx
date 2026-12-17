import React, { useState, useEffect, useId, useMemo } from 'react';
import {
  X,
  CheckCircle2,
  QrCode,
  Ticket,
  Download,
  Copy,
  Check,
  Mail,
  Loader2,
  AlertCircle,
  Search,
  Calendar,
  MapPin,
  Clock,
  ExternalLink,
  Tag,
  LogIn,
  CreditCard,
  Building2,
  Smartphone,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  formatIDR,
  createOrderAPI,
  syncOrderPaymentAPI,
  simulateSandboxPaymentAPI,
  cancelOrderAPI,
  lookupTicketAPI,
  getEventSeatsAPI,
  getUserOrdersAPI,
  validatePromoAPI,
  fetchActivePromosAPI,
  savePendingBookingDraft,
  readPendingBookingDraft,
  clearPendingBookingDraft,
  PAYMENT_METHODS,
  isEWalletPaymentMethod,
  formatPaymentMethodLabel,
  maskPaymentAccount,
} from './data';
import type { EventItem, TicketCategory, OrderRecord, SeatItem, ValidatePromoResult, PromotionItem, PaymentMethodCode } from './data';
import { openMidtransSnapPopup, hideMidtransSnapPopup, canUseSandboxSimulation } from '@/lib/midtrans';
import { isPendingPaymentStatus, isExpiredOrCancelledStatus } from '@/lib/paymentUtils';
import { useAuth } from '@/context/AuthContext';
import { resolveOrderTickets, downloadOrderPNG, downloadOrderPDF } from '@/lib/ticketCanvas';
import { countActiveEventTickets, computeCheckoutQuota } from '@/lib/checkoutQuota';
import { FullscreenWorkspace } from '@/components/ui/fullscreen-sheet';
import { TextInputField, fieldInputLight } from '@/components/ui/form-controls';
import { TicketPassSwitcher } from '@/components/ui/TicketPassSwitcher';
import { InfoAlert } from '@/components/ui/InfoAlert';
import { SeatingPlanVisualizer, getCategoryTierMap, pickBestAdjacentSeats } from './SeatingPlanVisualizer';

interface BookingProps {
  event: EventItem;
  initialCategory: TicketCategory;
  initialQuantity?: number;
  onClose: () => void;
  onSubmit: (order: OrderRecord) => void;
}

export const BookingModal: React.FC<BookingProps> = ({
  event,
  initialCategory,
  initialQuantity = 1,
  onClose,
  onSubmit,
}) => {
  const { user, updateUser } = useAuth();
  const formId = useId();
  const [initialDraft] = useState(() => readPendingBookingDraft(String(event.id)));
  const [selectedCat, setSelectedCat] = useState<TicketCategory>(() => {
    if (initialDraft?.categoryId) {
      const draftedCat = event.categories.find((c) => c.id === initialDraft.categoryId);
      if (draftedCat) {
        const draftedRem = typeof draftedCat.remainingQuota === 'number' ? draftedCat.remainingQuota : draftedCat.quota;
        if (draftedRem > 0) return draftedCat;
      }
    }
    const initRem = typeof initialCategory.remainingQuota === 'number' ? initialCategory.remainingQuota : initialCategory.quota;
    if (initRem > 0) return initialCategory;
    const firstAvailable = event.categories.find((c) => {
      const rem = typeof c.remainingQuota === 'number' ? c.remainingQuota : c.quota;
      return rem > 0;
    });
    return firstAvailable || initialCategory;
  });
  const [quantity, setQuantity] = useState(() => initialDraft?.quantity || initialQuantity);
  const [userName, setUserName] = useState(user?.name || '');
  const [userEmail, setUserEmail] = useState(user?.email || '');
  const [attendeeNames, setAttendeeNames] = useState<string[]>(() => initialDraft?.attendeeNames || []);
  const [alreadyPurchasedForEvent, setAlreadyPurchasedForEvent] = useState(0);
  const [eventSeats, setEventSeats] = useState<SeatItem[]>([]);
  const [seatsLoading, setSeatsLoading] = useState(true);
  const [seatsError, setSeatsError] = useState('');
  const [selectedSeats, setSelectedSeats] = useState<string[]>(() => initialDraft?.selectedSeats || []);
  const [promoCodeInput, setPromoCodeInput] = useState(() => initialDraft?.promoCodeInput || '');
  const [appliedPromo, setAppliedPromo] = useState<ValidatePromoResult | null>(null);
  const [activePromos, setActivePromos] = useState<PromotionItem[]>([]);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSyncingPayment, setIsSyncingPayment] = useState(false);
  const [isCancellingOrder, setIsCancellingOrder] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [confirmCheckoutOpen, setConfirmCheckoutOpen] = useState(false);
  const [issuedPreviewOrder, setIssuedPreviewOrder] = useState<OrderRecord | null>(null);
  const [hasAutoSyncedTimeout, setHasAutoSyncedTimeout] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentInfoMessage, setPaymentInfoMessage] = useState<string | null>(null);
  const [paymentStep, setPaymentStep] = useState<'form' | 'payment'>('form');
  const [pendingOrder, setPendingOrder] = useState<OrderRecord | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethodCode>('BCA_VA');
  const [ewalletPhone, setEwalletPhone] = useState(user?.phone || '');
  const [countdownSeconds, setCountdownSeconds] = useState(900);
  const [copiedField, setCopiedField] = useState<'orderCode' | 'amount' | null>(null);

  useEffect(() => {
    if (user?.phone && !ewalletPhone) {
      setEwalletPhone(user.phone);
    }
  }, [user?.phone]);

  useEffect(() => {
    if (paymentStep !== 'payment') return;
    const timer = window.setInterval(() => {
      setCountdownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [paymentStep]);

  useEffect(() => {
    if (
      paymentStep === 'payment' &&
      pendingOrder &&
      countdownSeconds === 0 &&
      !hasAutoSyncedTimeout &&
      String(pendingOrder.status).toUpperCase() === 'PENDING_PAYMENT'
    ) {
      setHasAutoSyncedTimeout(true);
      void handleSyncPendingPayment(pendingOrder);
    }
  }, [paymentStep, pendingOrder, countdownSeconds, hasAutoSyncedTimeout]);

  useEffect(() => {
    if (initialDraft) {
      clearPendingBookingDraft();
    }
  }, [initialDraft]);

  useEffect(() => {
    let mounted = true;
    fetchActivePromosAPI()
      .then((list) => {
        if (mounted) setActivePromos(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const loadEventSeats = async () => {
    setSeatsLoading(true);
    setSeatsError('');
    try {
      const res = await getEventSeatsAPI(String(event.id));
      if (res.success && Array.isArray(res.data)) {
        setEventSeats(res.data);
      } else {
        setSeatsError(res.message || 'Gagal memuat ketersediaan nomor kursi.');
      }
    } catch {
      setSeatsError('Gagal terhubung ke server untuk memuat denah kursi.');
    } finally {
      setSeatsLoading(false);
    }
  };

  useEffect(() => {
    loadEventSeats();
  }, [event.id]);

  // Sinkronkan pilihan kursi saat data kursi dari server dimuat, kategori berganti, atau jumlah tiket berubah
  useEffect(() => {
    if (eventSeats.length === 0) return;

    const validInCat = new Set(
      eventSeats
        .filter((s) => s.categoryId === selectedCat.id && s.status === 'AVAILABLE')
        .map((s) => s.seatCode)
    );
    const kept = selectedSeats.filter((code) => validInCat.has(code));

    if (kept.length === quantity) {
      if (kept.length !== selectedSeats.length) {
        setSelectedSeats(kept);
      }
      return;
    }

    if (kept.length > quantity) {
      setSelectedSeats(kept.slice(0, quantity));
      return;
    }

    const needed = quantity - kept.length;
    const extraPool = eventSeats.filter((s) => !kept.includes(s.seatCode));
    const additions = pickBestAdjacentSeats(extraPool, selectedCat.id, needed);
    setSelectedSeats([...kept, ...additions]);
  }, [eventSeats, selectedCat.id, quantity]);

  useEffect(() => {
    if (user) {
      if (user.name) setUserName(user.name);
      if (user.email) setUserEmail(user.email);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user || !event?.id) {
      setAlreadyPurchasedForEvent(0);
      return;
    }
    getUserOrdersAPI()
      .then((res) => {
        if (!active) return;
        if (res?.success && Array.isArray(res.data)) {
          setAlreadyPurchasedForEvent(countActiveEventTickets(res.data, String(event.id)));
        } else {
          setAlreadyPurchasedForEvent(0);
        }
      })
      .catch(() => {
        if (active) setAlreadyPurchasedForEvent(0);
      });
    return () => {
      active = false;
    };
  }, [user, event?.id]);

  useEffect(() => {
    setAttendeeNames((prev) =>
      Array.from({ length: quantity }, (_, i) => prev[i] ?? (i === 0 ? userName : ''))
    );
  }, [quantity]);

  useEffect(() => {
    if (userName) {
      setAttendeeNames((prev) => {
        if (prev.length === 0) return [userName];
        if (!prev[0]?.trim()) {
          const next = [...prev];
          next[0] = userName;
          return next;
        }
        return prev;
      });
    }
  }, [userName]);

  const getRemainingQuota = (cat: TicketCategory) => {
    if (typeof cat.remainingQuota === 'number') return cat.remainingQuota;
    if (typeof cat.quota === 'number') return cat.quota;
    return 0;
  };

  const selectedRemaining = getRemainingQuota(selectedCat);
  const isSelectedSoldOut = selectedRemaining <= 0;
  const {
    userMaxLimit,
    remainingAccountAllowance,
    maxAllowedTickets,
    isAccountLimitReached,
  } = computeCheckoutQuota({
    isAuthenticated: !!user,
    alreadyPurchased: alreadyPurchasedForEvent,
    categoryRemaining: selectedRemaining,
  });

  useEffect(() => {
    if (maxAllowedTickets > 0 && quantity > maxAllowedTickets) {
      setQuantity(maxAllowedTickets);
    }
  }, [maxAllowedTickets, quantity]);

  const rawSubtotal = selectedCat.price * quantity;

  const applyPromoCode = async (codeToApply: string, targetSubtotal: number) => {
    const cleanCode = codeToApply.trim().toUpperCase();
    if (!cleanCode) {
      setPromoError('Masukkan kode promo terlebih dahulu.');
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    try {
      const res = await validatePromoAPI(cleanCode, targetSubtotal);
      if (res.success && res.data?.valid) {
        setAppliedPromo(res.data);
        setPromoCodeInput(res.data.code);
      } else {
        setAppliedPromo(null);
        setPromoError(res.message || 'Kode promo tidak berlaku untuk transaksi ini.');
      }
    } catch {
      setPromoError('Gagal memvalidasi kode promo. Periksa koneksi Anda.');
    } finally {
      setPromoLoading(false);
    }
  };

  useEffect(() => {
    if (user && initialDraft?.promoCodeInput?.trim()) {
      applyPromoCode(initialDraft.promoCodeInput, rawSubtotal);
    }
  }, [user]);

  useEffect(() => {
    if (!appliedPromo) return;
    let active = true;
    validatePromoAPI(appliedPromo.code, rawSubtotal)
      .then((res) => {
        if (!active) return;
        if (res.success && res.data?.valid) {
          setAppliedPromo(res.data);
          setPromoError(null);
        } else {
          setAppliedPromo(null);
          setPromoError(res.message || 'Syarat promo tidak terpenuhi setelah perubahan pesanan.');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedCat.id, quantity]);

  const handleSaveDraftAndLogin = () => {
    savePendingBookingDraft({
      eventId: String(event.id),
      categoryId: selectedCat.id,
      quantity,
      selectedSeats,
      attendeeNames,
      promoCodeInput: promoCodeInput.trim(),
    });
    const currentPath =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : '/';
    window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
  };

  const normalizedEwalletDigits = ewalletPhone.replace(/\D/g, '');
  const isSelectedEWallet = isEWalletPaymentMethod(selectedPaymentMethod);
  const selectedPaymentOption =
    PAYMENT_METHODS.find((m) => m.code === selectedPaymentMethod) || PAYMENT_METHODS[0];

  const finalizeIssuedOrder = (issuedOrder: OrderRecord) => {
    hideMidtransSnapPopup();
    if (user && isEWalletPaymentMethod(issuedOrder.paymentMethod) && issuedOrder.paymentAccount) {
      updateUser({
        ...user,
        defaultRefundBank: formatPaymentMethodLabel(issuedOrder.paymentMethod),
        defaultRefundAccount: issuedOrder.paymentAccount,
        defaultRefundHolder: issuedOrder.paymentAccountHolder || userName.trim(),
      });
    }
    clearPendingBookingDraft();
    setConfirmCheckoutOpen(false);
    setIssuedPreviewOrder({
      ...issuedOrder,
      openGate: issuedOrder.openGate || event.openGate,
      eventTime: issuedOrder.eventTime || event.time,
    });
  };

  const handleOpenIssuedTicket = () => {
    if (!issuedPreviewOrder) return;
    onSubmit(issuedPreviewOrder);
  };

  const handleSyncPendingPayment = async (targetOrder?: OrderRecord | null) => {
    const activeOrder = targetOrder || pendingOrder;
    if (!activeOrder || isSyncingPayment) return;
    setIsSyncingPayment(true);
    setErrorMessage(null);
    setPaymentInfoMessage(null);
    try {
      const syncRes = await syncOrderPaymentAPI(activeOrder.orderCode);
      if (syncRes.success && syncRes.data) {
        const updated: OrderRecord = syncRes.data;
        setPendingOrder(updated);
        const normalized = String(updated.status || '').toUpperCase();
        if (normalized === 'ISSUED' || normalized === 'VERIFIED' || normalized === 'REMINDED') {
          finalizeIssuedOrder(updated);
          return;
        }
        if (normalized === 'EXPIRED' || normalized === 'CANCELLED' || normalized === 'FAILED') {
          setErrorMessage(
            syncRes.message || 'Pembayaran telah kedaluwarsa atau dibatalkan. Kuota dan kursi telah dilepaskan.'
          );
          loadEventSeats();
          return;
        }
        setPaymentInfoMessage(
          syncRes.message || 'Pembayaran masih menunggu penyelesaian di Midtrans. Silakan selesaikan transaksi lalu periksa kembali.'
        );
      } else {
        setErrorMessage(syncRes.message || 'Gagal memeriksa status pembayaran ke server.');
      }
    } catch {
      setErrorMessage('Gagal terhubung ke server untuk memeriksa status pembayaran.');
    } finally {
      setIsSyncingPayment(false);
    }
  };

  const handleCancelPendingOrder = async () => {
    if (!pendingOrder || isCancellingOrder) return;
    setIsCancellingOrder(true);
    setErrorMessage(null);
    setPaymentInfoMessage(null);
    hideMidtransSnapPopup();
    try {
      const cancelRes = await cancelOrderAPI(pendingOrder.orderCode, pendingOrder.userEmail || userEmail.trim());
      if (cancelRes.success && cancelRes.data) {
        setPendingOrder(cancelRes.data);
        setConfirmCancelOpen(false);
        setPaymentInfoMessage(
          cancelRes.message || 'Pesanan berhasil dibatalkan. Kuota tiket dan kursi telah dilepaskan.'
        );
        loadEventSeats();
      } else {
        setErrorMessage(cancelRes.message || 'Gagal membatalkan pesanan.');
      }
    } catch {
      setErrorMessage('Gagal terhubung ke server untuk membatalkan pesanan.');
    } finally {
      setIsCancellingOrder(false);
    }
  };

  const handleResetForNewOrder = () => {
    hideMidtransSnapPopup();
    setPaymentStep('form');
    setPendingOrder(null);
    setConfirmCancelOpen(false);
    setHasAutoSyncedTimeout(false);
    setErrorMessage(null);
    setPaymentInfoMessage(null);
    setSelectedSeats([]);
    loadEventSeats();
  };

  const handleSandboxSimulate = async (action: 'settlement' | 'expire') => {
    if (!pendingOrder || isSyncingPayment) return;
    setIsSyncingPayment(true);
    setErrorMessage(null);
    setPaymentInfoMessage(null);
    hideMidtransSnapPopup();
    try {
      const simRes = await simulateSandboxPaymentAPI(pendingOrder.orderCode, action);
      if (simRes.success && simRes.data) {
        const updated: OrderRecord = simRes.data;
        setPendingOrder(updated);
        const normalized = String(updated.status || '').toUpperCase();
        if (normalized === 'ISSUED') {
          finalizeIssuedOrder(updated);
          return;
        }
        setErrorMessage(simRes.message || 'Simulasi selesai: pesanan kedaluwarsa dan kursi telah dilepaskan.');
        loadEventSeats();
      } else {
        setErrorMessage(simRes.message || 'Gagal menjalankan simulasi pembayaran sandbox.');
      }
    } catch {
      setErrorMessage('Gagal terhubung ke server untuk simulasi sandbox.');
    } finally {
      setIsSyncingPayment(false);
    }
  };

  const launchMidtransSnap = (orderData: OrderRecord) => {
    setErrorMessage(null);
    setPaymentInfoMessage(null);
    const mode = openMidtransSnapPopup(orderData.snapToken || '', orderData.snapRedirectUrl, {
      onSuccess: () => {
        setPaymentInfoMessage('Pembayaran diterima Midtrans. Memverifikasi status resmi ke server...');
        void handleSyncPendingPayment(orderData);
      },
      onPending: () => {
        setPaymentInfoMessage(
          'Instruksi pembayaran telah dibuat di Midtrans. Setelah Anda menyelesaikan pembayaran, klik "Periksa Status Pembayaran".'
        );
        void handleSyncPendingPayment(orderData);
      },
      onError: () => {
        setErrorMessage('Terjadi kesalahan saat memproses pembayaran di Midtrans. Anda dapat membuka ulang halaman pembayaran.');
      },
      onClose: () => {
        setPaymentInfoMessage(
          'Popup Midtrans ditutup sebelum konfirmasi selesai. Klik "Buka Halaman Pembayaran Midtrans" untuk melanjutkan atau "Periksa Status Pembayaran" jika sudah membayar.'
        );
      },
    });

    if (mode === 'redirect') {
      setPaymentInfoMessage(
        'Halaman pembayaran Midtrans dibuka di tab baru. Setelah selesai membayar, kembali ke halaman ini dan klik "Periksa Status Pembayaran".'
      );
    } else if (mode === 'unavailable') {
      setErrorMessage('Sesi pembayaran Midtrans tidak tersedia. Silakan muat ulang halaman atau coba buat pesanan baru.');
    }
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);
    setPaymentInfoMessage(null);

    if (event.isClosed) {
      setErrorMessage('Penjualan tiket untuk pertunjukan ini telah ditutup.');
      return;
    }
    if (isAccountLimitReached) {
      setErrorMessage(
        `Anda sudah memiliki ${alreadyPurchasedForEvent} tiket aktif untuk konser ini. Batas maksimal pembelian adalah ${userMaxLimit} tiket per akun.`
      );
      return;
    }
    if (isSelectedSoldOut || maxAllowedTickets <= 0) {
      setErrorMessage('Kuota kategori tiket ini telah habis. Silakan pilih kategori lain.');
      return;
    }
    if (!userName.trim() || !userEmail.trim() || !selectedCat) {
      setErrorMessage('Mohon lengkapi nama dan email pemesan.');
      return;
    }
    if (eventSeats.length > 0 && selectedSeats.length !== quantity) {
      setErrorMessage(`Silakan pilih tepat ${quantity} nomor kursi pada denah sebelum melanjutkan.`);
      return;
    }
    if (isSelectedEWallet && (normalizedEwalletDigits.length < 9 || normalizedEwalletDigits.length > 15)) {
      setErrorMessage(`Masukkan nomor HP ${selectedPaymentOption.label} yang valid (9 hingga 15 digit angka).`);
      return;
    }

    setConfirmCheckoutOpen(true);
  };

  const executeCreateOrder = async () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    setPaymentInfoMessage(null);
    setIsSubmitting(true);
    try {
      const resolvedAttendees =
        quantity > 1
          ? Array.from({ length: quantity }, (_, i) => (attendeeNames[i] || '').trim() || userName.trim())
          : undefined;
      const res = await createOrderAPI({
        eventId: String(event.id),
        ticketCategoryId: selectedCat.id,
        quantity,
        userName: userName.trim(),
        userEmail: userEmail.trim(),
        promoCode: appliedPromo ? appliedPromo.code : undefined,
        seatNumbers: selectedSeats.length > 0 ? selectedSeats : undefined,
        attendeeNames: resolvedAttendees,
        paymentMethod: selectedPaymentMethod,
        paymentAccount: isSelectedEWallet ? normalizedEwalletDigits : '',
        paymentAccountHolder: userName.trim(),
      });

      if (res.success && res.data) {
        const createdOrder: OrderRecord = res.data;
        clearPendingBookingDraft();
        setConfirmCheckoutOpen(false);

        if (String(createdOrder.status || '').toUpperCase() === 'ISSUED') {
          finalizeIssuedOrder(createdOrder);
          return;
        }

        setPendingOrder(createdOrder);
        if (createdOrder.paymentExpiredAt) {
          const remainingSec = Math.max(
            0,
            Math.floor((new Date(createdOrder.paymentExpiredAt).getTime() - Date.now()) / 1000)
          );
          setCountdownSeconds(remainingSec > 0 ? remainingSec : 900);
        } else {
          setCountdownSeconds(900);
        }
        setPaymentStep('payment');
        launchMidtransSnap(createdOrder);
      } else {
        setConfirmCheckoutOpen(false);
        setErrorMessage(res.message || 'Gagal memproses pesanan tiket.');
        loadEventSeats();
      }
    } catch {
      setConfirmCheckoutOpen(false);
      setErrorMessage('Gagal terhubung ke server backend.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyPaymentText = (text: string, field: 'orderCode' | 'amount') => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 2000);
  };

  const formattedCountdown = `${String(Math.floor(countdownSeconds / 60)).padStart(2, '0')}:${String(
    countdownSeconds % 60
  ).padStart(2, '0')}`;

  const discountAmount = appliedPromo?.discountAmount ?? 0;
  const totalPrice = Math.max(0, rawSubtotal - discountAmount);
  const tierMap = useMemo(() => getCategoryTierMap(event.categories || []), [event.categories]);
  const selectedTierMeta = tierMap.get(selectedCat.id);
  const seatsReady = eventSeats.length === 0 || selectedSeats.length === quantity;
  const ewalletReady = !isSelectedEWallet || (normalizedEwalletDigits.length >= 9 && normalizedEwalletDigits.length <= 15);
  const canSubmit =
    !isSubmitting &&
    !isSelectedSoldOut &&
    maxAllowedTickets > 0 &&
    seatsReady &&
    ewalletReady &&
    userName.trim().length > 0 &&
    userEmail.trim().length > 0;

  return (
    <FullscreenWorkspace
      isOpen={true}
      onClose={() => {
        if (confirmCheckoutOpen) {
          if (!isSubmitting) setConfirmCheckoutOpen(false);
          return;
        }
        hideMidtransSnapPopup();
        onClose();
      }}
      theme="light"
      eyebrow={
        issuedPreviewOrder
          ? 'Konfirmasi Pembayaran'
          : paymentStep === 'payment'
          ? 'Pembayaran Midtrans Snap'
          : 'Reservasi Tiket Resmi'
      }
      title={event.title}
      subtitle={`${event.artist} · ${event.venue}`}
      maxWidthClass="max-w-6xl"
      backLabel={issuedPreviewOrder || paymentStep === 'payment' ? 'Tutup' : 'Kembali'}
      footer={
        !event.isClosed && !issuedPreviewOrder ? (
          <div className="lg:hidden flex items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="text-xs text-[#52514D] block truncate">
                {paymentStep === 'payment' && pendingOrder
                  ? `Order ${pendingOrder.orderCode}`
                  : `${quantity}x ${selectedCat.name}${selectedSeats.length > 0 ? ` (${selectedSeats.join(', ')})` : ''}`}
              </span>
              <span className="text-lg font-extrabold text-[#141413] tabular-nums block truncate">
                {formatIDR(pendingOrder ? pendingOrder.totalPrice : totalPrice)}
              </span>
            </div>
            {paymentStep === 'form' ? (
              <button
                type="submit"
                form={formId}
                disabled={!canSubmit}
                className="min-h-[48px] shrink-0 rounded-none bg-[#D4FF2A] text-[#141413] border border-[#141413] font-bold hover:bg-[#C2EE1A] disabled:opacity-40 transition-colors px-5 py-3 text-xs uppercase tracking-wider flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Menyiapkan...</span>
                  </>
                ) : (
                  <>
                    <span>Lanjut Bayar</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSyncPendingPayment(pendingOrder)}
                disabled={isSyncingPayment || !pendingOrder}
                className="min-h-[48px] shrink-0 rounded-none bg-[#D4FF2A] text-[#141413] border border-[#141413] font-bold hover:bg-[#C2EE1A] disabled:opacity-40 transition-colors px-5 py-3 text-xs uppercase tracking-wider flex items-center justify-center gap-2"
              >
                {isSyncingPayment ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memeriksa...</span>
                  </>
                ) : (
                  <span>Periksa Status</span>
                )}
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      {event.isClosed ? (
        <div className="max-w-xl mx-auto rounded-none border border-[#DFDDD6] bg-white p-6 sm:p-8 space-y-5">
          <div
            role="alert"
            className="p-4 border border-[#8A5A00] bg-[#8A5A00]/10 text-[#141413] text-sm rounded-none leading-relaxed flex items-start gap-3"
          >
            <AlertCircle className="w-5 h-5 text-[#8A5A00] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-base text-[#8A5A00] mb-1 m-0">Penjualan Tiket Ditutup</p>
              <p className="m-0 text-[#52514D]">
                Pertunjukan konser ini sudah dimulai atau penjualan tiket telah dihentikan oleh pihak penyelenggara.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] py-3 text-xs font-bold uppercase tracking-wider text-[#141413] bg-[#F4F3EF] hover:bg-[#EAE8E1] border border-[#141413] rounded-none transition-colors"
          >
            Kembali ke Halaman Konser
          </button>
        </div>
      ) : issuedPreviewOrder ? (
        <div className="max-w-xl mx-auto rounded-none border border-[#141413] bg-white p-6 sm:p-8 space-y-6">
          <div
            role="status"
            className="p-4 border border-[#156E3F] bg-[#156E3F]/10 text-[#141413] text-sm rounded-none leading-relaxed flex items-start gap-3"
          >
            <CheckCircle2 className="w-5 h-5 text-[#156E3F] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-base text-[#156E3F] mb-1 m-0">Pembayaran Terkonfirmasi</p>
              <p className="m-0 text-[#52514D]">
                E-Ticket resmi untuk pesanan <strong className="font-mono text-[#141413]">{issuedPreviewOrder.orderCode}</strong> telah diterbitkan dan dikirimkan ke <strong className="text-[#141413]">{issuedPreviewOrder.userEmail}</strong>.
              </p>
            </div>
          </div>

          <div className="border-t border-b border-[#DFDDD6] py-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-[#52514D]">Pertunjukan</span>
              <span className="font-bold text-[#141413] text-right">{issuedPreviewOrder.eventTitle}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#52514D]">Kategori &amp; Jumlah</span>
              <span className="font-mono text-[#141413] text-right">
                {issuedPreviewOrder.categoryName} ({issuedPreviewOrder.quantity}x)
              </span>
            </div>
            {issuedPreviewOrder.seatNumbers && (
              <div className="flex justify-between gap-3">
                <span className="text-[#52514D]">Nomor Kursi</span>
                <span className="font-mono font-bold text-[#141413] text-right">{issuedPreviewOrder.seatNumbers}</span>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-[#52514D]">Total Dibayar</span>
              <span className="font-mono font-extrabold text-[#141413] tabular-nums">
                {formatIDR(issuedPreviewOrder.totalPrice)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenIssuedTicket}
            className="w-full min-h-[48px] bg-[#D4FF2A] hover:bg-[#C2EE1A] text-[#141413] border border-[#141413] font-bold uppercase tracking-wider py-3 px-6 text-xs rounded-none inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2"
          >
            <span>Lihat E-Ticket Saya</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : paymentStep === 'payment' && pendingOrder ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFDDD6] pb-4">
              <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.12em]">
                <span className="text-[#6E6D68] font-semibold">01 Detail &amp; Metode</span>
                <span className="text-[#DFDDD6]" aria-hidden="true">/</span>
                <span className="inline-flex items-center gap-2 text-[#141413] font-bold">
                  <span className="font-mono px-2 py-0.5 bg-[#D4FF2A] border border-[#141413]">02</span>
                  <span>Selesaikan Pembayaran</span>
                </span>
              </div>
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 bg-[#141413] text-[#D4FF2A]">
                Midtrans Snap Gateway
              </span>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-4 bg-[#C81E1E]/10 border border-[#C81E1E] text-[#C81E1E] text-sm rounded-none flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 shrink-0 text-[#C81E1E] mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {paymentInfoMessage && (
              <InfoAlert
                variant={String(pendingOrder.status).toUpperCase() === 'CANCELLED' ? 'info' : 'success'}
                description={paymentInfoMessage}
              />
            )}

            {countdownSeconds === 0 && String(pendingOrder.status).toUpperCase() === 'PENDING_PAYMENT' && (
              <InfoAlert
                variant="warning"
                title="Batas Waktu Pembayaran Telah Berakhir"
                description="Sesi pembayaran untuk pesanan ini telah habis. Periksa status terbaru atau buat pesanan baru agar kursi tidak tertahan."
                action={
                  <button
                    type="button"
                    onClick={handleResetForNewOrder}
                    className="min-h-[38px] px-3.5 py-2 bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider rounded-none"
                  >
                    Buat Pesanan Baru
                  </button>
                }
              />
            )}

            {['CANCELLED', 'EXPIRED', 'FAILED'].includes(String(pendingOrder.status).toUpperCase()) && (
              <InfoAlert
                variant="danger"
                title={`Pesanan ${pendingOrder.status}`}
                description="Pesanan ini sudah tidak aktif dan kursi telah dikembalikan ke sistem. Silakan buat pesanan baru jika ingin memesan kembali."
                action={
                  <button
                    type="button"
                    onClick={handleResetForNewOrder}
                    className="min-h-[38px] px-3.5 py-2 bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider rounded-none"
                  >
                    Pilih Ulang Kursi
                  </button>
                }
              />
            )}

            <div className="rounded-none border border-[#141413] bg-white overflow-hidden">
              <div className="px-5 sm:px-6 py-4 bg-[#141413] text-[#F4F3EF] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="w-4 h-4 text-[#D4FF2A]" aria-hidden="true" />
                  <span className="text-sm font-bold tracking-wide">Menunggu Penyelesaian Pembayaran</span>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums px-2.5 py-1 bg-[#232321] border border-[#3A3A36] text-[#D4FF2A]">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sisa waktu {formattedCountdown}</span>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 bg-[#F4F3EF] border border-[#DFDDD6] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#52514D] block mb-1">
                        Kode Pesanan
                      </span>
                      <span className="text-base font-mono font-extrabold text-[#141413] tracking-wider block truncate">
                        {pendingOrder.orderCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyPaymentText(pendingOrder.orderCode, 'orderCode')}
                      className="min-h-[40px] px-3 py-1.5 bg-white border border-[#141413] hover:bg-[#EAE8E1] text-[11px] font-bold uppercase tracking-wider text-[#141413] inline-flex items-center gap-1 rounded-none transition-colors shrink-0"
                    >
                      {copiedField === 'orderCode' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#156E3F]" aria-hidden="true" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="p-4 bg-[#F4F3EF] border border-[#DFDDD6] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#52514D] block mb-1">
                        Total Tagihan
                      </span>
                      <span className="text-base font-mono font-extrabold text-[#141413] tabular-nums block">
                        {formatIDR(pendingOrder.totalPrice)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyPaymentText(String(Math.round(pendingOrder.totalPrice)), 'amount')}
                      className="min-h-[40px] px-3 py-1.5 bg-white border border-[#141413] hover:bg-[#EAE8E1] text-[11px] font-bold uppercase tracking-wider text-[#141413] inline-flex items-center gap-1 rounded-none transition-colors shrink-0"
                    >
                      {copiedField === 'amount' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#156E3F]" aria-hidden="true" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isSelectedEWallet && normalizedEwalletDigits && (
                  <div className="p-3.5 bg-[#156E3F]/10 border border-[#156E3F] text-xs text-[#141413] flex items-start gap-2.5 leading-relaxed">
                    <ShieldCheck className="w-4 h-4 text-[#156E3F] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Nomor {selectedPaymentOption.label} Anda (<strong className="font-mono">{normalizedEwalletDigits}</strong>) akan disimpan otomatis sebagai tujuan pengembalian dana 1-klik setelah pembayaran terkonfirmasi lunas.
                    </span>
                  </div>
                )}

                <ol className="text-xs sm:text-sm text-[#52514D] space-y-2 pl-5 list-decimal m-0 leading-relaxed">
                  <li>Selesaikan pembayaran melalui jendela Midtrans Snap yang muncul (Virtual Account, QRIS, GoPay, atau Kartu).</li>
                  <li>Jika popup tertutup atau terblokir, klik tombol <strong>Buka Halaman Pembayaran Midtrans</strong> di bawah.</li>
                  <li>Setelah transaksi lunas, klik <strong>Periksa Status Pembayaran</strong> untuk menerbitkan E-Ticket resmi dan mengirimnya ke email Anda.</li>
                </ol>

                <div className="pt-2 border-t border-[#DFDDD6] flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={isSyncingPayment || countdownSeconds === 0 || String(pendingOrder.status).toUpperCase() !== 'PENDING_PAYMENT'}
                    onClick={() => launchMidtransSnap(pendingOrder)}
                    className="sm:w-1/2 min-h-[48px] bg-[#141413] hover:bg-[#2A2A27] text-[#D4FF2A] border border-[#141413] font-bold uppercase tracking-wider py-3 px-4 text-xs rounded-none inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Buka Halaman Pembayaran Midtrans</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSyncingPayment}
                    onClick={() => handleSyncPendingPayment(pendingOrder)}
                    className="sm:w-1/2 min-h-[48px] bg-[#D4FF2A] hover:bg-[#C2EE1A] text-[#141413] border border-[#141413] font-bold uppercase tracking-wider py-3 px-5 text-xs rounded-none inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2"
                  >
                    {isSyncingPayment ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Memeriksa Status Midtrans...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4" aria-hidden="true" />
                        <span>Periksa Status Pembayaran</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-[#6E6D68] m-0 leading-relaxed">
                  Kursi dan kuota Anda ditahan sementara hingga batas waktu pembayaran berakhir. Jika Anda menutup jendela ini, pesanan yang login tetap dapat dilanjutkan melalui halaman Dashboard Tiket Anda.
                </p>

                {String(pendingOrder.status).toUpperCase() === 'PENDING_PAYMENT' && (
                  <div className="pt-2 border-t border-[#DFDDD6] space-y-3">
                    {!confirmCancelOpen ? (
                      <button
                        type="button"
                        disabled={isSyncingPayment || isCancellingOrder}
                        onClick={() => setConfirmCancelOpen(true)}
                        className="w-full min-h-[42px] px-4 py-2 bg-white hover:bg-[#C81E1E]/10 text-[#C81E1E] border border-[#C81E1E] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                      >
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Batalkan Pesanan Ini</span>
                      </button>
                    ) : (
                      <div className="p-4 bg-[#C81E1E]/5 border border-[#C81E1E] space-y-3">
                        <p className="text-xs font-bold text-[#C81E1E] m-0">
                          Konfirmasi Pembatalan Pesanan
                        </p>
                        <p className="text-xs text-[#52514D] m-0 leading-relaxed">
                          Yakin membatalkan pesanan <strong className="font-mono">{pendingOrder.orderCode}</strong>? Kursi yang dipilih dan kode promo akan langsung dilepaskan.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isCancellingOrder}
                            onClick={handleCancelPendingOrder}
                            className="min-h-[40px] px-4 py-2 bg-[#C81E1E] text-white border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none disabled:opacity-40"
                          >
                            {isCancellingOrder ? 'Membatalkan...' : 'Ya, Batalkan Pesanan'}
                          </button>
                          <button
                            type="button"
                            disabled={isCancellingOrder}
                            onClick={() => setConfirmCancelOpen(false)}
                            className="min-h-[40px] px-4 py-2 bg-white text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none"
                          >
                            Tidak, Lanjut Bayar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {canUseSandboxSimulation() && String(pendingOrder.status).toUpperCase() === 'PENDING_PAYMENT' && (
                  <div className="p-4 bg-[#F4F3EF] border border-dashed border-[#141413] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#141413]">
                        Mode Testing Cepat (Sandbox)
                      </span>
                      <span className="text-[10px] font-mono uppercase text-[#52514D]">
                        Non-Production Only
                      </span>
                    </div>
                    <p className="text-xs text-[#52514D] m-0">
                      Lewati input VA/QR di website simulator Midtrans dengan simulasi status instan langsung dari backend:
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        disabled={isSyncingPayment}
                        onClick={() => handleSandboxSimulate('settlement')}
                        className="flex-1 min-h-[42px] px-3 py-2 bg-[#156E3F] hover:bg-[#115832] text-white border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none transition-colors disabled:opacity-40"
                      >
                        Simulasi Lunas (1-Klik)
                      </button>
                      <button
                        type="button"
                        disabled={isSyncingPayment}
                        onClick={() => handleSandboxSimulate('expire')}
                        className="flex-1 min-h-[42px] px-3 py-2 bg-white hover:bg-[#EAE8E1] text-[#C81E1E] border border-[#C81E1E] text-xs font-bold uppercase tracking-wider rounded-none transition-colors disabled:opacity-40"
                      >
                        Simulasi Expired
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <aside className="lg:col-span-5 sticky top-6">
            <div className="rounded-none border border-[#141413] bg-white p-6 space-y-4">
              <h3 className="font-display text-xl font-extrabold tracking-[-0.03em] text-[#141413] m-0">
                Ringkasan Tagihan
              </h3>
              <div className="border-t border-[#DFDDD6] pt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#52514D]">Pertunjukan</span>
                  <span className="font-bold text-[#141413] text-right">{event.title}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#52514D]">Pemesan</span>
                  <span className="font-semibold text-[#141413] text-right truncate">{userName}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#52514D]">Kategori &amp; Jumlah</span>
                  <span className="font-mono text-[#141413] text-right">
                    {selectedCat.name} ({quantity}x)
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#52514D]">Nomor Kursi</span>
                  <span className="font-mono font-bold text-[#141413] text-right">
                    {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'Sesuai Kategori'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#52514D]">Metode Pembayaran</span>
                  <span className="font-bold text-[#141413] text-right">{selectedPaymentOption.label}</span>
                </div>
              </div>
              <div className="border-t border-[#DFDDD6] pt-4 space-y-1.5">
                {appliedPromo && (
                  <div className="flex justify-between gap-3 text-xs font-bold text-[#156E3F]">
                    <span>Diskon ({appliedPromo.code})</span>
                    <span className="font-mono tabular-nums">-{formatIDR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-sm font-bold text-[#52514D]">Total Bayar</span>
                  <span className="font-display text-2xl font-extrabold text-[#141413] tabular-nums">
                    {formatIDR(totalPrice)}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        <form id={formId} onSubmit={handleProceedToPayment} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {errorMessage && (
              <div
                role="alert"
                className="p-4 bg-[#C81E1E]/10 border border-[#C81E1E] text-[#C81E1E] text-sm rounded-none flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 shrink-0 text-[#C81E1E] mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {user && (
              <div className="p-4 bg-white border border-[#DFDDD6] rounded-none flex items-start gap-3 text-sm text-[#52514D]">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-[#156E3F] mt-0.5" aria-hidden="true" />
                <span>
                  Terhubung sebagai <strong className="text-[#141413]">{user.name}</strong> ({user.email}). E-Ticket otomatis tersimpan di akun Anda.
                </span>
              </div>
            )}

            <div className="lg:hidden rounded-none border border-[#DFDDD6] bg-white overflow-hidden">
              {event.image && (
                <div className="relative aspect-[16/9] w-full bg-[#141413] overflow-hidden">
                  <img
                    src={event.image}
                    alt={`Tampilan venue ${event.venue}`}
                    width={800}
                    height={450}
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 px-4 py-3 flex items-end justify-between gap-2"
                    style={{ background: 'linear-gradient(180deg, transparent 0%, rgba(20,20,19,0.9) 100%)' }}
                  >
                    <span className="text-xs font-semibold text-white">Referensi Venue</span>
                    <span className="text-xs text-[#D8D6CE] truncate">{event.venue}</span>
                  </div>
                </div>
              )}
              <div className="p-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#52514D]">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#141413] shrink-0" aria-hidden="true" />
                  <span>{event.date} &middot; {event.time}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#6E6D68] shrink-0" aria-hidden="true" />
                  <span>Open Gate {event.openGate}</span>
                </span>
              </div>
            </div>

            <section className="rounded-none border border-[#DFDDD6] bg-white p-4 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#141413] m-0">1. Pilih Zona &amp; Nomor Kursi</h3>
                  <p className="text-xs text-[#52514D] mt-0.5 m-0">
                    Pilih kategori lalu tentukan nomor kursi Anda langsung pada denah atau gunakan pilihan otomatis.
                  </p>
                </div>
                <span className="text-xs text-[#6E6D68] font-mono shrink-0">
                  {event.categories.length} Pilihan
                </span>
              </div>

              <SeatingPlanVisualizer
                eventId={String(event.id)}
                venue={event.venue}
                categories={event.categories}
                selectedCategoryId={selectedCat.id}
                quantity={quantity}
                eventSeats={eventSeats}
                seatsLoading={seatsLoading}
                seatsError={seatsError}
                selectedSeats={selectedSeats}
                onSelectCategory={setSelectedCat}
                onSelectSeats={setSelectedSeats}
                onRetrySeats={loadEventSeats}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#DFDDD6] border border-[#DFDDD6]">
                {event.categories.map((cat) => {
                  const rem = getRemainingQuota(cat);
                  const isSoldOut = rem <= 0;
                  const isSelected = selectedCat.id === cat.id;
                  const meta = tierMap.get(cat.id);

                  return (
                    <button
                      type="button"
                      key={cat.id}
                      disabled={isSoldOut}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedCat(cat)}
                      className={`text-left p-4 min-h-[88px] rounded-none transition-colors flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
                        isSoldOut
                          ? 'bg-[#EAE8E1] opacity-65'
                          : isSelected
                          ? 'bg-[#D4FF2A] text-[#141413]'
                          : 'bg-white text-[#141413] hover:bg-[#F4F3EF]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 w-full">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-2 text-sm font-bold text-[#141413]">
                            <span
                              className="w-2.5 h-2.5 rounded-none shrink-0 border border-[#141413]"
                              style={{ backgroundColor: isSoldOut ? '#6E6D68' : (meta?.style.color || '#3E5668') }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{cat.name}</span>
                          </span>
                          {meta && (
                            <span className={`block text-[11px] mt-0.5 ${isSelected ? 'text-[#141413]/80' : 'text-[#52514D]'}`}>
                              {meta.style.zoneLabel}
                            </span>
                          )}
                        </div>
                        {isSoldOut ? (
                          <span className="text-[11px] font-mono font-bold text-[#C81E1E] bg-[#C81E1E]/10 px-2 py-0.5 shrink-0">
                            HABIS
                          </span>
                        ) : (
                          <span className={`text-xs shrink-0 tabular-nums font-medium ${isSelected ? 'text-[#141413]' : 'text-[#52514D]'}`}>
                            Sisa {rem}
                          </span>
                        )}
                      </div>
                      <span className="text-base font-extrabold tabular-nums block text-[#141413]">
                        {formatIDR(cat.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-none border border-[#DFDDD6] bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#141413] m-0">2. Jumlah Tiket</h3>
                  <p className="text-xs text-[#52514D] mt-0.5 m-0">
                    {isSelectedSoldOut
                      ? 'Kategori ini sedang habis'
                      : isAccountLimitReached
                      ? `Anda sudah memiliki ${alreadyPurchasedForEvent} tiket aktif untuk konser ini (batas maksimal ${userMaxLimit} tiket)`
                      : user && alreadyPurchasedForEvent > 0
                      ? `Anda sudah memiliki ${alreadyPurchasedForEvent} tiket untuk konser ini (sisa kuota akun: ${remainingAccountAllowance} tiket)`
                      : user
                      ? `Kuota Anggota: maksimal ${userMaxLimit} tiket per konser`
                      : `Pembelian Tamu: maksimal ${userMaxLimit} tiket per konser`}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 border ${
                    user
                      ? 'bg-[#D4FF2A] text-[#141413] border-[#141413]'
                      : 'bg-[#F4F3EF] text-[#52514D] border-[#DFDDD6]'
                  }`}
                >
                  {user ? 'Anggota (Maks 4)' : 'Tamu (Maks 2)'}
                </span>
              </div>

              {isAccountLimitReached ? (
                <div className="p-3.5 bg-[#C81E1E]/10 border border-[#C81E1E] text-[#C81E1E] text-sm rounded-none">
                  Anda sudah memiliki {alreadyPurchasedForEvent} tiket aktif untuk konser ini. Batas maksimal pembelian {userMaxLimit} tiket per akun untuk pertunjukan ini telah terpenuhi.
                </div>
              ) : isSelectedSoldOut ? (
                <div className="p-3.5 bg-[#C81E1E]/10 border border-[#C81E1E] text-[#C81E1E] text-sm rounded-none">
                  Kategori kursi ini telah habis dipesan. Silakan pilih kategori lain.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((num) => {
                      const isDisabled = num > maxAllowedTickets;
                      const active = quantity === num;
                      return (
                        <button
                          type="button"
                          key={num}
                          disabled={isDisabled}
                          aria-pressed={active}
                          onClick={() => setQuantity(num)}
                          className={`min-h-[48px] py-2.5 rounded-none text-sm font-bold transition-colors border tabular-nums ${
                            isDisabled
                              ? 'opacity-45 bg-[#EAE8E1] border-[#DFDDD6] text-[#6E6D68] cursor-not-allowed'
                              : active
                              ? 'bg-[#141413] text-[#D4FF2A] border-[#141413]'
                              : 'bg-[#F4F3EF] text-[#141413] border-[#DFDDD6] hover:border-[#141413]'
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                  {!user && selectedRemaining > 2 && (
                    <div className="p-3 bg-[#F4F3EF] border border-[#DFDDD6] rounded-none flex flex-wrap items-center justify-between gap-2 text-xs text-[#52514D]">
                      <span>Butuh 3 atau 4 tiket sekaligus? Masuk ke akun untuk membuka kuota penuh hingga 4 kursi.</span>
                      <button
                        type="button"
                        onClick={handleSaveDraftAndLogin}
                        className="font-bold text-[#141413] underline underline-offset-4 hover:bg-[#D4FF2A] px-1.5 py-0.5 transition-colors shrink-0"
                      >
                        Masuk Sekarang
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>

            <section className="rounded-none border border-[#DFDDD6] bg-white p-5 sm:p-6 space-y-5">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#141413] m-0">3. Data Pemesan</h3>
                <p className="text-xs text-[#52514D] mt-0.5 m-0">
                  Digunakan untuk penerbitan E-Ticket resmi dan verifikasi di pintu masuk.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <TextInputField
                  theme="light"
                  label="Nama Lengkap"
                  required
                  placeholder="Nama sesuai kartu identitas"
                  value={userName}
                  onValueChange={setUserName}
                  readOnly={!!user}
                  className={user ? 'bg-[#EAE8E1]' : ''}
                />
                <TextInputField
                  theme="light"
                  label="Alamat Email"
                  type="email"
                  required
                  placeholder="nama@email.com"
                  value={userEmail}
                  onValueChange={setUserEmail}
                  readOnly={!!user}
                  hint="E-Ticket resmi dan invoice akan dikirimkan ke email ini."
                  className={user ? 'bg-[#EAE8E1]' : ''}
                />
              </div>

              {quantity > 1 && (
                <div className="pt-4 border-t border-[#DFDDD6] space-y-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#141413] m-0">
                      Identitas Pemegang Kursi ({quantity} Tiket)
                    </h4>
                    <p className="text-xs text-[#52514D] mt-1 mb-0">
                      Nama masing-masing pengunjung akan dicetak di E-Ticket per kursi. Jika dikosongkan, nama pemesan utama akan digunakan.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {Array.from({ length: quantity }, (_, idx) => {
                      const seatCode = selectedSeats[idx];
                      const seatLabel = seatCode ? `Kursi ${seatCode}` : `Tiket ${idx + 1}`;
                      return (
                        <TextInputField
                          key={`${seatLabel}-${idx}`}
                          theme="light"
                          label={idx === 0 ? `${seatLabel} (Pemesan)` : seatLabel}
                          placeholder={`Nama pengunjung ${seatLabel.toLowerCase()} (opsional)`}
                          value={attendeeNames[idx] ?? ''}
                          onValueChange={(val) =>
                            setAttendeeNames((prev) => {
                              const next = [...prev];
                              next[idx] = val;
                              return next;
                            })
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-none border border-[#DFDDD6] bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#141413] m-0 flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#141413]" aria-hidden="true" />
                    <span>4. Kode Promo &amp; Voucher Anggota</span>
                  </h3>
                  <p className="text-xs text-[#52514D] mt-0.5 m-0">
                    Potongan harga otomatis berlaku bagi pemegang akun SymphoniaTic.
                  </p>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#D4FF2A] text-[#141413] border border-[#141413]">
                  Khusus Anggota
                </span>
              </div>

              {(() => {
                const publicPromos = activePromos.filter((p) => !p.isMemberOnly);
                const memberPromos = activePromos.filter((p) => p.isMemberOnly);
                const visibleChips = user ? activePromos : publicPromos;

                return (
                  <div className="space-y-3">
                    {!user && (
                      <div className="p-4 bg-[#F4F3EF] border border-[#141413] rounded-none space-y-3">
                        <p className="text-xs sm:text-sm text-[#141413] m-0 leading-relaxed">
                          {memberPromos.length > 0 ? (
                            <>
                              Masuk atau daftar akun untuk mengklaim promo anggota aktif:{' '}
                              {memberPromos.slice(0, 3).map((p, idx) => (
                                <React.Fragment key={p.id}>
                                  {idx > 0 && ', '}
                                  <strong className="font-mono bg-[#D4FF2A] px-1">{p.code}</strong>
                                </React.Fragment>
                              ))}
                              . Pilihan kursi Anda akan tetap tersimpan.
                            </>
                          ) : (
                            'Anda sedang memesan sebagai tamu. Masuk atau daftar akun untuk memakai kode promo anggota yang berlaku. Pilihan kursi Anda akan tetap tersimpan.'
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={handleSaveDraftAndLogin}
                          className="min-h-[44px] px-4 py-2.5 bg-[#141413] text-[#F4F3EF] hover:bg-[#2A2A28] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
                        >
                          <LogIn className="w-4 h-4 text-[#D4FF2A]" aria-hidden="true" />
                          <span>Masuk untuk Pakai Promo</span>
                        </button>
                      </div>
                    )}

                    {(user || publicPromos.length > 0) && (
                      <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={promoCodeInput}
                            onChange={(e) => {
                              setPromoCodeInput(e.target.value.toUpperCase());
                              if (promoError) setPromoError(null);
                            }}
                            placeholder={
                              visibleChips.length > 0
                                ? `Masukkan kode promo (misal: ${visibleChips[0].code})`
                                : 'Masukkan kode promo Anda'
                            }
                            disabled={promoLoading}
                            className={`${fieldInputLight} flex-1 font-mono uppercase`}
                            aria-label="Kode promo"
                          />
                          {appliedPromo ? (
                            <button
                              type="button"
                              onClick={() => {
                                setAppliedPromo(null);
                                setPromoCodeInput('');
                                setPromoError(null);
                              }}
                              className="min-h-[44px] px-5 py-2.5 rounded-none border border-[#141413] bg-white text-[#141413] hover:bg-[#EAE8E1] text-xs font-bold uppercase tracking-wider shrink-0 transition-colors"
                            >
                              Hapus
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={promoLoading || !promoCodeInput.trim()}
                              onClick={() => applyPromoCode(promoCodeInput, rawSubtotal)}
                              className="min-h-[44px] px-5 py-2.5 rounded-none bg-[#141413] text-[#F4F3EF] hover:bg-[#2A2A28] disabled:opacity-45 text-xs font-bold uppercase tracking-wider shrink-0 inline-flex items-center justify-center gap-2 transition-colors"
                            >
                              {promoLoading ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  <span>Memeriksa</span>
                                </>
                              ) : (
                                <span>Terapkan</span>
                              )}
                            </button>
                          )}
                        </div>

                        {!appliedPromo && visibleChips.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52514D]">
                            <span>Promo aktif:</span>
                            {visibleChips.map((promo) => (
                              <button
                                key={promo.id}
                                type="button"
                                onClick={() => {
                                  setPromoCodeInput(promo.code);
                                  applyPromoCode(promo.code, rawSubtotal);
                                }}
                                title={promo.description || promo.code}
                                className="min-h-[32px] px-2.5 py-1 border border-[#DFDDD6] bg-[#F4F3EF] hover:border-[#141413] hover:bg-[#D4FF2A] text-[#141413] font-mono font-bold text-[11px] rounded-none transition-colors"
                              >
                                {promo.code} (
                                {promo.discountType === 'PERCENTAGE'
                                  ? `${promo.discountValue}%`
                                  : formatIDR(promo.discountValue)}
                                )
                              </button>
                            ))}
                          </div>
                        )}

                        {promoError && (
                          <div role="alert" className="p-3 bg-[#C81E1E]/10 border border-[#C81E1E] text-[#C81E1E] text-xs rounded-none flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{promoError}</span>
                          </div>
                        )}

                        {appliedPromo && (
                          <div className="p-3.5 bg-[#156E3F]/10 border border-[#156E3F] text-[#156E3F] text-xs rounded-none flex items-center justify-between gap-3">
                            <div className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                              <div>
                                <span className="font-bold font-mono block">{appliedPromo.code} Aktif</span>
                                <span className="text-[#141413]">{appliedPromo.description}</span>
                              </div>
                            </div>
                            <span className="font-mono font-bold tabular-nums shrink-0">
                              -{formatIDR(appliedPromo.discountAmount)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </section>

            <section className="rounded-none border border-[#DFDDD6] bg-white p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#141413] m-0 flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#141413]" aria-hidden="true" />
                    <span>5. Metode Pembayaran</span>
                  </h3>
                  <p className="text-xs text-[#52514D] mt-0.5 m-0">
                    Pilih preferensi kanal pembayaran. Pilihan akhir (VA, QRIS, E-Wallet, atau Kartu) dikonfirmasi langsung di jendela Midtrans Snap.
                  </p>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 bg-[#141413] text-[#D4FF2A] border border-[#141413]">
                  Midtrans Snap Gateway
                </span>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#52514D] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Virtual Account Bank</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {PAYMENT_METHODS.filter((m) => m.group === 'VA').map((method) => {
                      const active = selectedPaymentMethod === method.code;
                      return (
                        <button
                          key={method.code}
                          type="button"
                          onClick={() => {
                            setSelectedPaymentMethod(method.code);
                            setErrorMessage(null);
                          }}
                          className={`min-h-[52px] p-3 text-left border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
                            active
                              ? 'border-[#141413] bg-[#D4FF2A] text-[#141413]'
                              : 'border-[#DFDDD6] bg-[#F4F3EF] text-[#141413] hover:border-[#141413]'
                          }`}
                        >
                          <span className="text-xs font-bold block">{method.shortLabel}</span>
                          <span className="text-[11px] text-[#52514D] block truncate mt-0.5">Transfer otomatis</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#52514D] flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>E-Wallet</span>
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#156E3F]">
                      Tersimpan otomatis untuk Refund 1-Klik
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {PAYMENT_METHODS.filter((m) => m.group === 'EWALLET').map((method) => {
                      const active = selectedPaymentMethod === method.code;
                      return (
                        <button
                          key={method.code}
                          type="button"
                          onClick={() => {
                            setSelectedPaymentMethod(method.code);
                            setErrorMessage(null);
                          }}
                          className={`min-h-[52px] p-3 text-center border rounded-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
                            active
                              ? 'border-[#141413] bg-[#D4FF2A] text-[#141413]'
                              : 'border-[#DFDDD6] bg-[#F4F3EF] text-[#141413] hover:border-[#141413]'
                          }`}
                        >
                          <span className="text-xs font-bold block">{method.label}</span>
                          <span className="text-[10px] text-[#52514D] block mt-0.5">Auto-Refund</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isSelectedEWallet && (
                  <div className="p-4 bg-[#F4F3EF] border border-[#141413] space-y-2">
                    <TextInputField
                      theme="light"
                      label={`Nomor HP ${selectedPaymentOption.label}`}
                      type="tel"
                      inputMode="numeric"
                      required
                      placeholder="Contoh: 081234567890"
                      value={ewalletPhone}
                      onValueChange={(val) => setEwalletPhone(val.replace(/[^\d\s+-]/g, ''))}
                      hint="Disimpan otomatis setelah pembayaran lunas agar pengajuan refund 1-klik tidak perlu mengisi rekening ulang."
                      className="font-mono"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#52514D] flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>QRIS Nasional</span>
                  </span>
                  {PAYMENT_METHODS.filter((m) => m.group === 'QRIS').map((method) => {
                    const active = selectedPaymentMethod === method.code;
                    return (
                      <button
                        key={method.code}
                        type="button"
                        onClick={() => {
                          setSelectedPaymentMethod(method.code);
                          setErrorMessage(null);
                        }}
                        className={`w-full min-h-[52px] p-3.5 text-left border rounded-none transition-colors flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
                          active
                            ? 'border-[#141413] bg-[#D4FF2A] text-[#141413]'
                            : 'border-[#DFDDD6] bg-[#F4F3EF] text-[#141413] hover:border-[#141413]'
                        }`}
                      >
                        <div>
                          <span className="text-xs font-bold block">{method.label}</span>
                          <span className="text-[11px] text-[#52514D] block mt-0.5">{method.description}</span>
                        </div>
                        <QrCode className="w-5 h-5 shrink-0 text-[#141413]" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          <aside className="hidden lg:block lg:col-span-5 sticky top-6">
            <div className="rounded-none border border-[#141413] bg-white overflow-hidden">
              {event.image && (
                <div className="relative aspect-[16/9] w-full bg-[#141413] overflow-hidden">
                  <img
                    src={event.image}
                    alt={`Tampilan venue ${event.venue}`}
                    width={800}
                    height={450}
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 px-5 py-3.5 flex items-end justify-between gap-2"
                    style={{ background: 'linear-gradient(180deg, transparent 0%, rgba(20,20,19,0.9) 100%)' }}
                  >
                    <span className="text-xs font-semibold text-white">Referensi Tampilan Venue</span>
                    <span className="text-xs text-[#D8D6CE] truncate">{event.venue}</span>
                  </div>
                </div>
              )}

              <div className="p-6 space-y-5">
                <div>
                  <h3 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[#141413] m-0">
                    Ringkasan Pesanan
                  </h3>
                  <div className="mt-3 space-y-2 text-xs text-[#52514D]">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#141413] shrink-0" aria-hidden="true" />
                      <span>{event.date} &middot; {event.time}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#6E6D68] shrink-0" aria-hidden="true" />
                      <span>Open Gate {event.openGate}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#6E6D68] shrink-0" aria-hidden="true" />
                      <span>{event.venue}</span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#DFDDD6] pt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-3 items-start">
                    <span className="text-[#52514D]">Zona &amp; Kategori</span>
                    <div className="text-right">
                      <span className="inline-flex items-center justify-end gap-1.5 text-[#141413] font-bold">
                        <span
                          className="w-2.5 h-2.5 rounded-none shrink-0 border border-[#141413]"
                          style={{ backgroundColor: selectedTierMeta?.style.color || '#3E5668' }}
                          aria-hidden="true"
                        />
                        <span>{selectedCat.name}</span>
                      </span>
                      {selectedTierMeta && (
                        <span className="block text-[11px] text-[#52514D]">
                          {selectedTierMeta.style.zoneLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#52514D]">Harga Satuan</span>
                    <span className="text-[#141413] font-mono tabular-nums">{formatIDR(selectedCat.price)}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#52514D]">Jumlah</span>
                    <span className="text-[#141413] font-mono">{quantity} tiket</span>
                  </div>
                  <div className="flex justify-between gap-3 items-start">
                    <span className="text-[#52514D]">Nomor Kursi</span>
                    <span className="text-[#141413] font-mono font-bold text-right">
                      {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'Menunggu pilihan'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 items-start">
                    <span className="text-[#52514D]">Metode Bayar</span>
                    <span className="text-[#141413] font-bold text-right">{selectedPaymentOption.shortLabel}</span>
                  </div>
                </div>

                <div className="border-t border-[#DFDDD6] pt-4 space-y-2">
                  {appliedPromo && (
                    <>
                      <div className="flex justify-between gap-3 text-xs text-[#52514D]">
                        <span>Subtotal</span>
                        <span className="font-mono tabular-nums">{formatIDR(rawSubtotal)}</span>
                      </div>
                      <div className="flex justify-between gap-3 text-xs font-bold text-[#156E3F]">
                        <span>Diskon Promo ({appliedPromo.code})</span>
                        <span className="font-mono tabular-nums">-{formatIDR(discountAmount)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-sm font-bold text-[#52514D]">Total Pembayaran</span>
                    <span className="font-display text-2xl font-extrabold text-[#141413] tabular-nums">{formatIDR(totalPrice)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="w-full min-h-[48px] rounded-none bg-[#D4FF2A] text-[#141413] border border-[#141413] font-bold uppercase tracking-wider hover:bg-[#C2EE1A] disabled:opacity-40 transition-colors py-3 px-6 text-xs flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Menyiapkan Pesanan...</span>
                    </>
                  ) : (
                    <>
                      <span>Lanjut ke Pembayaran</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </aside>
        </form>
      )}

      {confirmCheckoutOpen && paymentStep === 'form' && !issuedPreviewOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-confirm-title"
          onClick={() => {
            if (!isSubmitting) setConfirmCheckoutOpen(false);
          }}
          className="fixed inset-0 z-[60] bg-[#141413]/70 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-none border border-[#141413] bg-white p-5 sm:p-6 space-y-5 my-auto"
          >
            <div className="space-y-1">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#52514D] block">
                Konfirmasi Pemesanan
              </span>
              <h3
                id="checkout-confirm-title"
                className="font-display text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-[#141413] m-0"
              >
                Periksa Ringkasan Sebelum Bayar
              </h3>
              <p className="text-xs text-[#52514D] m-0 leading-relaxed">
                Pastikan data pemesan, nomor kursi, dan metode pembayaran sudah sesuai. Kursi akan ditahan sementara setelah pesanan dibuat.
              </p>
            </div>

            <div className="border-t border-b border-[#DFDDD6] py-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-[#52514D] shrink-0">Pertunjukan</span>
                <span className="font-bold text-[#141413] text-right min-w-0 break-words">{event.title}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#52514D] shrink-0">Pemesan</span>
                <span className="font-semibold text-[#141413] text-right min-w-0 truncate">{userName.trim()}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#52514D] shrink-0">Kategori &amp; Jumlah</span>
                <span className="font-mono text-[#141413] text-right min-w-0 break-words">
                  {selectedCat.name} ({quantity}x)
                </span>
              </div>
              {selectedSeats.length > 0 && (
                <div className="flex justify-between gap-3">
                  <span className="text-[#52514D] shrink-0">Nomor Kursi</span>
                  <span className="font-mono font-bold text-[#141413] text-right min-w-0 break-words">{selectedSeats.join(', ')}</span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-[#52514D] shrink-0">Metode Bayar</span>
                <span className="font-bold text-[#141413] text-right min-w-0 break-words">{selectedPaymentOption.label}</span>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-[#DFDDD6]">
                <span className="font-bold text-[#141413]">Total Pembayaran</span>
                <span className="font-display text-lg sm:text-xl font-extrabold text-[#141413] tabular-nums">
                  {formatIDR(totalPrice)}
                </span>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmCheckoutOpen(false)}
                className="sm:w-1/2 min-h-[46px] px-4 py-3 bg-[#F4F3EF] hover:bg-[#EAE8E1] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none transition-colors disabled:opacity-40"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={executeCreateOrder}
                className="sm:w-1/2 min-h-[46px] px-4 py-3 bg-[#D4FF2A] hover:bg-[#C2EE1A] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider rounded-none inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Menyiapkan Pesanan...</span>
                  </>
                ) : (
                  <>
                    <span>Ya, Buat Pesanan &amp; Bayar</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </FullscreenWorkspace>
  );
};

interface ConfirmProps {
  order: OrderRecord;
  onClose: () => void;
}

export const ETicketConfirmation: React.FC<ConfirmProps> = ({ order, onClose }) => {
  const tickets = useMemo(() => resolveOrderTickets(order), [order]);
  const [activeTab, setActiveTab] = useState<number>(() => (tickets.length > 1 ? 0 : -1));
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setActiveTab(tickets.length > 1 ? 0 : -1);
  }, [order.orderCode, tickets.length]);

  const activeTicket = activeTab >= 0 ? tickets[activeTab] || null : null;
  const activeQRValue = activeTicket?.qrCode || order.qrCode || order.orderCode;
  const activeSeatLabel = activeTicket?.seatCode || order.seatNumbers || 'Sesuai Kategori';
  const activeAttendee = activeTicket?.attendeeName || order.userName;
  const activeDisplayCode = activeTicket?.seatCode
    ? `${order.orderCode}-${activeTicket.seatCode}`
    : order.orderCode;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(order.orderCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPNG = async () => {
    setIsDownloading('PNG');
    try {
      downloadOrderPNG(order, activeTicket, activeTab >= 0 ? activeTab : undefined);
    } catch (err) {
      console.error('PNG download error:', err);
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDownloadPDF = async () => {
    setIsDownloading('PDF');
    try {
      await downloadOrderPDF(order);
    } catch (err) {
      console.error('PDF download error:', err);
    } finally {
      setIsDownloading(null);
    }
  };

  return (
    <FullscreenWorkspace
      isOpen={true}
      onClose={onClose}
      theme="light"
      eyebrow="E-Ticket Resmi Terbit"
      title="Tiket Berhasil Diterbitkan"
      subtitle={`Kode Pesanan ${order.orderCode}`}
      maxWidthClass="max-w-4xl"
      backLabel="Tutup Pass"
    >
      <div className="space-y-6">
        <div className="flex items-start gap-3 p-4 bg-white border border-[#DFDDD6] rounded-none text-sm text-[#52514D]">
          <Mail className="w-5 h-5 text-[#141413] shrink-0 mt-0.5" strokeWidth={1.8} aria-hidden="true" />
          <div className="leading-relaxed">
            <p className="text-[#141413] font-semibold m-0">
              E-Ticket dan konfirmasi pesanan telah dikirim ke <span className="font-bold">{order.userEmail}</span>.
            </p>
            <p className="text-xs text-[#52514D] mt-1 m-0">
              Simpan pass digital ini atau periksa folder inbox email Anda untuk mengunduh tanda masuk resmi.
            </p>
          </div>
        </div>

        <TicketPassSwitcher tickets={tickets} activeTab={activeTab} onChangeTab={setActiveTab} />

        <div
          data-ticket-card="true"
          className="bg-white border border-[#141413] rounded-none overflow-hidden"
        >
          <div className="h-2 w-full bg-[#D4FF2A] border-b border-[#141413]" />
          <div className="px-6 py-4 border-b border-[#DFDDD6] bg-[#141413] text-[#F4F3EF] flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-[#F4F3EF] block leading-tight">
                SymphoniaTic<span className="text-[#D4FF2A]">.</span> Pass
              </span>
              <span className="text-xs text-[#B8B6AE]">
                {activeTicket && tickets.length > 1
                  ? `Pass Tiket ${activeTab + 1} dari ${tickets.length} · Kursi ${activeTicket.seatCode}`
                  : 'Pass Masuk Konser Orkestra'}
              </span>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#141413] bg-[#D4FF2A] px-3 py-1">
              {activeTicket?.status || order.status || 'VERIFIED'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-7 p-6 sm:p-8 space-y-6 border-b md:border-b-0 md:border-r border-[#DFDDD6]">
              <div>
                <span className="text-[10px] font-bold text-[#52514D] uppercase tracking-[0.16em] block mb-1">
                  • Pertunjukan
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#141413] leading-tight m-0">
                  {order.eventTitle}
                </h3>
                <p className="text-sm text-[#52514D] mt-1 mb-0">{order.artist}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#DFDDD6] text-sm">
                <div>
                  <span className="text-xs text-[#6E6D68] block mb-0.5">Tanggal Konser</span>
                  <span className="font-bold text-[#141413]">{order.date}</span>
                </div>
                <div>
                  <span className="text-xs text-[#6E6D68] block mb-0.5">Open Gate</span>
                  <span className="font-bold text-[#141413]">{order.openGate || 'Sesuai Jadwal Venue'}</span>
                </div>
                <div>
                  <span className="text-xs text-[#6E6D68] block mb-0.5">Gedung &amp; Lokasi</span>
                  <span className="font-bold text-[#141413]">{order.venue}</span>
                </div>
                <div>
                  <span className="text-xs text-[#6E6D68] block mb-0.5">Kategori Kursi</span>
                  <span className="font-bold text-[#141413]">
                    {activeTicket && tickets.length > 1 ? order.categoryName : `${order.categoryName} (${order.quantity}x)`}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-[#6E6D68] block mb-0.5">Nomor Kursi</span>
                  <span className="inline-block font-mono font-bold text-[#141413] bg-[#D4FF2A] px-2 py-0.5">
                    {activeSeatLabel}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-[#6E6D68] block mb-0.5">Pemegang Tiket</span>
                  <span className="font-bold text-[#141413]">{activeAttendee}</span>
                </div>
                <div>
                  <span className="text-xs text-[#6E6D68] block mb-0.5">Total Pembayaran</span>
                  <span className="font-bold text-[#141413] tabular-nums">{formatIDR(order.totalPrice)}</span>
                  <span className="block text-[11px] text-[#52514D] mt-0.5">
                    {formatPaymentMethodLabel(order.paymentMethod)}
                    {order.paymentAccount ? ` (${maskPaymentAccount(order.paymentAccount)})` : ''}
                  </span>
                  {order.discountAmount && order.discountAmount > 0 ? (
                    <span className="block text-[11px] font-mono text-[#156E3F] font-semibold mt-0.5">
                      Hemat {formatIDR(order.discountAmount)} ({order.promoCode})
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="md:col-span-5 p-6 sm:p-8 bg-[#F4F3EF] flex flex-col items-center justify-center text-center">
              <div className="p-3 bg-white border border-[#141413] rounded-none inline-block">
                <QRCodeCanvas
                  id="ticket-real-qrcode"
                  value={activeQRValue}
                  size={170}
                  level="H"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#141413"
                />
              </div>

              <div className="mt-4 w-full">
                <span className="text-[11px] font-bold text-[#52514D] uppercase tracking-wider block mb-1">
                  {activeTicket && tickets.length > 1 ? 'Kode Pass Kursi' : 'Kode Pesanan Resmi'}
                </span>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-lg sm:text-xl font-mono font-bold text-[#141413] tracking-wider tabular-nums break-all">
                    {activeDisplayCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    aria-label="Salin kode invoice"
                    className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-none bg-white text-[#141413] hover:border-[#141413] border border-[#DFDDD6] transition-colors"
                  >
                    {copied ? <Check className="w-4 h-4 text-[#156E3F]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
                <p className="text-xs text-[#52514D] mt-2 mb-0 leading-relaxed">
                  {activeTicket && tickets.length > 1
                    ? 'QR Code ini berlaku khusus untuk kursi ini, sehingga pemegang tiket dapat masuk gate secara terpisah.'
                    : 'Tunjukkan Kode QR ini kepada petugas di pintu masuk concert hall.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleDownloadPNG}
            disabled={!!isDownloading}
            className="min-h-[48px] bg-white hover:bg-[#EAE8E1] text-[#141413] border border-[#141413] rounded-none py-3 px-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>
              {isDownloading === 'PNG'
                ? 'Membuat...'
                : activeTicket?.seatCode
                ? `Unduh PNG (${activeTicket.seatCode})`
                : 'Unduh Gambar (PNG)'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={!!isDownloading}
            className="min-h-[48px] bg-[#D4FF2A] hover:bg-[#C2EE1A] text-[#141413] border border-[#141413] rounded-none py-3 px-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>
              {isDownloading === 'PDF'
                ? 'Membuat...'
                : tickets.length > 1
                ? `Unduh ${tickets.length} Tiket (PDF)`
                : 'Cetak Tiket (PDF)'}
            </span>
          </button>
          <a
            href={`/ticket/${order.orderCode}`}
            className="min-h-[48px] bg-[#141413] hover:bg-[#2A2A28] text-[#F4F3EF] rounded-none py-3 px-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>Buka Halaman Tiket</span>
          </a>
        </div>
      </div>
    </FullscreenWorkspace>
  );
};

interface OrdersProps {
  orders: OrderRecord[];
  onClose: () => void;
  onShowTicket: (o: OrderRecord) => void;
}

export const OrdersDrawer: React.FC<OrdersProps> = ({ orders, onClose, onShowTicket }) => {
  const [searchCode, setSearchCode] = useState('');
  const [foundOrder, setFoundOrder] = useState<OrderRecord | null>(null);
  const [localOrders, setLocalOrders] = useState<OrderRecord[]>(orders);
  const [syncingCode, setSyncingCode] = useState<string | null>(null);
  const [confirmCancelCode, setConfirmCancelCode] = useState<string | null>(null);
  const [confirmSandboxCode, setConfirmSandboxCode] = useState<string | null>(null);
  const [cancelEmailInput, setCancelEmailInput] = useState('');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    setLocalOrders(orders);
  }, [orders]);

  const handleSyncDrawerOrder = async (target: OrderRecord) => {
    if (syncingCode) return;
    setSyncingCode(target.orderCode);
    setSyncNotice(null);
    try {
      const res = await syncOrderPaymentAPI(target.orderCode);
      if (res.success && res.data) {
        const updated: OrderRecord = res.data;
        setSyncNotice(res.message || 'Status pembayaran berhasil diperbarui.');
        if (foundOrder && foundOrder.orderCode === updated.orderCode) {
          setFoundOrder(updated);
        }
        setLocalOrders((prev) =>
          prev.map((item) => (item.orderCode === updated.orderCode ? updated : item))
        );
      } else {
        setSyncNotice(res.message || 'Gagal memeriksa status pembayaran.');
      }
    } catch {
      setSyncNotice('Gagal terhubung ke server untuk memeriksa status.');
    } finally {
      setSyncingCode(null);
    }
  };

  const handleContinueDrawerPayment = (target: OrderRecord) => {
    setSyncNotice(null);
    const mode = openMidtransSnapPopup(target.snapToken || '', target.snapRedirectUrl, {
      onSuccess: () => {
        void handleSyncDrawerOrder(target);
      },
      onPending: () => {
        void handleSyncDrawerOrder(target);
      },
      onClose: () => {
        void handleSyncDrawerOrder(target);
      },
    });
    if (mode === 'redirect') {
      setSyncNotice(
        'Halaman pembayaran Midtrans dibuka di tab baru. Setelah selesai membayar, kembali ke sini dan klik "Cek" atau "Periksa Status Pembayaran".'
      );
    } else if (mode === 'unavailable') {
      setSyncNotice('Sesi pembayaran Midtrans tidak tersedia. Muat ulang halaman atau buat pesanan baru.');
    }
  };

  const handleSandboxSimulateDrawerOrder = async (target: OrderRecord) => {
    if (syncingCode) return;
    setSyncingCode(target.orderCode);
    setSyncNotice(null);
    setConfirmSandboxCode(null);
    hideMidtransSnapPopup();
    try {
      const res = await simulateSandboxPaymentAPI(target.orderCode, 'settlement');
      if (res.success && res.data) {
        const updated: OrderRecord = res.data;
        setSyncNotice(res.message || 'Simulasi pelunasan berhasil.');
        if (foundOrder && foundOrder.orderCode === updated.orderCode) {
          setFoundOrder(updated);
        }
        setLocalOrders((prev) =>
          prev.map((item) => (item.orderCode === updated.orderCode ? updated : item))
        );
      } else {
        setSyncNotice(res.message || 'Gagal menjalankan simulasi sandbox.');
      }
    } catch {
      setSyncNotice('Gagal terhubung ke server untuk simulasi sandbox.');
    } finally {
      setSyncingCode(null);
    }
  };

  const handleCancelDrawerOrder = async (target: OrderRecord, customEmail?: string) => {
    if (syncingCode) return;
    setSyncingCode(target.orderCode);
    setSyncNotice(null);
    setConfirmSandboxCode(null);
    hideMidtransSnapPopup();
    try {
      const res = await cancelOrderAPI(target.orderCode, customEmail || target.userEmail);
      if (res.success && res.data) {
        const updated: OrderRecord = res.data;
        setSyncNotice(res.message || 'Pesanan berhasil dibatalkan.');
        setConfirmCancelCode(null);
        setCancelEmailInput('');
        if (foundOrder && foundOrder.orderCode === updated.orderCode) {
          setFoundOrder(updated);
        }
        setLocalOrders((prev) =>
          prev.map((item) => (item.orderCode === updated.orderCode ? updated : item))
        );
      } else {
        setSyncNotice(res.message || 'Gagal membatalkan pesanan.');
      }
    } catch {
      setSyncNotice('Gagal terhubung ke server untuk membatalkan pesanan.');
    } finally {
      setSyncingCode(null);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCode.trim()) return;
    setHasSearched(true);
    setIsSearching(true);
    try {
      const res = await lookupTicketAPI(searchCode.trim());
      if (res.success && res.data) {
        setFoundOrder(res.data);
      } else {
        const q = searchCode.trim().toLowerCase();
        const match = orders.find((o) => o.orderCode.toLowerCase() === q);
        setFoundOrder(match || null);
      }
    } catch {
      const q = searchCode.trim().toLowerCase();
      const match = orders.find((o) => o.orderCode.toLowerCase() === q);
      setFoundOrder(match || null);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/70"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cek Tiket dan Invoice"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md text-[#141413] h-full flex flex-col overflow-y-auto bg-[#F4F3EF] border-l border-[#141413]"
      >
        <div className="flex items-center justify-between border-b border-[#DFDDD6] px-5 py-4 bg-white sticky top-0 z-10">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#141413]" strokeWidth={1.8} aria-hidden="true" />
            <h2 className="font-display text-xl font-extrabold tracking-tight text-[#141413] m-0">Cek Tiket &amp; Invoice</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup laci tiket"
            className="h-11 w-11 inline-flex items-center justify-center text-[#52514D] hover:text-[#141413] bg-[#F4F3EF] border border-[#DFDDD6] rounded-none transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-6 space-y-6 flex-1">
          <form onSubmit={handleSearch} className="space-y-3 border-b border-[#DFDDD6] pb-6">
            <label htmlFor="drawer-order-search" className="text-xs font-bold uppercase tracking-wider text-[#141413] block">
              Cari Cepat Kode Pesanan
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6E6D68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="drawer-order-search"
                  type="text"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
                  placeholder="SYM-893472"
                  className={`${fieldInputLight} pl-10 font-mono uppercase`}
                />
              </div>
              <button
                type="submit"
                disabled={isSearching || !searchCode.trim()}
                className="min-h-[46px] px-4 bg-[#D4FF2A] text-[#141413] border border-[#141413] hover:bg-[#C2EE1A] rounded-none text-xs font-bold uppercase tracking-wider disabled:opacity-40 shrink-0"
              >
                {isSearching ? '...' : 'Cari'}
              </button>
            </div>

            {syncNotice && (
              <InfoAlert variant="info" description={syncNotice} />
            )}

            {hasSearched && !isSearching && (
              foundOrder ? (() => {
                const pending = isPendingPaymentStatus(foundOrder.status);
                const upperStatus = foundOrder.status.toUpperCase();
                const inactive =
                  isExpiredOrCancelledStatus(foundOrder.status) ||
                  upperStatus === 'REFUNDED' ||
                  upperStatus === 'REFUND_REQUESTED' ||
                  foundOrder.eventStatus === 'CANCELLED';
                return (
                  <div className="p-4 rounded-none bg-white border border-[#141413] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#141413]">{foundOrder.orderCode}</span>
                      <span
                        className={`text-[11px] font-mono font-bold px-2 py-0.5 border ${
                          pending
                            ? 'text-[#8A5A00] bg-[#8A5A00]/10 border-[#8A5A00]/40'
                            : inactive
                            ? 'text-[#C81E1E] bg-[#C81E1E]/10 border-[#C81E1E]/35'
                            : 'text-[#156E3F] bg-[#156E3F]/10 border-[#156E3F]/35'
                        }`}
                      >
                        {pending ? 'MENUNGGU PEMBAYARAN' : foundOrder.status}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#141413] m-0">{foundOrder.eventTitle}</p>
                    {pending ? (
                      <div className="flex flex-col gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleContinueDrawerPayment(foundOrder)}
                          disabled={!foundOrder.snapToken && !foundOrder.snapRedirectUrl}
                          className="w-full min-h-[42px] rounded-none bg-[#D4FF2A] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider hover:bg-[#C2EE1A] disabled:opacity-40"
                        >
                          Lanjutkan Pembayaran
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSyncDrawerOrder(foundOrder)}
                          disabled={syncingCode === foundOrder.orderCode}
                          className="w-full min-h-[40px] rounded-none bg-[#F4F3EF] text-[#141413] border border-[#141413] text-xs font-bold uppercase tracking-wider hover:bg-[#EAE8E1] disabled:opacity-40"
                        >
                          {syncingCode === foundOrder.orderCode ? 'Memeriksa...' : 'Periksa Status Pembayaran'}
                        </button>
                        {confirmCancelCode === `search:${foundOrder.orderCode}` ? (
                          <div className="p-3 bg-[#C81E1E]/5 border border-[#C81E1E] space-y-2">
                            <p className="text-[11px] font-bold text-[#C81E1E] m-0">
                              Konfirmasi Batal ({foundOrder.orderCode})
                            </p>
                            <input
                              type="email"
                              value={cancelEmailInput}
                              onChange={(e) => setCancelEmailInput(e.target.value)}
                              placeholder="Konfirmasi email pemesan"
                              className="w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#141413] text-xs text-[#141413] rounded-none"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleCancelDrawerOrder(foundOrder, cancelEmailInput.trim())}
                                disabled={syncingCode === foundOrder.orderCode}
                                className="flex-1 min-h-[36px] rounded-none bg-[#C81E1E] text-white text-[11px] font-bold uppercase tracking-wider"
                              >
                                Ya, Batalkan
                              </button>
                              <button
                                type="button"
                                onClick={() => { setConfirmCancelCode(null); setCancelEmailInput(''); }}
                                className="flex-1 min-h-[36px] rounded-none bg-white text-[#141413] border border-[#141413] text-[11px] font-bold uppercase tracking-wider"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { setConfirmCancelCode(`search:${foundOrder.orderCode}`); setCancelEmailInput(''); }}
                            disabled={syncingCode === foundOrder.orderCode}
                            className="w-full min-h-[40px] rounded-none bg-white text-[#C81E1E] border border-[#C81E1E] text-xs font-bold uppercase tracking-wider hover:bg-[#C81E1E]/10 disabled:opacity-40"
                          >
                            Batalkan Pesanan
                          </button>
                        )}
                        {canUseSandboxSimulation() && (
                          confirmSandboxCode === `search:${foundOrder.orderCode}` ? (
                            <div className="p-3 bg-[#156E3F]/5 border border-[#156E3F] space-y-2">
                              <p className="text-[11px] text-[#141413] m-0">
                                Simulasikan pelunasan sandbox untuk pesanan <strong className="font-mono">{foundOrder.orderCode}</strong>?
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSandboxSimulateDrawerOrder(foundOrder)}
                                  disabled={syncingCode === foundOrder.orderCode}
                                  className="flex-1 min-h-[44px] rounded-none bg-[#156E3F] text-white text-[11px] font-bold uppercase tracking-wider"
                                >
                                  Ya, Simulasikan Lunas
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmSandboxCode(null)}
                                  className="flex-1 min-h-[44px] rounded-none bg-white text-[#141413] border border-[#141413] text-[11px] font-bold uppercase tracking-wider"
                                >
                                  Kembali
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmCancelCode(null);
                                setConfirmSandboxCode(`search:${foundOrder.orderCode}`);
                              }}
                              disabled={syncingCode === foundOrder.orderCode}
                              className="w-full min-h-[44px] rounded-none bg-[#156E3F] text-white border border-[#141413] text-xs font-bold uppercase tracking-wider hover:bg-[#115832] disabled:opacity-40"
                            >
                              Simulasi Lunas (Sandbox)
                            </button>
                          )
                        )}
                      </div>
                    ) : inactive ? (
                      <p className="text-xs text-[#52514D] m-0">
                        Pesanan ini sudah tidak aktif ({foundOrder.status}) dan tidak memiliki QR gate yang berlaku.
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onShowTicket(foundOrder)}
                        className="w-full min-h-[44px] mt-2 rounded-none bg-[#141413] text-[#D4FF2A] text-xs font-bold uppercase tracking-wider hover:bg-[#2A2A28]"
                      >
                        Buka E-Ticket &amp; QR
                      </button>
                    )}
                  </div>
                );
              })() : (
                <p role="status" className="text-xs text-[#C81E1E] m-0">
                  Kode pesanan tidak ditemukan. Periksa kembali format SYM-XXXXXX.
                </p>
              )
            )}

            <a
              href="/redeem"
              className="w-full min-h-[44px] bg-white border border-[#141413] text-[#141413] py-2.5 px-4 rounded-none text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#EAE8E1] transition-colors"
            >
              <QrCode className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
              <span>Buka Halaman Redeem Tiket Resmi</span>
            </a>
          </form>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#52514D] mb-3">
              Pesanan di Akun Anda ({localOrders.length})
            </h3>
            {localOrders.length === 0 ? (
              <div className="text-center py-8 bg-white border border-[#DFDDD6] rounded-none p-5">
                <Ticket className="w-8 h-8 mx-auto mb-3 text-[#6E6D68]" strokeWidth={1.5} aria-hidden="true" />
                <p className="text-sm font-bold text-[#141413] m-0">Belum Ada Tiket Tersimpan</p>
                <p className="text-xs text-[#52514D] mt-1 m-0">
                  Pesan tiket konser baru atau cari menggunakan kode invoice di atas.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {localOrders.map((ord, idx) => {
                  const pending = isPendingPaymentStatus(ord.status);
                  const upperStatus = ord.status.toUpperCase();
                  const inactive =
                    isExpiredOrCancelledStatus(ord.status) ||
                    upperStatus === 'REFUNDED' ||
                    upperStatus === 'REFUND_REQUESTED' ||
                    ord.eventStatus === 'CANCELLED';
                  return (
                    <div key={ord.id || idx} className="p-4 rounded-none bg-white border border-[#DFDDD6]">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-mono font-bold text-[#141413] tabular-nums">
                          {ord.orderCode}
                        </span>
                        <span
                          className={`text-[11px] font-mono font-bold px-2.5 py-0.5 border ${
                            pending
                              ? 'text-[#8A5A00] bg-[#8A5A00]/10 border-[#8A5A00]/40'
                              : inactive
                              ? 'text-[#C81E1E] bg-[#C81E1E]/10 border-[#C81E1E]/35'
                              : 'text-[#156E3F] bg-[#156E3F]/10 border-[#156E3F]/30'
                          }`}
                        >
                          {pending ? 'MENUNGGU PEMBAYARAN' : ord.status}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[#141413] mb-1 m-0">{ord.eventTitle}</h4>
                      <p className="text-xs text-[#52514D] mb-3 mt-0">{ord.artist}</p>
                      <div className="flex items-center justify-between border-t border-[#DFDDD6] pt-3 gap-2">
                        <div className="text-xs text-[#52514D] min-w-0">
                          <span className="block truncate">{ord.categoryName} ({ord.quantity}x)</span>
                          {ord.seatNumbers && (
                            <span className="font-mono font-semibold text-[#141413] block mt-0.5">
                              Kursi: {ord.seatNumbers}
                            </span>
                          )}
                        </div>
                        {pending ? (
                          <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleContinueDrawerPayment(ord)}
                              disabled={!ord.snapToken && !ord.snapRedirectUrl}
                              className="min-h-[38px] px-3 rounded-none bg-[#D4FF2A] text-[#141413] border border-[#141413] hover:bg-[#C2EE1A] text-xs font-bold transition-colors disabled:opacity-40"
                            >
                              Bayar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSyncDrawerOrder(ord)}
                              disabled={syncingCode === ord.orderCode}
                              className="min-h-[38px] px-2.5 rounded-none bg-[#F4F3EF] text-[#141413] border border-[#141413] hover:bg-[#EAE8E1] text-xs font-bold transition-colors disabled:opacity-40"
                            >
                              {syncingCode === ord.orderCode ? '...' : 'Cek'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelCode(`list:${ord.orderCode}`)}
                              disabled={syncingCode === ord.orderCode}
                              className="min-h-[38px] px-2.5 rounded-none bg-white text-[#C81E1E] border border-[#C81E1E] hover:bg-[#C81E1E]/10 text-xs font-bold transition-colors disabled:opacity-40"
                            >
                              Batal
                            </button>
                            {canUseSandboxSimulation() && (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmCancelCode(null);
                                  setConfirmSandboxCode(ord.orderCode);
                                }}
                                disabled={syncingCode === ord.orderCode}
                                className="min-h-[38px] px-2.5 rounded-none bg-[#156E3F] text-white border border-[#141413] hover:bg-[#115832] text-xs font-bold transition-colors disabled:opacity-40"
                              >
                                Lunas
                              </button>
                            )}
                          </div>
                        ) : inactive ? (
                          <span className="text-[11px] font-mono text-[#6E6D68] shrink-0">Non-Aktif</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onShowTicket(ord)}
                            className="min-h-[40px] px-3 rounded-none bg-[#141413] text-[#F4F3EF] hover:bg-[#D4FF2A] hover:text-[#141413] flex items-center gap-1.5 text-xs font-bold transition-colors shrink-0"
                          >
                            <QrCode className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                            <span>Tampilkan QR</span>
                          </button>
                        )}
                      </div>
                      {pending && confirmSandboxCode === ord.orderCode && (
                        <div className="mt-3 p-3 bg-[#156E3F]/5 border border-[#156E3F] space-y-2">
                          <p className="text-[11px] text-[#141413] m-0">
                            Simulasikan pelunasan sandbox untuk pesanan <strong className="font-mono">{ord.orderCode}</strong>?
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleSandboxSimulateDrawerOrder(ord)}
                              disabled={syncingCode === ord.orderCode}
                              className="flex-1 min-h-[44px] rounded-none bg-[#156E3F] text-white text-[11px] font-bold uppercase tracking-wider"
                            >
                              Ya, Simulasikan Lunas
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmSandboxCode(null)}
                              className="flex-1 min-h-[44px] rounded-none bg-white text-[#141413] border border-[#141413] text-[11px] font-bold uppercase tracking-wider"
                            >
                              Kembali
                            </button>
                          </div>
                        </div>
                      )}
                      {pending && confirmCancelCode === `list:${ord.orderCode}` && (
                        <div className="mt-3 p-3 bg-[#C81E1E]/5 border border-[#C81E1E] space-y-2">
                          <p className="text-[11px] text-[#141413] m-0">
                            Batalkan pesanan <strong className="font-mono">{ord.orderCode}</strong> dan lepaskan kursi?
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleCancelDrawerOrder(ord)}
                              disabled={syncingCode === ord.orderCode}
                              className="flex-1 min-h-[34px] rounded-none bg-[#C81E1E] text-white text-[11px] font-bold uppercase tracking-wider"
                            >
                              Ya, Batalkan
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelCode(null)}
                              className="flex-1 min-h-[34px] rounded-none bg-white text-[#141413] border border-[#141413] text-[11px] font-bold uppercase tracking-wider"
                            >
                              Kembali
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
