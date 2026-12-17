import type { OrderRecord } from '../components/landing/data.ts';
import { describePaymentMethod } from './paymentUtils.ts';

export function formatAdminOrderPaymentLabel(order: Pick<OrderRecord, 'paymentMethod' | 'status'>): string {
  return describePaymentMethod(order.paymentMethod, order.status);
}

export function mapAdminOrderRecord(o: Record<string, any>): OrderRecord {
  return {
    id: String(o.id ?? ''),
    orderCode: String(o.orderCode ?? ''),
    eventId: String(o.eventId ?? ''),
    eventStatus: o.eventStatus ? String(o.eventStatus) as OrderRecord['eventStatus'] : undefined,
    eventTitle: String(o.eventTitle ?? ''),
    artist: String(o.artist ?? ''),
    venue: String(o.venue ?? ''),
    date: String(o.date ?? ''),
    categoryName: String(o.categoryName ?? ''),
    quantity: Number(o.quantity ?? 1),
    totalPrice: typeof o.totalPrice === 'string' ? parseFloat(o.totalPrice) : Number(o.totalPrice ?? 0),
    promoCode: o.promoCode ? String(o.promoCode) : undefined,
    discountAmount:
      o.discountAmount !== undefined && o.discountAmount !== null && o.discountAmount !== ''
        ? Number(o.discountAmount)
        : undefined,
    userName: String(o.userName ?? ''),
    userEmail: String(o.userEmail ?? ''),
    qrCode: String(o.qrCode ?? ''),
    seatNumbers: o.seatNumbers ? String(o.seatNumbers) : '',
    attendeeNames: o.attendeeNames ? String(o.attendeeNames) : '',
    checkedInSeats: o.checkedInSeats ? String(o.checkedInSeats) : '',
    checkedInAt: o.checkedInAt ? String(o.checkedInAt) : undefined,
    checkedInSeat: o.checkedInSeat ? String(o.checkedInSeat) : undefined,
    checkedInAttendee: o.checkedInAttendee ? String(o.checkedInAttendee) : undefined,
    tickets: Array.isArray(o.tickets) ? o.tickets : undefined,
    status: String(o.status ?? ''),
    paymentMethod: String(o.paymentMethod ?? 'SANDBOX_PAYMENT'),
    paymentAccount: o.paymentAccount ? String(o.paymentAccount) : '',
    paymentAccountHolder: o.paymentAccountHolder ? String(o.paymentAccountHolder) : '',
    snapToken: o.snapToken ? String(o.snapToken) : undefined,
    snapRedirectUrl: o.snapRedirectUrl ? String(o.snapRedirectUrl) : undefined,
    midtransTransactionId: o.midtransTransactionId ? String(o.midtransTransactionId) : undefined,
    midtransPaymentType: o.midtransPaymentType ? String(o.midtransPaymentType) : undefined,
    paymentStatus: o.paymentStatus ? String(o.paymentStatus) : undefined,
    paidAt: o.paidAt ? String(o.paidAt) : undefined,
    paymentExpiredAt: o.paymentExpiredAt ? String(o.paymentExpiredAt) : undefined,
    createdAt: String(o.createdAt ?? ''),
    userId: o.userId ? String(o.userId) : undefined,
    openGate: o.openGate ? String(o.openGate) : '',
    eventTime: o.eventTime ? String(o.eventTime) : '',
    venueAddress: o.venueAddress ? String(o.venueAddress) : '',
  };
}
