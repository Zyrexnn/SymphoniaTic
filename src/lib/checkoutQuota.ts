export interface OrderQuotaSummary {
  eventId?: string;
  quantity?: number;
  status?: string;
}

export interface CheckoutQuotaResult {
  userMaxLimit: number;
  remainingAccountAllowance: number;
  maxAllowedTickets: number;
  isAccountLimitReached: boolean;
}

const INACTIVE_ORDER_STATUSES = new Set(['REFUNDED', 'CANCELLED', 'EXPIRED', 'FAILED']);

export function countActiveEventTickets(
  orders: OrderQuotaSummary[],
  eventId: string
): number {
  if (!eventId || !Array.isArray(orders)) return 0;

  return orders.reduce((total, order) => {
    if (order.eventId !== eventId) return total;
    const normalizedStatus = (order.status || '').trim().toUpperCase();
    if (INACTIVE_ORDER_STATUSES.has(normalizedStatus)) return total;
    const qty = typeof order.quantity === 'number' && order.quantity > 0 ? order.quantity : 0;
    return total + qty;
  }, 0);
}

export function computeCheckoutQuota(params: {
  isAuthenticated: boolean;
  alreadyPurchased: number;
  categoryRemaining: number;
}): CheckoutQuotaResult {
  const userMaxLimit = params.isAuthenticated ? 4 : 2;
  const purchased = Math.max(0, params.alreadyPurchased);
  const remainingAccountAllowance = Math.max(0, userMaxLimit - purchased);
  const stockRemaining = Math.max(0, params.categoryRemaining);
  const maxAllowedTickets = Math.min(userMaxLimit, remainingAccountAllowance, stockRemaining);

  return {
    userMaxLimit,
    remainingAccountAllowance,
    maxAllowedTickets,
    isAccountLimitReached: remainingAccountAllowance === 0,
  };
}
