import { mapAdminOrderRecord } from './adminOrderMapper.ts';
import type { AdminMetricsData, OrderRecord } from '../components/landing/data.ts';

export const fetchAdminMetricsWith = async (
  apiBaseUrl: string,
  headers: Record<string, string>
): Promise<AdminMetricsData> => {
  const res = await fetch(`${apiBaseUrl}/admin/dashboard`, { headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data?.success || !data.data) {
    throw new Error(data?.message || 'Gagal memuat metrik dashboard admin');
  }
  const d = data.data;
  const colors = ['#ffffff', '#9a9a9a', '#4a4a4a', '#3b82f6', '#10b981', '#8b5cf6'];
  return {
    totalRevenue: typeof d.totalRevenue === 'string' ? parseFloat(d.totalRevenue) : (d.totalRevenue || 0),
    ticketsSold: Number(d.ticketsSold || 0),
    remainingQuota: Number(d.remainingQuota || 0),
    totalEvents: Number(d.totalEvents || 0),
    totalOrders: Number(d.totalOrders || 0),
    eventStats: Array.isArray(d.eventStats)
      ? d.eventStats.map((st: any) => ({
          eventId: String(st.eventId || ''),
          title: String(st.title || 'Konser'),
          revenue: typeof st.revenue === 'string' ? parseFloat(st.revenue) : (st.revenue || 0),
          ticketsSold: Number(st.ticketsSold || 0),
        }))
      : [],
    recentOrders: Array.isArray(d.recentOrders)
      ? d.recentOrders.map((ro: any) => ({
          id: String(ro.id || ''),
          orderCode: String(ro.orderCode || ''),
          eventTitle: String(ro.eventTitle || 'Konser'),
          quantity: Number(ro.quantity || 1),
          totalPrice: typeof ro.totalPrice === 'string' ? parseFloat(ro.totalPrice) : (ro.totalPrice || 0),
          userName: String(ro.userName || 'Guest'),
          status: String(ro.status || ''),
          createdAt: String(ro.createdAt || ''),
        }))
      : [],
    revenueTimeline: Array.isArray(d.revenueTimeline)
      ? d.revenueTimeline.map((t: any) => ({
          month: String(t.month || ''),
          revenue: typeof t.revenue === 'string' ? parseFloat(t.revenue) : (t.revenue || 0),
          tickets: Number(t.tickets || 0),
        }))
      : [],
    categoryDistribution: Array.isArray(d.categoryDistribution)
      ? d.categoryDistribution.map((c: any, index: number) => ({
          name: String(c.name || 'Lainnya'),
          value: typeof c.value === 'string' ? parseFloat(c.value) : (c.value || 0),
          color: colors[index % colors.length],
        }))
      : [],
  };
};

export const fetchAdminOrdersWith = async (
  apiBaseUrl: string,
  headers: Record<string, string>,
  search = '',
  status = ''
): Promise<OrderRecord[]> => {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (status) params.append('status', status);
  const res = await fetch(`${apiBaseUrl}/admin/orders?${params.toString()}`, { headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data?.success || !Array.isArray(data.data)) {
    throw new Error(data?.message || 'Gagal memuat daftar pesanan admin');
  }
  return data.data.map(mapAdminOrderRecord);
};

export const fetchAdminRefundsWith = async (
  apiBaseUrl: string,
  headers: Record<string, string>
): Promise<any[]> => {
  const res = await fetch(`${apiBaseUrl}/admin/refunds`, { headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data?.success || !Array.isArray(data.data)) {
    throw new Error(data?.message || 'Gagal memuat daftar pengajuan refund');
  }
  return data.data;
};
