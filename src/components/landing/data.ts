import { calculateDefaultOpenGate, generateDynamicRundown } from '@/lib/timeUtils';
import { normalizeTicketScanPayload } from '@/lib/qrPayload';

export interface APIResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  error?: string;
}

export interface TicketCategory {
  id: string;
  name: string;
  price: number;
  quota: number;
  remainingQuota?: number;
  benefits: string[];
}

export interface RundownItem {
  time: string;
  activity: string;
}

export interface EventItem {
  id: string | number;
  title: string;
  subtitle: string;
  artist: string;
  conductor: string;
  venue: string;
  address: string;
  googleMapsUrl?: string;
  date: string;
  time: string;
  openGate: string;
  category: string;
  categoryBadgeColor: string;
  image: string;
  audioUrl: string;
  organizer: string;
  description: string;
  rundown: RundownItem[];
  categories: TicketCategory[];
  isClosed?: boolean;
  status?: 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED' | 'COMPLETED';
  cancellationReason?: string;
  rescheduleReason?: string;
  originalDate?: string;
  originalTime?: string;
  statusUpdatedAt?: string;
  eventDateTime?: string;
  salesEndAt?: string;
}
 
export interface SeatItem {
  id: string;
  eventId: string;
  categoryId: string;
  seatCode: string;
  rowLabel: string;
  seatNumber: number;
  orderId?: string;
  status: 'AVAILABLE' | 'BOOKED';
}

export interface TicketItem {
  seatCode: string;
  attendeeName: string;
  qrCode: string;
  status: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  eventId: string;
  eventStatus?: 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED' | 'COMPLETED';
  eventTitle: string;
  artist: string;
  venue: string;
  date: string;
  categoryName: string;
  quantity: number;
  totalPrice: number;
  promoCode?: string;
  discountAmount?: number;
  userName: string;
  userEmail: string;
  qrCode: string;
  seatNumbers?: string;
  attendeeNames?: string;
  checkedInSeats?: string;
  checkedInAt?: string;
  checkedInSeat?: string;
  checkedInAttendee?: string;
  tickets?: TicketItem[];
  status: string;
  paymentMethod: string;
  paymentAccount?: string;
  paymentAccountHolder?: string;
  snapToken?: string;
  snapRedirectUrl?: string;
  midtransTransactionId?: string;
  midtransPaymentType?: string;
  paymentStatus?: string;
  paidAt?: string;
  paymentExpiredAt?: string;
  createdAt: string;
  userId?: string;
  openGate?: string;
  eventTime?: string;
  venueAddress?: string;
}

export type AdminRole = 'SUPER_ADMIN' | 'ADMIN' | 'PETUGAS';

export interface StaffMember {
  id: string;
  username: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStaffPayload {
  username: string;
  name: string;
  email: string;
  password: string;
  role: AdminRole;
  isActive?: boolean;
}

export interface UpdateStaffPayload {
  name: string;
  email: string;
  role: AdminRole;
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetResource: string;
  details: string;
  ipAddress: string;
  category?: 'OPERATIONAL' | 'AUTH' | 'SECURITY' | string;
  severity?: 'INFO' | 'WARN' | 'CRITICAL' | string;
  statusCode?: number;
  userAgent?: string;
  createdAt: string;
}

export interface AuditLogSearchParams {
  category?: string;
  severity?: string;
  action?: string;
  role?: string;
  ip?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogPageData {
  items: AuditLogItem[];
  total: number;
  page: number;
  limit: number;
}

export interface BlockedIPItem {
  id: string;
  ipAddress: string;
  reason: string;
  blockedBy: string;
  isAuto: boolean;
  isActive: boolean;
  expiresAt?: string;
  createdAt: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN' | 'PETUGAS';
  isVerified: boolean;
  emailPromoOptOut?: boolean;
  defaultRefundBank?: string;
  defaultRefundAccount?: string;
  defaultRefundHolder?: string;
  createdAt: string;
  updatedAt: string;
}

import type { PaymentMethodCode, PaymentMethodOption } from '@/lib/paymentUtils';
export {
  PAYMENT_METHODS,
  isEWalletPaymentMethod,
  formatPaymentMethodLabel,
  defaultBankNameFromPaymentMethod,
  maskPaymentAccount,
  generateDummyVANumber,
} from '@/lib/paymentUtils';
export type { PaymentMethodCode, PaymentMethodOption };

export interface AuthResponseData {
  token: string;
  user: UserRecord;
}

export interface UserDashboardSummary {
  totalTicketsBought: number;
  upcomingEventsCount: number;
  pastEventsCount: number;
  activeRefundsCount: number;
}

export interface RefundRecord {
  id: string;
  orderCode: string;
  userEmail?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'WITHDRAWN';
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  reason: string;
  amount?: number;
  refundAmount?: number;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GateAttendanceSummary {
  totalTicketsIssued: number;
  totalCheckedIn: number;
  remainingCheckIn: number;
  checkInPercentage: number;
}

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export const formatIDR = (amount: number | string | null | undefined): string => {
  let num = 0;
  if (typeof amount === 'number') {
    num = isNaN(amount) ? 0 : amount;
  } else if (typeof amount === 'string') {
    num = parseFloat(amount) || 0;
  }
  return idrFormatter.format(num);
};

export const formatTime = (secs: number): string => {
  if (!secs || isNaN(secs) || secs <= 0) return '0:00';
  const mins = Math.floor(secs / 60);
  const remainingSecs = Math.floor(secs % 60);
  return `${mins}:${remainingSecs < 10 ? '0' : ''}${remainingSecs}`;
};

export const CONCERT_EVENTS: EventItem[] = [
  {
    id: 1,
    title: "Symphony No. 5 in C minor",
    subtitle: "Opus 67: I. Allegro con brio Masterpiece",
    artist: "Royal Philharmonic Orchestra & Jakarta Choral Society",
    conductor: "Maestro Alexander Vance",
    venue: "Aula Simfonia Jakarta",
    address: "Jl. Industri Blok B14 No.1, Kemayoran, Jakarta Pusat 10720",
    date: "Sabtu, 18 April 2027",
    time: "19:30 WIB",
    openGate: "18:00 WIB",
    category: "SIMFONI",
    categoryBadgeColor: "bg-white/10 text-white border-white/20",
    image: "/images/concerts/symphony-no-5.jpg",
    audioUrl: "/audio/Ludwig van Beethoven - Symphony n.5 in C minor, Op.67, I.Allegro con brio.mp3",
    organizer: "Royal Philharmonic Foundation & SymphoniaTic Events",
    description: "Mahakarya simfoni Ludwig van Beethoven yang sangat terkenal. Menampilkan irama 4 ketukan ikonik Allegro con brio dengan kolaborasi 90 musisi orkestra simfoni profesional.",
    rundown: [
      { time: "18:00 WIB", activity: "Pemeriksaan E-Ticket & Registrasi Open Gate" },
      { time: "19:00 WIB", activity: "Pintu Main Hall Dibuka & Pre-Concert Presentation" },
      { time: "19:30 WIB", activity: "Babak I: Movement I (Allegro con brio)" },
      { time: "20:30 WIB", activity: "Istirahat / Intermission (20 Menit)" },
      { time: "20:50 WIB", activity: "Babak II: Movement II & III Finale" },
      { time: "21:45 WIB", activity: "Selesai & Sesi Foto Konduktor" },
    ],
    categories: [
      { id: "c1-vip", name: "VIP Orchestral Pit", price: 750000, quota: 14, benefits: ["Baris Depan Tengah", "Welcome Drink & Cocktail Lounge", "Buku Program Eksklusif", "Meet & Greet Konduktor"] },
      { id: "c1-cat1", name: "CAT 1 Grand Tier", price: 450000, quota: 24, benefits: ["Balkon Tengah Akustik Jernih", "Tempat Duduk Bernomor", "Digital Event Guide"] },
      { id: "c1-fest", name: "Festival Stalls", price: 300000, quota: 50, benefits: ["Lantai Utama View Langsung", "Tempat Duduk Teratur"] },
    ],
  },
  {
    id: 2,
    title: "Viva La Vida (Orchestra Festa)",
    subtitle: "Coldplay & Oasis Band Music Orchestra Celebration",
    artist: "Vivaldi & Band Orchestra Ensemble",
    conductor: "Violinis Utama Iskandar Widjaja",
    venue: "TIM Concert Hall (Taman Ismail Marzuki)",
    address: "Jl. Cikini Raya No.73, Menteng, Jakarta Pusat",
    date: "Minggu, 19 April 2027",
    time: "20:00 WIB",
    openGate: "18:30 WIB",
    category: "KAMAR MUSIK",
    categoryBadgeColor: "bg-white/10 text-white border-white/20",
    image: "/images/concerts/viva-la-vida.jpg",
    audioUrl: "/audio/coldplay - Viva La Vida I COLDPLAY & OASIS AND BAND MUSIC ORCHESTRA FESTA.mp3",
    organizer: "Jakarta Chamber Society & Modern Orchestra",
    description: "Reinterpretasi megah lagu hit Viva La Vida yang dibawakan oleh gabungan tim orkestra simfoni dan ansambel string modern.",
    rundown: [
      { time: "18:30 WIB", activity: "Open Gate & Registrasi Ulang E-Ticket" },
      { time: "19:30 WIB", activity: "Pengenalan Karya & Pengantar Neoklasik" },
      { time: "20:00 WIB", activity: "Pertunjukan Utama Viva La Vida Orchestra" },
      { time: "21:00 WIB", activity: "Pertunjukan Sesi II Band Symphony" },
      { time: "22:00 WIB", activity: "Penutupan & Sesi Tanya Jawab Musik" },
    ],
    categories: [
      { id: "c2-vip", name: "VIP Front Row", price: 850000, quota: 5, benefits: ["Baris Utama Depan Panggung", "Merchandise Kaos Eksklusif", "Akses VIP Lounge"] },
      { id: "c2-cat1", name: "CAT 1 Main Hall", price: 500000, quota: 120, benefits: ["Area Utama Hall", "Pandangan Jelas Ke Musisi"] },
    ],
  },
  {
    id: 3,
    title: "The Winner Takes It All (Epic Orchestra)",
    subtitle: "Pertunjukan Balet & Orkestra Epik Mahakarya ABBA",
    artist: "Grand Opera Orchestra & Jakarta Ballet Company",
    conductor: "Maestro David Chen",
    venue: "JIExpo Symphony Hall",
    address: "Gedung Pusat Niaga Pekan Raya Jakarta, Kemayoran, Jakarta Pusat",
    date: "Jumat, 24 April 2027",
    time: "19:00 WIB",
    openGate: "17:30 WIB",
    category: "BALET & OPERA",
    categoryBadgeColor: "bg-white/10 text-white border-white/20",
    image: "/images/concerts/winner-takes-it-all.jpg",
    audioUrl: "/audio/ABBA - The Winner Takes It All  Epic Orchestra (2020).mp3",
    organizer: "Indonesian Classical Ballet Theatre",
    description: "Aransemen epik orkestra dari lagu legendaris ABBA 'The Winner Takes It All' diiringi koreografi tarian balet simfoni kolosal.",
    rundown: [
      { time: "17:30 WIB", activity: "Open Gate & Booth Merchandise Balet" },
      { time: "19:00 WIB", activity: "Babak I: Epic Orchestra Suite Act 1" },
      { time: "20:15 WIB", activity: "Istirahat (15 Menit)" },
      { time: "20:30 WIB", activity: "Babak II: Winner Takes It All Highlights" },
      { time: "21:30 WIB", activity: "Penutupan & Curtain Call" },
    ],
    categories: [
      { id: "c3-vip", name: "Royal Box VIP", price: 600000, quota: 8, benefits: ["Balkon Khusus Royal Box", "Foto Bersama Prima Ballerina", "Snack Box Premium"] },
      { id: "c3-cat1", name: "CAT 1 Balcony", price: 350000, quota: 12, benefits: ["Perspektif Panorama Atas", "Kursi Empuk Busa"] },
    ],
  },
  {
    id: 4,
    title: "Laskar Pelangi (TRUST Symphony)",
    subtitle: "Konser Simfoni Mahakarya Kebangsaan Indonesia",
    artist: "TRUST (Trinity Youth Symphony Orchestra)",
    conductor: "Dr. Nathania Karina",
    venue: "Aula Simfonia Jakarta",
    address: "Jl. Industri Blok B14 No.1, Kemayoran, Jakarta Pusat",
    date: "Sabtu, 2 Mei 2027",
    time: "19:00 WIB",
    openGate: "17:30 WIB",
    category: "NUSANTARA SYMPHONY",
    categoryBadgeColor: "bg-white/10 text-white border-white/20",
    image: "/images/concerts/laskar-pelangi.jpg",
    audioUrl: "/audio/Laskar Pelangi  TRUST (Trinity Youth Symphony Orchestra).mp3",
    organizer: "TRUST Orchestra & SymphoniaTic Events",
    description: "Aransemen orkestra simfoni memukau dari lagu kebangsaan legendaris Laskar Pelangi karya Nidji, dibawakan secara megah oleh Trinity Youth Symphony Orchestra.",
    rundown: [
      { time: "17:30 WIB", activity: "Open Gate & Booth Merchandise Nusantara" },
      { time: "19:00 WIB", activity: "Babak I: Simfoni Pemuda & Lagu Nusantara" },
      { time: "20:15 WIB", activity: "Istirahat (15 Menit)" },
      { time: "20:30 WIB", activity: "Babak II: Pertunjukan Utama Laskar Pelangi Symphony" },
      { time: "21:45 WIB", activity: "Selesai & Sesi Foto Musisi" },
    ],
    categories: [
      { id: "c4-vip", name: "VIP Nusantara Pit", price: 650000, quota: 10, benefits: ["Baris VIP Depan Panggung", "Buku Program & Tanda Tangan Konduktor"] },
      { id: "c4-cat1", name: "CAT 1 Main Tier", price: 400000, quota: 30, benefits: ["Balkon Akustik Jernih", "Tempat Duduk Bernomor"] },
    ],
  },
];

export const ARTISTS_LINEUP = [
  { name: "Royal Philharmonic Orchestra", genre: "Orkestra Simfoni Utama", image: "/images/concerts/symphony-no-5.jpg", shows: "12 Konser Musim Ini" },
  { name: "Vienna Choir Soloists", genre: "Paduan Suara Koral & Opera", image: "/images/venues/tim-hall.jpg", shows: "8 Pertunjukan Mandiri" },
  { name: "Max Richter & Chamber Group", genre: "Neoklasik & Musik Ambient", image: "/images/textures/cello-stage.jpg", shows: "6 Tur Spesial" },
  { name: "London Symphony Orchestra", genre: "Simfoni Internasional", image: "/images/venues/aula-simfonia.jpg", shows: "15 Jadwal Dunia" },
];

export const FAQS = [
  { q: "Bagaimana cara mendapatkan E-Ticket setelah melakukan pemesanan?", a: "Setelah Anda mengonfirmasi pesanan tiket di web SymphoniaTic, sistem secara otomatis menerbitkan kode pesanan unik (contoh: SYM-893472) dan E-Ticket resmi yang dilengkapi Kode QR (QR-SYM-XXXXX). Anda dapat melihat dan menyimpan E-Ticket kapan saja di menu 'E-Ticket Saya'." },
  { q: "Berapa jumlah maksimal tiket yang dapat dibeli dalam 1 transaksi?", a: "Sesuai dengan aturan kuota resmi SymphoniaTic untuk mencegah percaloan, setiap transaksi dibatasi maksimal 4 tiket per akun/identitas pemesan." },
  { q: "Apakah E-Ticket perlu dicetak saat datang ke lokasi acara?", a: "Tidak perlu. Anda cukup menunjukkan gambar Kode QR E-Ticket langsung dari layar smartphone Anda di pintu masuk (Open Gate) untuk dipindai oleh pemindai petugas gate." },
  { q: "Bagaimana aturan pakaian (dress code) untuk konser simfoni?", a: "Pengunjung dianjurkan menggunakan pakaian Rapi & Sopan (Smart Casual, Batik, Formal, atau Gaun Malam). Tidak diperkenankan menggunakan celana pendek atau sandal jepit." },
];

export const NAV_PAGES = [
  { label: 'Jadwal Konser', href: '/events' },
  { label: 'Lokasi & Venue', href: '/events' },
  { label: 'Cek E-Ticket', href: '/redeem' },
  { label: 'Pengajuan Refund', href: '/refund' },
  { label: 'Syarat & Ketentuan', href: '#syarat-ketentuan' },
];

export interface AdminMetricsData {
  totalRevenue: number;
  ticketsSold: number;
  remainingQuota: number;
  totalEvents: number;
  totalOrders: number;
  eventStats?: { eventId: string; title: string; revenue: number; ticketsSold: number }[];
  recentOrders?: { id: string; orderCode: string; eventTitle: string; quantity: number; totalPrice: number; userName: string; status: string; createdAt: string }[];
  revenueTimeline?: { month: string; revenue: number; tickets: number }[];
  categoryDistribution?: { name: string; value: number; color?: string }[];
}

export interface CreateEventInput {
  title: string;
  artist: string;
  venue: string;
  date: string;
  time: string;
  category?: string;
  categoryBadgeColor?: string;
  image: string;
  audioUrl?: string;
  conductor?: string;
  openGate?: string;
  address?: string;
  organizer?: string;
  subtitle?: string;
  description: string;
  salesEndAt?: string | null;
  rundown?: RundownItem[];
  categories: { name: string; price: number; quota: number }[];
}

export const formatSalesEndLabel = (salesEndAt?: string): string => {
  if (!salesEndAt) return '';
  const date = new Date(salesEndAt);
  if (Number.isNaN(date.getTime())) return '';
  const formatted = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(date);
  return `${formatted.replace(/(\d{2})\.(\d{2})/, '$1:$2')} WIB`;
};

export const getApiBaseUrl = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.PUBLIC_API_BASE_URL) {
    return import.meta.env.PUBLIC_API_BASE_URL;
  }
  if (typeof window !== 'undefined' && (window as any).PUBLIC_API_BASE_URL) {
    return (window as any).PUBLIC_API_BASE_URL;
  }
  return 'http://localhost:8082/api/v1';
};

const deriveCategoryBenefits = (name: string, price: number): string[] => {
  const lower = name.toLowerCase();
  if (lower.includes('vip') || lower.includes('royal') || lower.includes('pit') || price >= 700000) {
    return ['Posisi Pandang Utama', 'Akses Lounge & Welcome Drink', 'Buku Program Eksklusif', 'Pass Digital QR'];
  }
  if (lower.includes('cat 1') || lower.includes('executive') || lower.includes('balcony') || lower.includes('grand') || price >= 450000) {
    return ['Akustik Jernih Area Utama', 'Tempat Duduk Bernomor', 'Panduan Acara Digital', 'Pass Digital QR'];
  }
  return ['Area Pertunjukan Utama', 'Tempat Duduk Teratur', 'Pass Digital QR'];
};

export const fetchEventsAPI = async (): Promise<EventItem[]> => {
  try {
    const res = await fetch(`${getApiBaseUrl()}/events`);
    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      return data.data.map((evt: any) => {
        const resolvedOpenGate =
          evt.openGate && String(evt.openGate).trim() !== ''
            ? String(evt.openGate).trim()
            : calculateDefaultOpenGate(evt.time);
        const resolvedRundown =
          Array.isArray(evt.rundown) && evt.rundown.length > 0
            ? evt.rundown
            : generateDynamicRundown(evt.time, resolvedOpenGate);

        return {
          id: evt.id,
          title: evt.title,
          subtitle: evt.subtitle || evt.artist || 'Pertunjukan Mahakarya Simfoni',
          artist: evt.artist,
          conductor: evt.conductor || '-',
          venue: evt.venue,
          address: evt.address || evt.venue,
          googleMapsUrl: evt.googleMapsUrl || '',
          date: evt.date,
          time: evt.time,
          openGate: resolvedOpenGate,
          category: evt.category || 'SIMFONI UTAMA',
          categoryBadgeColor: evt.categoryBadgeColor || 'bg-white/10 text-white border-white/20',
          image: evt.image || '/images/concerts/symphony-no-5.jpg',
          audioUrl: evt.audioUrl || '',
          organizer: evt.organizer || 'SymphoniaTic Production',
          description: evt.description,
          isClosed: Boolean(evt.isClosed),
          status: evt.status || 'SCHEDULED',
          cancellationReason: evt.cancellationReason || '',
          rescheduleReason: evt.rescheduleReason || '',
          originalDate: evt.originalDate || '',
          originalTime: evt.originalTime || '',
          statusUpdatedAt: evt.statusUpdatedAt || undefined,
          eventDateTime: evt.eventDateTime || undefined,
          salesEndAt: evt.salesEndAt || undefined,
          rundown: resolvedRundown,
          categories: (evt.categories || []).map((cat: any) => {
            const parsedPrice = typeof cat.price === 'string' ? parseFloat(cat.price) : (cat.price || 0);
            return {
              id: cat.id,
              name: cat.name,
              price: parsedPrice,
              quota: typeof cat.quota === 'string' ? parseInt(cat.quota, 10) : (cat.quota || 0),
              remainingQuota: typeof cat.remainingQuota === 'string' ? parseInt(cat.remainingQuota, 10) : (cat.remainingQuota ?? cat.quota ?? 0),
              benefits: Array.isArray(cat.benefits) && cat.benefits.length > 0
                ? cat.benefits
                : deriveCategoryBenefits(String(cat.name || ''), parsedPrice),
            };
          }),
        };
      });
    }
    return [];
  } catch (err) {
    console.error('Fetch events API error:', err);
    return [];
  }
};



const USER_TOKEN_KEY = 'symphoniatic_user_token';

export const getUserToken = (): string | null => {
  try {
    return typeof window !== 'undefined' ? localStorage.getItem(USER_TOKEN_KEY) : null;
  } catch { return null; }
};

export const setUserToken = (token: string) => {
  try { localStorage.setItem(USER_TOKEN_KEY, token); } catch {}
};

export const clearUserToken = () => {
  try { localStorage.removeItem(USER_TOKEN_KEY); } catch {}
};

export const getEventSeatsAPI = async (eventId: string): Promise<APIResponse<SeatItem[]>> => {
  const res = await fetch(`${getApiBaseUrl()}/events/${encodeURIComponent(eventId)}/seats`);
  return res.json();
};

export interface ValidatePromoResult {
  valid: boolean;
  code: string;
  description: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountAmount: number;
  finalTotal: number;
}

export interface PromotionItem {
  id: string;
  code: string;
  description: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  isMemberOnly: boolean;
  isActive: boolean;
  quota: number;
  remainingQuota: number;
  usedCount: number;
  validFrom: string;
  validUntil: string;
  createdAt?: string;
}

export interface PromoFormPayload {
  code: string;
  description: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  isMemberOnly: boolean;
  isActive: boolean;
  quota: number;
  validFrom: string;
  validUntil: string;
}

export const fetchActivePromosAPI = async (): Promise<PromotionItem[]> => {
  try {
    const res = await fetch(`${getApiBaseUrl()}/promos/active`);
    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      return data.data;
    }
    return [];
  } catch {
    return [];
  }
};

export const validatePromoAPI = async (
  promoCode: string,
  subtotal: number
): Promise<APIResponse<ValidatePromoResult>> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const userToken = getUserToken();
  if (userToken) {
    headers['Authorization'] = `Bearer ${userToken}`;
  }
  const res = await fetch(`${getApiBaseUrl()}/promos/validate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ promoCode, subtotal }),
  });
  return res.json();
};

export const createOrderAPI = async (payload: {
  eventId: string;
  ticketCategoryId: string;
  quantity: number;
  userName: string;
  userEmail: string;
  promoCode?: string;
  seatNumbers?: string[];
  attendeeNames?: string[];
  paymentMethod: PaymentMethodCode;
  paymentAccount?: string;
  paymentAccountHolder?: string;
}) => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const userToken = getUserToken();
  if (userToken) {
    headers['Authorization'] = `Bearer ${userToken}`;
  }
  const res = await fetch(`${getApiBaseUrl()}/orders`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const syncOrderPaymentAPI = async (orderCode: string) => {
  const res = await fetch(`${getApiBaseUrl()}/orders/${encodeURIComponent(orderCode)}/sync-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return res.json();
};

export const simulateSandboxPaymentAPI = async (
  orderCode: string,
  action: 'settlement' | 'expire' | 'cancel' = 'settlement'
) => {
  const res = await fetch(`${getApiBaseUrl()}/orders/${encodeURIComponent(orderCode)}/sandbox-simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  });
  return res.json();
};

export const cancelOrderAPI = async (orderCode: string, email?: string): Promise<APIResponse<OrderRecord>> => {
  const token = getUserToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${getApiBaseUrl()}/orders/${encodeURIComponent(orderCode)}/cancel`, {
    method: 'POST',
    headers,
    body: JSON.stringify(email ? { email } : {}),
  });
  return res.json();
};

export const withdrawRefundAPI = async (orderCode: string, email?: string): Promise<APIResponse<RefundRecord>> => {
  const token = getUserToken();
  if (token) {
    const res = await authFetch(`/user/orders/${encodeURIComponent(orderCode)}/refund/withdraw`, {
      method: 'POST',
      body: JSON.stringify(email ? { email } : {}),
    });
    return res.json();
  }
  const res = await fetch(`${getApiBaseUrl()}/refunds/${encodeURIComponent(orderCode)}/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(email ? { email } : {}),
  });
  return res.json();
};

export const resendETicketAPI = async (orderCode: string): Promise<APIResponse<null>> => {
  const res = await authFetch(`/user/orders/${encodeURIComponent(orderCode)}/resend-eticket`, {
    method: 'POST',
  });
  return res.json();
};

export const updateOrderAttendeesAPI = async (
  orderCode: string,
  attendeeNames: string[]
): Promise<APIResponse<OrderRecord>> => {
  const res = await authFetch(`/user/orders/${encodeURIComponent(orderCode)}/attendees`, {
    method: 'PATCH',
    body: JSON.stringify({ attendeeNames }),
  });
  return res.json();
};

export const undoCheckInAPI = async (code: string): Promise<APIResponse<OrderRecord>> => {
  const cleanCode = normalizeTicketScanPayload(code);
  const res = await fetch(`${getApiBaseUrl()}/admin/tickets/undo-checkin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    },
    body: JSON.stringify({ code: cleanCode }),
  });
  return res.json();
};

export const lookupTicketAPI = async (code: string) => {
  const res = await fetch(`${getApiBaseUrl()}/tickets/lookup?code=${encodeURIComponent(code)}`);
  return res.json();
};

export const adminLoginAPI = async (username: string, password: string) => {
  const res = await fetch(`${getApiBaseUrl()}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return res.json();
};

const ADMIN_TOKEN_KEY = 'symphoniatic_admin_token';

export const getAdminToken = (): string | null => {
  try {
    return typeof window !== 'undefined' ? sessionStorage.getItem(ADMIN_TOKEN_KEY) : null;
  } catch {
    return null;
  }
};

export const getAdminAuthHeaders = (): Record<string, string> => {
  const token = getAdminToken();
  if (token) {
    return { 'Authorization': `Bearer ${token}` };
  }
  return {};
};

export const uploadAdminImageAPI = async (formData: FormData) => {
  const res = await fetch(`${getApiBaseUrl()}/admin/upload`, {
    method: 'POST',
    headers: getAdminAuthHeaders(),
    body: formData,
  });
  return res.json();
};

export const fetchAdminMetricsAPI = async (): Promise<AdminMetricsData | null> => {
  try {
    const res = await fetch(`${getApiBaseUrl()}/admin/dashboard`, {
      headers: getAdminAuthHeaders(),
    });
    const data = await res.json();
    if (data.success && data.data) {
      const d = data.data;
      return {
        totalRevenue: typeof d.totalRevenue === 'string' ? parseFloat(d.totalRevenue) : (d.totalRevenue || 0),
        ticketsSold: Number(d.ticketsSold || 0),
        remainingQuota: Number(d.remainingQuota || 0),
        totalEvents: Number(d.totalEvents || 0),
        totalOrders: Number(d.totalOrders || 0),
        eventStats: Array.isArray(d.eventStats) ? d.eventStats.map((st: any) => ({
          eventId: String(st.eventId || ''),
          title: String(st.title || 'Konser'),
          revenue: typeof st.revenue === 'string' ? parseFloat(st.revenue) : (st.revenue || 0),
          ticketsSold: Number(st.ticketsSold || 0),
        })) : [],
        recentOrders: Array.isArray(d.recentOrders) ? d.recentOrders.map((ro: any) => ({
          id: String(ro.id || ''),
          orderCode: String(ro.orderCode || ''),
          eventTitle: String(ro.eventTitle || 'Konser'),
          quantity: Number(ro.quantity || 1),
          totalPrice: typeof ro.totalPrice === 'string' ? parseFloat(ro.totalPrice) : (ro.totalPrice || 0),
          userName: String(ro.userName || 'Guest'),
          status: String(ro.status || 'VERIFIED'),
          createdAt: String(ro.createdAt || ''),
        })) : [],
        revenueTimeline: Array.isArray(d.revenueTimeline) ? d.revenueTimeline.map((t: any) => ({
          month: String(t.month || ''),
          revenue: typeof t.revenue === 'string' ? parseFloat(t.revenue) : (t.revenue || 0),
          tickets: Number(t.tickets || 0),
        })) : [],
        categoryDistribution: Array.isArray(d.categoryDistribution) ? d.categoryDistribution.map((c: any, index: number) => {
          const colors = ['#ffffff', '#9a9a9a', '#4a4a4a', '#3b82f6', '#10b981', '#8b5cf6'];
          return {
            name: String(c.name || 'Lainnya'),
            value: typeof c.value === 'string' ? parseFloat(c.value) : (c.value || 0),
            color: colors[index % colors.length],
          };
        }) : [],
      };
    }
    return null;
  } catch (err) {
    console.error('Fetch admin metrics error:', err);
    return null;
  }
};

export const createEventAPI = async (payload: CreateEventInput) => {
  const res = await fetch(`${getApiBaseUrl()}/admin/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const updateEventAPI = async (eventId: string | number, payload: Partial<CreateEventInput>) => {
  const cleanId = String(eventId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/events/${cleanId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const deleteEventAPI = async (eventId: string | number) => {
  const cleanId = String(eventId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/events/${cleanId}`, {
    method: 'DELETE',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const toggleEventCloseAPI = async (eventId: string | number) => {
  const cleanId = String(eventId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/events/${cleanId}/toggle-close`, {
    method: 'PATCH',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const fetchAdminPromosAPI = async (): Promise<APIResponse<PromotionItem[]>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/promos`, {
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const createAdminPromoAPI = async (payload: PromoFormPayload): Promise<APIResponse<PromotionItem>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/promos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const updateAdminPromoAPI = async (id: string, payload: PromoFormPayload): Promise<APIResponse<PromotionItem>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/promos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const toggleAdminPromoActiveAPI = async (id: string): Promise<APIResponse<{ isActive: boolean }>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/promos/${encodeURIComponent(id)}/toggle-active`, {
    method: 'PATCH',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const deleteAdminPromoAPI = async (id: string): Promise<APIResponse<null>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/promos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const createTicketCategoryAPI = async (eventId: string | number, payload: { name: string; price: number; quota: number }) => {
  const cleanId = String(eventId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/events/${cleanId}/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const updateTicketCategoryAPI = async (catId: string, payload: { name: string; price: number; quota: number }) => {
  const cleanId = String(catId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/categories/${cleanId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const deleteTicketCategoryAPI = async (catId: string) => {
  const cleanId = String(catId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/categories/${cleanId}`, {
    method: 'DELETE',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const fetchAdminOrdersAPI = async (search = '', status = '') => {
  try {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status) params.append('status', status);
    const res = await fetch(`${getApiBaseUrl()}/admin/orders?${params.toString()}`, {
      headers: getAdminAuthHeaders(),
    });
    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      return data.data.map((o: any) => ({
        id: String(o.id || ''),
        orderCode: String(o.orderCode || ''),
        eventId: String(o.eventId || ''),
        eventTitle: String(o.eventTitle || ''),
        artist: String(o.artist || ''),
        venue: String(o.venue || ''),
        date: String(o.date || ''),
        categoryName: String(o.categoryName || ''),
        quantity: Number(o.quantity || 1),
        totalPrice: typeof o.totalPrice === 'string' ? parseFloat(o.totalPrice) : (o.totalPrice || 0),
        userName: String(o.userName || ''),
        userEmail: String(o.userEmail || ''),
        qrCode: String(o.qrCode || ''),
        seatNumbers: o.seatNumbers ? String(o.seatNumbers) : '',
        attendeeNames: o.attendeeNames ? String(o.attendeeNames) : '',
        checkedInSeats: o.checkedInSeats ? String(o.checkedInSeats) : '',
        tickets: Array.isArray(o.tickets) ? o.tickets : undefined,
        status: String(o.status || 'VERIFIED'),
        paymentMethod: String(o.paymentMethod || 'SANDBOX_PAYMENT'),
        paymentAccount: o.paymentAccount ? String(o.paymentAccount) : '',
        paymentAccountHolder: o.paymentAccountHolder ? String(o.paymentAccountHolder) : '',
        createdAt: String(o.createdAt || ''),
        openGate: o.openGate ? String(o.openGate) : '',
        eventTime: o.eventTime ? String(o.eventTime) : '',
        venueAddress: o.venueAddress ? String(o.venueAddress) : '',
      }));
    }
    return [];
  } catch (err) {
    console.error('Fetch admin orders error:', err);
    return [];
  }
};

export const updateOrderStatusAPI = async (orderId: string, status: string) => {
  const res = await fetch(`${getApiBaseUrl()}/admin/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify({ status }),
  });
  return res.json();
};

export const checkInTicketAPI = async (code: string, bypassOpenGate = false) => {
  const cleanCode = normalizeTicketScanPayload(code);
  try {
    const res = await fetch(`${getApiBaseUrl()}/admin/tickets/checkin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAdminAuthHeaders(),
      },
      body: JSON.stringify({ code: cleanCode, bypassOpenGate }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      return {
        success: true,
        data: data.data,
        message: data.message || 'Check-in berhasil. Selamat menikmati pertunjukan!',
      };
    }
    const msg = data.message || 'Gagal memproses check-in tiket.';
    const isAlreadyUsed = msg.toLowerCase().includes('sudah pernah') || msg.toLowerCase().includes('sudah digunakan');
    const isVoid = msg.toLowerCase().includes('tidak valid') || msg.toLowerCase().includes('refund') || msg.toLowerCase().includes('dibatalkan');
    return {
      success: false,
      isAlreadyUsed,
      isVoid,
      data: data.data,
      message: msg,
    };
  } catch {
    return {
      success: false,
      message: 'Gagal terhubung ke server verifikasi gate.',
    };
  }
};

export const fetchGateAttendanceAPI = async (eventId?: string): Promise<GateAttendanceSummary | null> => {
  try {
    const query = eventId ? `?event_id=${encodeURIComponent(eventId)}` : '';
    const res = await fetch(`${getApiBaseUrl()}/admin/tickets/attendance-summary${query}`, {
      headers: getAdminAuthHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.success && data.data) {
      return {
        totalTicketsIssued: Number(data.data.totalTicketsIssued || 0),
        totalCheckedIn: Number(data.data.totalCheckedIn || 0),
        remainingCheckIn: Number(data.data.remainingCheckIn || 0),
        checkInPercentage: Number(data.data.checkInPercentage || 0),
      };
    }
    return null;
  } catch (err) {
    console.error('Fetch gate attendance summary error:', err);
    return null;
  }
};

export const fetchAdminRefundsAPI = async () => {
  try {
    const res = await fetch(`${getApiBaseUrl()}/admin/refunds`, {
      headers: getAdminAuthHeaders(),
    });
    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      return data.data;
    }
    return [];
  } catch (err) {
    console.error('Fetch admin refunds error:', err);
    return [];
  }
};

export const updateRefundStatusAPI = async (refundId: string, status: string, adminNote: string) => {
  const res = await fetch(`${getApiBaseUrl()}/admin/refunds/${refundId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify({ status, adminNote }),
  });
  return res.json();
};

export const fetchAdminStaffAPI = async (
  role = '',
  search = ''
): Promise<APIResponse<StaffMember[]>> => {
  const params = new URLSearchParams();
  if (role && role !== 'ALL') params.append('role', role);
  if (search) params.append('search', search);
  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${getApiBaseUrl()}/admin/staff${query}`, {
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const createAdminStaffAPI = async (
  payload: CreateStaffPayload
): Promise<APIResponse<StaffMember>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/staff`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const updateAdminStaffAPI = async (
  id: string,
  payload: UpdateStaffPayload
): Promise<APIResponse<StaffMember>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/staff/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const toggleAdminStaffStatusAPI = async (
  id: string
): Promise<APIResponse<StaffMember>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/staff/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const resetAdminStaffPasswordAPI = async (
  id: string,
  newPassword: string
): Promise<APIResponse<null>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/staff/${encodeURIComponent(id)}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify({ newPassword }),
  });
  return res.json();
};

export const deleteAdminStaffAPI = async (id: string): Promise<APIResponse<null>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/staff/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const fetchAdminAuditLogsAPI = async (
  action = '',
  search = ''
): Promise<APIResponse<AuditLogItem[]>> => {
  const params = new URLSearchParams();
  if (action && action !== 'ALL') params.append('action', action);
  if (search) params.append('search', search);
  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${getApiBaseUrl()}/admin/audit-logs${query}`, {
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const searchAdminAuditLogsAPI = async (
  filters: AuditLogSearchParams = {}
): Promise<APIResponse<AuditLogPageData>> => {
  const params = new URLSearchParams();
  if (filters.category && filters.category !== 'ALL') params.append('category', filters.category);
  if (filters.severity && filters.severity !== 'ALL') params.append('severity', filters.severity);
  if (filters.action && filters.action !== 'ALL') params.append('action', filters.action);
  if (filters.role && filters.role !== 'ALL') params.append('role', filters.role);
  if (filters.ip?.trim()) params.append('ip', filters.ip.trim());
  if (filters.search?.trim()) params.append('search', filters.search.trim());
  if (filters.from) params.append('from', filters.from);
  if (filters.to) params.append('to', filters.to);
  if (filters.page && filters.page > 0) params.append('page', String(filters.page));
  if (filters.limit && filters.limit > 0) params.append('limit', String(filters.limit));

  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${getApiBaseUrl()}/admin/audit-logs/search${query}`, {
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const fetchBlockedIPsAPI = async (
  activeOnly = true
): Promise<APIResponse<BlockedIPItem[]>> => {
  const res = await fetch(
    `${getApiBaseUrl()}/admin/security/blocked-ips?activeOnly=${activeOnly ? 'true' : 'false'}`,
    { headers: getAdminAuthHeaders() }
  );
  return res.json();
};

export const blockIPAPI = async (payload: {
  ipAddress: string;
  reason: string;
  durationMinutes: number;
}): Promise<APIResponse<BlockedIPItem>> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/security/blocked-ips`, {
    method: 'POST',
    headers: getAdminAuthHeaders(),
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const unblockIPAPI = async (idOrIp: string): Promise<APIResponse<null>> => {
  const res = await fetch(
    `${getApiBaseUrl()}/admin/security/blocked-ips/${encodeURIComponent(idOrIp)}`,
    {
      method: 'DELETE',
      headers: getAdminAuthHeaders(),
    }
  );
  return res.json();
};



export const authFetch = (path: string, options: RequestInit = {}): Promise<Response> => {
  const token = getUserToken();
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${getApiBaseUrl()}${path}`, { ...options, headers });
};

const postJSON = (path: string, body: any, auth = false) =>
  (auth ? authFetch(path, { method: 'POST', body: JSON.stringify(body) })
        : fetch(`${getApiBaseUrl()}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }))
    .then(r => r.json());

export const requestRegisterOtpAPI = (email: string, name: string): Promise<APIResponse<null>> =>
  postJSON('/auth/register/request-otp', { email, name });

export const verifyRegisterOtpAPI = (email: string, name: string, otpCode: string, password: string): Promise<APIResponse<AuthResponseData>> =>
  postJSON('/auth/register/verify-otp', { email, name, otpCode, password });

export const passwordLoginAPI = (email: string, password: string): Promise<APIResponse<AuthResponseData>> =>
  postJSON('/auth/login/password', { email, password });

export const requestLoginOtpAPI = (email: string): Promise<APIResponse<null>> =>
  postJSON('/auth/login/request-otp', { email });

export const verifyLoginOtpAPI = (email: string, otpCode: string): Promise<APIResponse<AuthResponseData>> =>
  postJSON('/auth/login/verify-otp', { email, otpCode });

export const requestForgotPasswordOtpAPI = (email: string): Promise<APIResponse<null>> =>
  postJSON('/auth/forgot-password/request-otp', { email });

export const verifyForgotPasswordOtpAPI = (email: string, otpCode: string): Promise<APIResponse<{ resetToken: string; message: string }>> =>
  postJSON('/auth/forgot-password/verify-otp', { email, otpCode });

export const resetPasswordAPI = (resetToken: string, newPassword: string): Promise<APIResponse<null>> =>
  postJSON('/auth/forgot-password/reset', { resetToken, newPassword });

export const getMeAPI = (): Promise<APIResponse<UserRecord>> =>
  authFetch('/auth/me').then(r => r.json());

export interface UpdateUserProfilePayload {
  name: string;
  phone: string;
  defaultRefundBank?: string;
  defaultRefundAccount?: string;
  defaultRefundHolder?: string;
  emailPromoOptOut?: boolean;
}

export const updateUserProfileAPI = (
  nameOrPayload: string | UpdateUserProfilePayload,
  phone?: string
): Promise<APIResponse<UserRecord>> => {
  const body =
    typeof nameOrPayload === 'string'
      ? { name: nameOrPayload, phone: phone ?? '' }
      : nameOrPayload;
  return authFetch('/user/profile', { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.json());
};

export const changeUserPasswordAPI = (oldPassword: string, newPassword: string): Promise<APIResponse<null>> =>
  authFetch('/user/change-password', { method: 'POST', body: JSON.stringify({ oldPassword, newPassword }) }).then(r => r.json());

export const getUserDashboardSummaryAPI = (): Promise<APIResponse<UserDashboardSummary>> =>
  authFetch('/user/dashboard-summary').then(r => r.json());

export const getUserOrdersAPI = (status?: string): Promise<APIResponse<OrderRecord[]>> =>
  authFetch(`/user/orders${status ? `?status=${encodeURIComponent(status)}` : ''}`).then(r => r.json());

export const getUserOrderByCodeAPI = (orderCode: string): Promise<APIResponse<OrderRecord>> =>
  authFetch(`/user/orders/${encodeURIComponent(orderCode)}`).then(r => r.json());

export const getUserRefundsAPI = (): Promise<APIResponse<RefundRecord[]>> =>
  authFetch('/user/refunds').then(r => r.json());

export const submitUserRefundAPI = (
  orderCode: string,
  payload: {
    bankName?: string;
    accountNumber?: string;
    accountHolder?: string;
    reason: string;
    useOriginalPaymentMethod?: boolean;
  }
): Promise<APIResponse<RefundRecord>> =>
  authFetch(`/user/orders/${encodeURIComponent(orderCode)}/refund`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then(r => r.json());

export const PENDING_BOOKING_STORAGE_KEY = 'symphoniatic_pending_booking';

export interface PendingBookingDraft {
  eventId: string;
  categoryId: string;
  quantity: number;
  selectedSeats: string[];
  attendeeNames: string[];
  promoCodeInput?: string;
  createdAt: number;
}

export const savePendingBookingDraft = (draft: Omit<PendingBookingDraft, 'createdAt'>): void => {
  try {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem(
      PENDING_BOOKING_STORAGE_KEY,
      JSON.stringify({ ...draft, createdAt: Date.now() })
    );
  } catch {}
};

export const readPendingBookingDraft = (eventId?: string): PendingBookingDraft | null => {
  try {
    if (typeof window === 'undefined') return null;
    const raw = sessionStorage.getItem(PENDING_BOOKING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingBookingDraft;
    // Kedaluwarsa otomatis setelah 30 menit agar tidak membuka modal lama secara tak terduga
    if (!parsed?.eventId || Date.now() - (parsed.createdAt || 0) > 30 * 60 * 1000) {
      sessionStorage.removeItem(PENDING_BOOKING_STORAGE_KEY);
      return null;
    }
    if (eventId && String(parsed.eventId) !== String(eventId)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const clearPendingBookingDraft = (): void => {
  try {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(PENDING_BOOKING_STORAGE_KEY);
    }
  } catch {}
};

export interface CancelEventPayload {
  reason: string;
  notifyAttendees: boolean;
}

export interface RescheduleEventPayload {
  newDate: string;
  newTime: string;
  newOpenGate?: string;
  reason: string;
  notifyAttendees: boolean;
}

export type BroadcastTargetScope = 'ALL_USERS' | 'EVENT_ATTENDEES' | 'CATEGORY_ATTENDEES' | 'ALL_CUSTOMERS';
export type BroadcastCategory = 'ANNOUNCEMENT' | 'PROMO' | 'EVENT_CANCELLED' | 'EVENT_RESCHEDULED';

export interface CreateBroadcastPayload {
  targetScope: BroadcastTargetScope;
  targetEventId?: string;
  targetCategoryId?: string;
  category: BroadcastCategory;
  subject: string;
  headline: string;
  bodyText: string;
  ctaLabel?: string;
  ctaUrl?: string;
  promoCode?: string;
}

export interface EmailBroadcastRecord {
  id: string;
  targetScope: BroadcastTargetScope;
  targetEventId?: string;
  targetEventName?: string;
  targetCategoryId?: string;
  category: BroadcastCategory;
  subject: string;
  headline: string;
  bodyText: string;
  ctaLabel?: string;
  ctaUrl?: string;
  promoCode?: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  status: 'PROCESSING' | 'COMPLETED' | 'PARTIAL_FAILED' | 'FAILED';
  createdBy: string;
  createdAt: string;
  completedAt?: string;
}

export interface BroadcastRecipientRecord {
  id: string;
  broadcastId: string;
  recipientName: string;
  recipientEmail: string;
  orderCode?: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  errorMessage?: string;
  sentAt?: string;
  createdAt: string;
}

export interface BatchRefundResult {
  eventId: string;
  processedCount: number;
  skippedCount: number;
  totalRefundAmount: number;
}

export const cancelEventAPI = async (eventId: string | number, payload: CancelEventPayload) => {
  const cleanId = String(eventId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/events/${cleanId}/cancel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const rescheduleEventAPI = async (eventId: string | number, payload: RescheduleEventPayload) => {
  const cleanId = String(eventId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/events/${cleanId}/reschedule`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const fetchAdminBroadcastsAPI = async (): Promise<{
  success: boolean;
  message?: string;
  data?: EmailBroadcastRecord[];
}> => {
  try {
    const res = await fetch(`${getApiBaseUrl()}/admin/broadcasts`, {
      headers: getAdminAuthHeaders(),
    });
    return await res.json();
  } catch {
    return { success: false, data: [] };
  }
};

export const createAdminBroadcastAPI = async (payload: CreateBroadcastPayload) => {
  const res = await fetch(`${getApiBaseUrl()}/admin/broadcasts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  return res.json();
};

export const fetchBroadcastRecipientsAPI = async (broadcastId: string): Promise<{
  success: boolean;
  message?: string;
  data?: BroadcastRecipientRecord[];
}> => {
  const res = await fetch(`${getApiBaseUrl()}/admin/broadcasts/${encodeURIComponent(broadcastId)}/recipients`, {
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const retryBroadcastAPI = async (broadcastId: string) => {
  const res = await fetch(`${getApiBaseUrl()}/admin/broadcasts/${encodeURIComponent(broadcastId)}/retry`, {
    method: 'POST',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const batchRefundEventAPI = async (eventId: string | number): Promise<{
  success: boolean;
  message?: string;
  data?: BatchRefundResult;
}> => {
  const cleanId = String(eventId).trim();
  const res = await fetch(`${getApiBaseUrl()}/admin/events/${encodeURIComponent(cleanId)}/batch-refund`, {
    method: 'POST',
    headers: getAdminAuthHeaders(),
  });
  return res.json();
};

export const resolveSafeAuthRedirect = (fallback = '/dashboard'): string => {
  try {
    if (typeof window === 'undefined') return fallback;
    const target = new URLSearchParams(window.location.search).get('redirect') || '';
    if (target.startsWith('/') && !target.startsWith('//')) {
      return target;
    }
    return fallback;
  } catch {
    return fallback;
  }
};


