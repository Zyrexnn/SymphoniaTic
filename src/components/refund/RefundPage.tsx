import React, { useState, useId, useEffect, useRef } from 'react';
import {
  AlertCircle, CheckCircle2, Search, Clock, XCircle, ArrowRight, Info,
  KeyRound, CreditCard, User, RefreshCw, ShieldCheck,
} from 'lucide-react';
import { formatIDR, describePaymentMethod, maskPaymentAccount } from '../landing/data';
import {
  resolveRefundDestination,
  validateRefundAccount,
  normalizeAccountNumber,
} from '@/lib/refundDestination';
import type { RefundMode, RefundDestinationPlan } from '@/lib/refundDestination';
import { Header } from '../landing/Navbar';
import { Footer } from '../landing/Footer';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { fieldInputLight, TextInputField, TextAreaField } from '@/components/ui/form-controls';

const BANK_PRESETS = [
  { code: 'BCA', name: 'Bank BCA' },
  { code: 'MANDIRI', name: 'Bank Mandiri' },
  { code: 'BNI', name: 'Bank BNI' },
  { code: 'BRI', name: 'Bank BRI' },
  { code: 'GOPAY', name: 'GoPay' },
  { code: 'OVO', name: 'OVO' },
  { code: 'DANA', name: 'DANA' },
  { code: 'SHOPEEPAY', name: 'ShopeePay' },
];

const RefundPageContent: React.FC = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'request' | 'status'>('request');
  const [step, setStep] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [orderCode, setOrderCode] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [mode, setMode] = useState<RefundMode>('other');
  const [destinationPlan, setDestinationPlan] = useState<RefundDestinationPlan | null>(null);
  const [originalAccount, setOriginalAccount] = useState('');
  const [originalHolder, setOriginalHolder] = useState('');
  const [otherBankName, setOtherBankName] = useState('Bank BCA');
  const [otherAccount, setOtherAccount] = useState('');
  const [otherHolder, setOtherHolder] = useState('');
  const [reason, setReason] = useState('');
  const [paymentHint, setPaymentHint] = useState<{
    paymentMethod?: string;
    paymentMethodLabel?: string;
    paymentAccount?: string;
    paymentAccountHolder?: string;
    defaultBankName?: string;
    canAutoFillFromPayment?: boolean;
  } | null>(null);
  const accountInputRef = useRef<HTMLInputElement | null>(null);

  const [lookupCode, setLookupCode] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [statusResult, setStatusResult] = useState<any | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [submittedData, setSubmittedData] = useState<any | null>(null);

  const bankInputId = useId();
  const accountNoId = useId();
  const accountHolderId = useId();

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const codeFromUrl = params.get('orderCode')?.trim();
      if (codeFromUrl && !orderCode) {
        setOrderCode(codeFromUrl.toUpperCase());
      }
    } catch {}
    if (user?.email && !userEmail) {
      setUserEmail(user.email);
    }
  }, [user]);

  const handleRequestOTP = async (e?: React.FormEvent, opts?: { preserveForm?: boolean }) => {
    e?.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const { getApiBaseUrl } = await import('../landing/data');
      const res = await fetch(`${getApiBaseUrl()}/refunds/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: orderCode.trim().toUpperCase(),
          userEmail: userEmail.trim(),
        }),
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || 'Gagal memproses permohonan OTP.');
      }

      const hint = data.data || {};
      const canAutoFill = Boolean(hint.canAutoFillFromPayment && hint.paymentAccount);
      setPaymentHint({
        paymentMethod: hint.paymentMethod,
        paymentMethodLabel: hint.paymentMethodLabel,
        paymentAccount: hint.paymentAccount,
        paymentAccountHolder: hint.paymentAccountHolder,
        defaultBankName: hint.defaultBankName,
        canAutoFillFromPayment: canAutoFill,
      });

      if (!opts?.preserveForm) {
        const plan = resolveRefundDestination({
          paymentMethod: hint.paymentMethod,
          paymentAccount: hint.paymentAccount,
          paymentAccountHolder: hint.paymentAccountHolder,
          saved: user
            ? {
                bank: user.defaultRefundBank,
                account: user.defaultRefundAccount,
                holder: user.defaultRefundHolder,
              }
            : undefined,
        });
        setDestinationPlan(plan);
        setMode(plan.initialMode);
        setOriginalAccount(plan.original.accountNumber);
        setOriginalHolder(plan.original.accountHolder);
        setOtherBankName(plan.other.bankName || 'Bank BCA');
        setOtherAccount(plan.other.accountNumber);
        setOtherHolder(plan.other.accountHolder);
      }

      setSuccessMsg(`Kode OTP telah dikirimkan ke email ${userEmail}. Silakan periksa inbox atau folder spam email Anda.`);
      setStep(2);
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem saat menghubungi backend.');
    } finally {
      setLoading(false);
    }
  };

  const switchRefundMode = (nextMode: RefundMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    if (
      nextMode === 'other' ||
      (nextMode === 'original' && destinationPlan?.original.accountSource === 'none')
    ) {
      window.requestAnimationFrame(() => {
        accountInputRef.current?.focus();
      });
    }
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const isUsingOriginal = Boolean(destinationPlan?.original.available && mode === 'original');
    const needsTypedOriginalAccount =
      isUsingOriginal && destinationPlan?.original.accountSource === 'none';

    if (isUsingOriginal) {
      if (needsTypedOriginalAccount || destinationPlan?.original.accountSource === 'saved') {
        const accountErr = validateRefundAccount(originalAccount, 'ewallet');
        if (accountErr) {
          setErrorMsg(accountErr);
          accountInputRef.current?.focus();
          return;
        }
        if (!originalHolder.trim()) {
          setErrorMsg('Nama pemilik akun e-wallet wajib diisi.');
          return;
        }
      }
    } else {
      if (!otherBankName.trim()) {
        setErrorMsg('Nama bank atau e-wallet tujuan wajib diisi.');
        return;
      }
      const accountErr = validateRefundAccount(otherAccount, 'bank');
      if (accountErr) {
        setErrorMsg(accountErr);
        accountInputRef.current?.focus();
        return;
      }
      if (!otherHolder.trim()) {
        setErrorMsg('Nama pemilik rekening wajib diisi.');
        return;
      }
    }

    setLoading(true);

    try {
      const { getApiBaseUrl } = await import('../landing/data');
      const payload = isUsingOriginal
        ? {
            orderCode: orderCode.trim().toUpperCase(),
            userEmail: userEmail.trim(),
            otpCode: otpCode.trim(),
            accountNumber:
              destinationPlan?.original.accountSource === 'order'
                ? ''
                : normalizeAccountNumber(originalAccount),
            accountHolder: originalHolder.trim(),
            reason: reason.trim(),
            useOriginalPaymentMethod: true,
          }
        : {
            orderCode: orderCode.trim().toUpperCase(),
            userEmail: userEmail.trim(),
            otpCode: otpCode.trim(),
            bankName: otherBankName.trim(),
            accountNumber: normalizeAccountNumber(otherAccount),
            accountHolder: otherHolder.trim(),
            reason: reason.trim(),
            useOriginalPaymentMethod: false,
          };

      const res = await fetch(`${getApiBaseUrl()}/refunds/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || 'Verifikasi OTP gagal atau permohonan ditolak.');
      }

      setSubmittedData({
        orderCode: orderCode.trim().toUpperCase(),
        bankName: data.data?.bankName || (isUsingOriginal ? destinationPlan?.original.bankName : otherBankName),
        accountNumber: data.data?.accountNumber || (isUsingOriginal ? normalizeAccountNumber(originalAccount) : normalizeAccountNumber(otherAccount)),
        accountHolder: data.data?.accountHolder || (isUsingOriginal ? originalHolder : otherHolder),
        amount: data.data?.refundAmount || 0,
        refundId: data.data?.id || '',
      });
      setStep(3);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mengirimkan permohonan refund.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setStatusResult(null);
    setLookupLoading(true);

    try {
      const { getApiBaseUrl } = await import('../landing/data');
      const res = await fetch(`${getApiBaseUrl()}/refunds/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: lookupCode.trim().toUpperCase(),
          userEmail: lookupEmail.trim(),
        }),
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || 'Data permohonan refund tidak ditemukan.');
      }

      setStatusResult(data.data);
    } catch (err: any) {
      setLookupError(err.message || 'Gagal mengambil status permohonan.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#141413] flex flex-col justify-between font-sans">
      <Header user={user} onLogout={logout} />

      <main className="flex-1 max-w-[1360px] w-full mx-auto border-x border-[#DFDDD6] px-5 sm:px-8 lg:px-10 pt-24 sm:pt-28 pb-16">
        <div className="mb-10 space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#141413] m-0">
            • Layanan Pembatalan
          </p>
          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.04em] text-[#141413] leading-[0.96] max-w-3xl m-0">
            Pengajuan &amp; Pemantauan Refund Tiket
          </h1>
          <p className="text-sm sm:text-base text-[#52514D] max-w-2xl leading-relaxed">
            Pengembalian dana dapat diajukan secara langsung tanpa perlu login. Verifikasi keamanan diproses menggunakan kode OTP 6-digit yang dikirim ke email pemesan tiket.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Layanan refund tiket"
          className="flex flex-wrap items-center gap-x-5 gap-y-1 sm:gap-8 border-b border-[#DFDDD6] mb-8"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'request'}
            onClick={() => { setActiveTab('request'); setErrorMsg(null); setSuccessMsg(null); }}
            className={`min-h-[44px] text-[11px] sm:text-xs font-bold uppercase tracking-[0.06em] sm:tracking-[0.12em] pb-3.5 pt-2 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'request'
                ? 'text-[#141413] border-[#141413]'
                : 'text-[#6E6D68] hover:text-[#141413] border-transparent'
            }`}
          >
            01. Ajukan Refund Baru
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'status'}
            onClick={() => { setActiveTab('status'); setLookupError(null); }}
            className={`min-h-[44px] text-[11px] sm:text-xs font-bold uppercase tracking-[0.06em] sm:tracking-[0.12em] pb-3.5 pt-2 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'status'
                ? 'text-[#141413] border-[#141413]'
                : 'text-[#6E6D68] hover:text-[#141413] border-transparent'
            }`}
          >
            02. Pantau Status Refund
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            {activeTab === 'request' && (
              <div className="space-y-6">
                {step < 3 && (
                  <div className="flex flex-wrap items-center gap-3 sm:gap-6 border-b border-[#DFDDD6] pb-5 text-xs uppercase tracking-[0.12em]">
                    <div className={`flex items-center gap-2.5 ${step >= 1 ? 'text-[#141413] font-bold' : 'text-[#6E6D68]'}`}>
                      <span
                        className={`text-xs font-mono px-2.5 py-0.5 rounded-none border ${
                          step >= 1 ? 'border-[#141413] text-[#141413] bg-[#D4FF2A]' : 'border-[#DFDDD6] text-[#6E6D68]'
                        }`}
                      >
                        01
                      </span>
                      <span>Validasi Tiket</span>
                    </div>
                    <span className="text-[#DFDDD6]" aria-hidden="true">/</span>
                    <div className={`flex items-center gap-2.5 ${step >= 2 ? 'text-[#141413] font-bold' : 'text-[#6E6D68]'}`}>
                      <span
                        className={`text-xs font-mono px-2.5 py-0.5 rounded-none border ${
                          step >= 2 ? 'border-[#141413] text-[#141413] bg-[#D4FF2A]' : 'border-[#DFDDD6] text-[#6E6D68]'
                        }`}
                      >
                        02
                      </span>
                      <span>OTP &amp; Rekening Transfer</span>
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div role="alert" className="p-4 rounded-none border border-[#C81E1E] bg-[#C81E1E]/10 text-[#C81E1E] text-sm flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 shrink-0 text-[#C81E1E] mt-0.5" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}
                {successMsg && step === 2 && (
                  <div role="status" className="p-4 rounded-none border border-[#156E3F] bg-[#156E3F]/10 text-[#156E3F] text-sm flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-[#156E3F] mt-0.5" aria-hidden="true" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {step === 1 && (
                  <form onSubmit={handleRequestOTP} className="rounded-none border border-[#141413] bg-white p-5 sm:p-7 space-y-5">
                    <TextInputField
                      theme="light"
                      label="Kode Pesanan (Order Code)"
                      required
                      placeholder="Contoh: SYM-893472"
                      value={orderCode}
                      onValueChange={(v) => setOrderCode(v.toUpperCase())}
                      hint="Kode unik transaksi yang tercantum pada E-Ticket resmi SymphoniaTic Anda."
                      className="font-mono uppercase"
                    />

                    <TextInputField
                      theme="light"
                      label="Email Pemegang Tiket"
                      type="email"
                      required
                      placeholder="nama@domain.com"
                      value={userEmail}
                      onValueChange={setUserEmail}
                      hint="Email yang dimasukkan saat menyelesaikan pemesanan tiket."
                    />

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[48px] bg-[#D4FF2A] text-[#141413] border border-[#141413] hover:bg-[#C2EE1A] font-bold uppercase tracking-wider py-3 px-6 text-xs transition-colors flex items-center justify-center gap-2.5 rounded-none disabled:opacity-50"
                    >
                      {loading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Memverifikasi Kode Pesanan...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                          <span>Minta Kode Verifikasi OTP Email</span>
                          <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </form>
                )}

                {step === 2 && (
                  <form onSubmit={handleSubmitRefund} className="rounded-none border border-[#141413] bg-white p-5 sm:p-7 space-y-6">
                    <div className="p-4 border border-[#DFDDD6] bg-[#F4F3EF] space-y-3 rounded-none">
                      <TextInputField
                        theme="light"
                        label="Kode Verifikasi OTP (6-Digit)"
                        maxLength={6}
                        required
                        placeholder="123456"
                        value={otpCode}
                        onValueChange={(v) => setOtpCode(v.replace(/\D/g, ''))}
                        className="text-xl font-mono tracking-[0.5em] text-center"
                      />
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#52514D]">
                        <span>Kode OTP berlaku 10 menit.</span>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleRequestOTP(undefined, { preserveForm: true })}
                          className="min-h-[44px] text-[#141413] underline hover:opacity-80 disabled:opacity-40 bg-transparent border-none p-0 text-left sm:text-right font-bold"
                        >
                          Kirim Ulang OTP
                        </button>
                      </div>
                    </div>

                    {destinationPlan?.original.available && mode === 'original' ? (
                      destinationPlan.original.accountSource !== 'none' ? (
                        <div
                          data-testid="refund-destination-summary"
                          className="p-4 sm:p-5 bg-[#F4F3EF] border border-[#141413] rounded-none space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#156E3F]">
                              Tujuan Refund Otomatis (Metode Bayar Awal)
                            </span>
                            <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 bg-[#D4FF2A] text-[#141413] border border-[#141413]">
                              Terisi Otomatis
                            </span>
                          </div>
                          <div className="space-y-1 text-sm">
                            <p className="font-bold text-[#141413] m-0">
                              {destinationPlan.original.bankName}
                            </p>
                            <p className="font-mono font-semibold text-[#141413] m-0 tabular-nums">
                              {originalAccount}
                            </p>
                            <p className="text-xs text-[#52514D] m-0">
                              a.n. {originalHolder}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-[#DFDDD6] flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-[#52514D]">Cukup masukkan OTP 6-digit di atas untuk melanjutkan.</span>
                            <button
                              type="button"
                              data-testid="refund-mode-other"
                              onClick={() => switchRefundMode('other')}
                              className="min-h-[44px] font-bold text-[#141413] underline hover:opacity-80 bg-transparent border-none p-0"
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
                                {destinationPlan.original.bankName}
                              </span>
                            </div>
                            <button
                              type="button"
                              data-testid="refund-mode-other"
                              onClick={() => switchRefundMode('other')}
                              className="min-h-[44px] text-xs font-bold text-[#141413] underline hover:opacity-80 bg-transparent border-none p-0"
                            >
                              Gunakan rekening lain
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <label htmlFor={accountNoId} className="block text-xs font-bold uppercase tracking-wider text-[#141413]">
                                Nomor {destinationPlan.original.bankName} yang dipakai membayar <span className="text-[#C81E1E]">*</span>
                              </label>
                              <div className="relative">
                                <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E6D68] pointer-events-none" strokeWidth={1.8} aria-hidden="true" />
                                <input
                                  ref={accountInputRef}
                                  id={accountNoId}
                                  data-testid="refund-account-input"
                                  type="tel"
                                  inputMode="numeric"
                                  required
                                  placeholder="Contoh: 081234567890"
                                  value={originalAccount}
                                  onChange={(e) => setOriginalAccount(e.target.value)}
                                  className={`${fieldInputLight} pl-10 font-mono`}
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label htmlFor={accountHolderId} className="block text-xs font-bold uppercase tracking-wider text-[#141413]">
                                Nama Pemilik Akun <span className="text-[#C81E1E]">*</span>
                              </label>
                              <div className="relative">
                                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E6D68] pointer-events-none" strokeWidth={1.8} aria-hidden="true" />
                                <input
                                  id={accountHolderId}
                                  data-testid="refund-holder-input"
                                  type="text"
                                  required
                                  placeholder="Nama sesuai akun e-wallet"
                                  value={originalHolder}
                                  onChange={(e) => setOriginalHolder(e.target.value)}
                                  className={`${fieldInputLight} pl-10`}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    ) : (
                      <>
                        {destinationPlan?.original.available && (
                          <div className="p-3 bg-[#F4F3EF] border border-[#DFDDD6] flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-[#52514D]">
                              Pembayaran awal menggunakan {destinationPlan.original.bankName}.
                            </span>
                            <button
                              type="button"
                              data-testid="refund-mode-original"
                              onClick={() => switchRefundMode('original')}
                              className="min-h-[44px] font-bold text-[#141413] underline hover:opacity-80 bg-transparent border-none p-0"
                            >
                              Pakai metode bayar awal ({destinationPlan.original.bankName})
                            </button>
                          </div>
                        )}

                        {!destinationPlan?.original.available && paymentHint?.paymentMethod && (
                          <div className="p-3 bg-[#F4F3EF] border border-[#DFDDD6] text-xs text-[#52514D] leading-relaxed">
                            Pesanan awal dibayar melalui{' '}
                            <strong className="text-[#141413]">
                              {describePaymentMethod(paymentHint.paymentMethod, 'ISSUED')}
                            </strong>.
                            {paymentHint.defaultBankName
                              ? ` Bank tujuan telah disarankan ke ${paymentHint.defaultBankName}, silakan lengkapi atau ubah sesuai kebutuhan Anda.`
                              : ' Silakan lengkapi tujuan pengembalian dana Anda di bawah.'}
                          </div>
                        )}

                        <div className="space-y-3">
                          <label htmlFor={bankInputId} className="block text-xs font-bold uppercase tracking-wider text-[#141413]">
                            Bank / E-Wallet Tujuan Pengembalian Dana <span className="text-[#C81E1E]">*</span>
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {BANK_PRESETS.map((bp) => (
                              <button
                                key={bp.code}
                                type="button"
                                onClick={() => setOtherBankName(bp.name)}
                                className={`min-h-[44px] py-2 px-3 text-xs font-bold border rounded-none transition-colors text-center ${
                                  otherBankName === bp.name
                                    ? 'border-[#141413] bg-[#D4FF2A] text-[#141413]'
                                    : 'border-[#DFDDD6] bg-[#F4F3EF] text-[#141413] hover:border-[#141413]'
                                }`}
                              >
                                {bp.name}
                              </button>
                            ))}
                          </div>

                          <input
                            id={bankInputId}
                            type="text"
                            required
                            placeholder="Atau tuliskan nama bank lain (Contoh: Bank Danamon)"
                            value={otherBankName}
                            onChange={(e) => setOtherBankName(e.target.value)}
                            className={fieldInputLight}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label htmlFor={accountNoId} className="block text-xs font-bold uppercase tracking-wider text-[#141413]">
                              Nomor Rekening / E-Wallet <span className="text-[#C81E1E]">*</span>
                            </label>
                            <div className="relative">
                              <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E6D68] pointer-events-none" strokeWidth={1.8} aria-hidden="true" />
                              <input
                                ref={accountInputRef}
                                id={accountNoId}
                                data-testid="refund-account-input"
                                type="text"
                                inputMode="numeric"
                                required
                                placeholder="1234567890"
                                value={otherAccount}
                                onChange={(e) => setOtherAccount(e.target.value)}
                                className={`${fieldInputLight} pl-10 font-mono`}
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label htmlFor={accountHolderId} className="block text-xs font-bold uppercase tracking-wider text-[#141413]">
                              Nama Pemilik Rekening <span className="text-[#C81E1E]">*</span>
                            </label>
                            <div className="relative">
                              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E6D68] pointer-events-none" strokeWidth={1.8} aria-hidden="true" />
                              <input
                                id={accountHolderId}
                                data-testid="refund-holder-input"
                                type="text"
                                required
                                placeholder="Nama sesuai rekening"
                                value={otherHolder}
                                onChange={(e) => setOtherHolder(e.target.value)}
                                className={`${fieldInputLight} pl-10`}
                              />
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    <TextAreaField
                      theme="light"
                      label="Alasan Pembatalan (Opsional)"
                      rows={3}
                      placeholder="Tuliskan catatan alasan permohonan refund..."
                      value={reason}
                      onValueChange={setReason}
                    />

                    <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="sm:w-1/3 min-h-[48px] bg-[#F4F3EF] border border-[#141413] text-[#141413] hover:bg-[#EAE8E1] font-bold uppercase tracking-wider py-3 px-5 text-xs transition-colors rounded-none"
                      >
                        Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="sm:w-2/3 min-h-[48px] bg-[#D4FF2A] text-[#141413] border border-[#141413] hover:bg-[#C2EE1A] font-bold uppercase tracking-wider py-3 px-6 text-xs transition-colors flex items-center justify-center gap-2 rounded-none disabled:opacity-50"
                      >
                        {loading ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                            <span>Memproses Pengajuan...</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                            <span>Kirim Permohonan Refund</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {step === 3 && submittedData && (
                  <div className="p-6 sm:p-8 rounded-none border border-[#141413] bg-white space-y-6">
                    <div className="flex items-center gap-3 text-[#141413]">
                      <CheckCircle2 className="w-6 h-6 text-[#156E3F] shrink-0" strokeWidth={2} aria-hidden="true" />
                      <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight m-0">
                        Permohonan Refund Berhasil Dicatat
                      </h2>
                    </div>

                    <p className="text-sm text-[#52514D] leading-relaxed m-0">
                      Permohonan pengembalian dana untuk Kode Pesanan <strong className="text-[#141413] font-mono">{submittedData.orderCode}</strong> telah tersimpan untuk ditinjau tim Finance SymphoniaTic.
                    </p>

                    <div className="border border-[#DFDDD6] bg-[#F4F3EF] rounded-none p-5 space-y-3 text-sm">
                      <div className="flex justify-between items-center border-b border-[#DFDDD6] pb-3">
                        <span className="text-xs text-[#6E6D68] uppercase tracking-wider font-mono">Resi Pengajuan</span>
                        <span className="px-2.5 py-1 rounded-none border border-[#8A5A00]/30 text-[#8A5A00] text-xs font-mono uppercase bg-[#8A5A00]/10 font-bold">
                          PENDING REVIEW
                        </span>
                      </div>

                      <div data-testid="refund-destination-summary" className="space-y-2.5 pt-1">
                        <div className="flex justify-between gap-4">
                          <span className="text-[#52514D]">Kode Pesanan</span>
                          <span className="text-[#141413] font-mono font-bold">{submittedData.orderCode}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-[#52514D]">Bank / E-Wallet Tujuan</span>
                          <span className="text-[#141413] text-right font-semibold">{submittedData.bankName}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-[#52514D]">Nomor Rekening</span>
                          <span className="text-[#141413] font-mono">{maskPaymentAccount(submittedData.accountNumber)}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-[#52514D]">Atas Nama Rekening</span>
                          <span className="text-[#141413] text-right font-semibold">{submittedData.accountHolder}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setStep(1);
                          setSubmittedData(null);
                          setOrderCode('');
                          setUserEmail('');
                          setOtpCode('');
                          setReason('');
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className="min-h-[46px] bg-white border border-[#141413] text-[#141413] hover:bg-[#EAE8E1] font-bold uppercase tracking-wider py-3 px-6 text-xs transition-colors rounded-none"
                      >
                        Ajukan Refund Lain
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('status');
                          setLookupCode(submittedData.orderCode);
                          setLookupEmail(userEmail);
                        }}
                        className="min-h-[46px] bg-[#141413] text-[#D4FF2A] hover:bg-[#2A2A28] font-bold uppercase tracking-wider py-3 px-6 text-xs transition-colors rounded-none"
                      >
                        Pantau Status Refund
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'status' && (
              <div className="space-y-6">
                <form onSubmit={handleCheckStatus} className="rounded-none border border-[#141413] bg-white p-5 sm:p-7 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <TextInputField
                      theme="light"
                      label="Kode Pesanan (Order Code)"
                      required
                      placeholder="Contoh: SYM-893472"
                      value={lookupCode}
                      onValueChange={(v) => setLookupCode(v.toUpperCase())}
                      className="font-mono uppercase"
                    />
                    <TextInputField
                      theme="light"
                      label="Email Pemegang Tiket"
                      type="email"
                      required
                      placeholder="nama@domain.com"
                      value={lookupEmail}
                      onValueChange={setLookupEmail}
                    />
                  </div>

                  {lookupError && (
                    <div role="alert" className="p-4 rounded-none border border-[#C81E1E] bg-[#C81E1E]/10 text-[#C81E1E] text-sm flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 shrink-0 text-[#C81E1E] mt-0.5" aria-hidden="true" />
                      <span>{lookupError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="w-full min-h-[48px] bg-[#D4FF2A] text-[#141413] border border-[#141413] hover:bg-[#C2EE1A] font-bold uppercase tracking-wider py-3 px-6 text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 rounded-none"
                  >
                    {lookupLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Mencari Data Refund...</span>
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                        <span>Cek Status Permohonan</span>
                      </>
                    )}
                  </button>
                </form>

                {statusResult && statusResult.refundDetail && (
                  <div className="rounded-none border border-[#141413] bg-white p-6 sm:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#DFDDD6] pb-5">
                      <div>
                        <span className="text-xs text-[#6E6D68] uppercase tracking-wider font-mono block mb-1">
                          Kode Pesanan Tiket
                        </span>
                        <h3 className="text-2xl font-mono text-[#141413] font-bold m-0">
                          {statusResult.refundDetail.orderCode}
                        </h3>
                      </div>

                      <div>
                        {statusResult.refundDetail.status === 'PENDING' && (
                          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none border border-[#8A5A00]/30 text-[#8A5A00] text-xs font-mono uppercase bg-[#8A5A00]/10 font-bold">
                            <Clock className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                            <span>PENDING REVIEW</span>
                          </span>
                        )}
                        {(statusResult.refundDetail.status === 'APPROVED' || statusResult.refundDetail.status === 'COMPLETED') && (
                          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none border border-[#156E3F]/30 text-[#156E3F] bg-[#156E3F]/10 text-xs font-mono uppercase font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                            <span>REFUND DISETUJUI</span>
                          </span>
                        )}
                        {statusResult.refundDetail.status === 'REJECTED' && (
                          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none border border-[#C81E1E]/30 text-[#C81E1E] bg-[#C81E1E]/10 text-xs font-mono uppercase font-bold">
                            <XCircle className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                            <span>PERMOHONAN DITOLAK</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div className="space-y-1">
                        <span className="text-[#6E6D68] block text-xs">Pertunjukan</span>
                        <span className="text-[#141413] block font-bold">{statusResult.refundDetail.eventTitle || '-'}</span>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[#6E6D68] block text-xs">Kategori &amp; Jumlah</span>
                        <span className="text-[#141413] block font-semibold">
                          {statusResult.refundDetail.categoryName || '-'} ({statusResult.refundDetail.quantity || 1} Tiket)
                        </span>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[#6E6D68] block text-xs">Nominal Pengembalian</span>
                        <span className="text-[#141413] font-mono text-base block font-bold tabular-nums">
                          {formatIDR(statusResult.refundDetail.refundAmount)}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[#6E6D68] block text-xs">Rekening Tujuan</span>
                        <span className="text-[#141413] font-mono block">
                          {statusResult.refundDetail.bankName} - {statusResult.refundDetail.accountNumber} ({statusResult.refundDetail.accountHolder})
                        </span>
                      </div>
                    </div>

                    {statusResult.refundDetail.adminNote && (
                      <div className="p-4 rounded-none border border-[#DFDDD6] bg-[#F4F3EF] text-sm space-y-1.5">
                        <span className="text-[#6E6D68] uppercase tracking-wider text-xs font-bold block">Catatan Tim Finance</span>
                        <p className="text-[#141413] m-0 leading-relaxed">{statusResult.refundDetail.adminNote}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="lg:col-span-5 space-y-5">
            <div className="p-5 sm:p-6 border border-[#DFDDD6] bg-white space-y-4 rounded-none">
              <div className="flex items-center gap-2.5 text-[#141413] font-bold text-xs uppercase tracking-wider">
                <Info className="w-4 h-4 text-[#141413] shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Syarat &amp; Ketentuan Kelayakan Refund</span>
              </div>
              <ul className="space-y-3 text-xs sm:text-sm text-[#52514D] leading-relaxed list-disc pl-5 m-0">
                <li>
                  Status pesanan harus dalam keadaan aktif (<strong className="text-[#141413]">ISSUED</strong>, <strong className="text-[#141413]">VERIFIED</strong>, atau <strong className="text-[#141413]">REMINDED</strong>).
                </li>
                <li>
                  Tiket belum pernah digunakan untuk pemindaian gate check-in di lokasi venue.
                </li>
                <li>
                  Verifikasi keamanan dilakukan menggunakan kode OTP 6 digit yang dikirim ke email pemesan.
                </li>
                <li>
                  Peninjauan dan pencairan dana ke rekening tujuan dilakukan oleh tim Finance dalam 1 hingga 3 hari kerja.
                </li>
              </ul>
            </div>

            <div className="p-5 sm:p-6 border border-[#141413] bg-[#141413] text-[#F4F3EF] space-y-3 rounded-none">
              <h2 className="font-display text-xl font-extrabold text-[#F4F3EF] m-0">
                Butuh Mengecek Kode Pesanan?
              </h2>
              <p className="text-xs text-[#B8B6AE] leading-relaxed m-0">
                Anda dapat melihat kembali detail tiket dan kode pesanan SYM-XXXXXX di halaman Cek E-Ticket atau Dashboard akun Anda.
              </p>
              <a
                href="/redeem"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-none bg-[#D4FF2A] text-xs font-bold uppercase tracking-wider text-[#141413] hover:bg-[#C2EE1A] transition-colors"
              >
                Buka Portal Cek E-Ticket
              </a>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export const RefundPage: React.FC = () => (
  <AuthProvider>
    <RefundPageContent />
  </AuthProvider>
);
