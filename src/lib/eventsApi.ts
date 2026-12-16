import { calculateDefaultOpenGate, generateDynamicRundown } from './timeUtils.ts';
import type { EventItem } from '../components/landing/data.ts';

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

export const fetchEventsFromApi = async (apiBaseUrl: string): Promise<EventItem[]> => {
  const res = await fetch(`${apiBaseUrl}/events`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data?.success || !Array.isArray(data.data)) {
    throw new Error(data?.message || 'Gagal memuat daftar konser');
  }

  return data.data.map((evt: any): EventItem => {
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
          remainingQuota:
            typeof cat.remainingQuota === 'string'
              ? parseInt(cat.remainingQuota, 10)
              : (cat.remainingQuota ?? cat.quota ?? 0),
          benefits:
            Array.isArray(cat.benefits) && cat.benefits.length > 0
              ? cat.benefits
              : deriveCategoryBenefits(String(cat.name || ''), parsedPrice),
        };
      }),
    };
  });
};
