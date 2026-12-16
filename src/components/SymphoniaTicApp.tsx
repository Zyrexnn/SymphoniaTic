import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { fetchEventsAPI, getUserOrdersAPI, readPendingBookingDraft } from './landing/data';
import type { EventItem, TicketCategory, OrderRecord } from './landing/data';
import { AuthProvider, useAuth } from '@/context/AuthContext';

import { Header } from './landing/Navbar';
import { Hero } from './landing/Layout';
import { Footer } from './landing/Footer';
import { RecommendedSection } from './landing/RecommendedSection';
import { BentoSection } from './landing/Sections';
import FAQSection from './landing/FAQSection';
import { BookingModal, ETicketConfirmation, OrdersDrawer } from './landing/Modals';

const App: React.FC = () => {
  const { user, logout } = useAuth();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const [activeDrawer, setActiveDrawer] = useState<'ORDERS' | null>(null);
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [bookingCategory, setBookingCategory] = useState<TicketCategory | null>(null);
  const [activeSuccessOrder, setActiveSuccessOrder] = useState<OrderRecord | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  const [liveEvents, setLiveEvents] = useState<EventItem[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      getUserOrdersAPI()
        .then((res) => {
          if (res.success && Array.isArray(res.data)) {
            setOrders(res.data);
          }
        })
        .catch(console.error);
    }
  }, [user]);

  const loadLiveEvents = useCallback(async () => {
    try {
      setIsLoadingEvents(true);
      const data = await fetchEventsAPI();
      setLiveEvents(data);
      setEventsError(null);
    } catch (err) {
      console.error('Error fetching live events:', err);
      setLiveEvents([]);
      setEventsError('Gagal memuat jadwal konser dari server.');
    } finally {
      setIsLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    setIsLoadingEvents(true);

    fetchEventsAPI()
      .then((data) => {
        if (!mounted) return;
        setLiveEvents(data);
        setEventsError(null);
      })
      .catch((err) => {
        console.error('Error fetching events:', err);
        if (mounted) {
          setLiveEvents([]);
          setEventsError('Gagal memuat jadwal konser.');
        }
      })
      .finally(() => {
        if (mounted) setIsLoadingEvents(false);
      });

    const interval = setInterval(() => {
      fetchEventsAPI()
        .then((data) => {
          if (mounted) {
            setLiveEvents(data);
            setEventsError(null);
          }
        })
        .catch(console.error);
    }, 30000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const displayEvents = useMemo(() => {
    if (eventsError) return [];
    return liveEvents;
  }, [liveEvents, eventsError]);

  useEffect(() => {
    if (bookingEvent || displayEvents.length === 0) return;
    const draft = readPendingBookingDraft();
    if (!draft) return;
    const targetEvent = displayEvents.find((e) => String(e.id) === String(draft.eventId));
    if (!targetEvent) return;
    const targetCat =
      targetEvent.categories.find((c) => c.id === draft.categoryId) || targetEvent.categories[0];
    if (targetCat) {
      setBookingEvent(targetEvent);
      setBookingCategory(targetCat);
    }
  }, [displayEvents, bookingEvent]);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleBookingSubmit = useCallback(
    (order: OrderRecord) => {
      setOrders((prev) => [order, ...prev]);
      setActiveSuccessOrder(order);
      setBookingEvent(null);
      setBookingCategory(null);
      loadLiveEvents();
    },
    [loadLiveEvents]
  );

  const openBooking = useCallback((event: EventItem) => {
    setBookingEvent(event);
    setBookingCategory(event.categories[0] || null);
  }, []);

  const toggleMenu = useCallback(() => setIsMenuOpen((prev) => !prev), []);
  const openOrders = useCallback(() => setActiveDrawer('ORDERS'), []);
  const closeDrawer = useCallback(() => setActiveDrawer(null), []);
  const closeBookingModal = useCallback(() => {
    setBookingEvent(null);
    setBookingCategory(null);
  }, []);

  return (
    <div className="relative min-h-screen w-full bg-[#F4F3EF] text-[#141413]">
      <Header
        variant="overlay"
        isScrolled={isScrolled}
        isMenuOpen={isMenuOpen}
        ordersCount={orders.length}
        user={user}
        onToggleMenu={toggleMenu}
        onOpenOrders={openOrders}
        onLogout={logout}
      />

      <Hero
        featuredEvent={isLoadingEvents && liveEvents.length === 0 ? undefined : displayEvents[0]}
        isLoading={isLoadingEvents && liveEvents.length === 0}
        onBuyTicket={openBooking}
      />

      <BentoSection
        events={displayEvents}
        onBuyTicket={openBooking}
        isLoading={isLoadingEvents}
        error={eventsError}
        onRetry={loadLiveEvents}
      />

      <RecommendedSection
        events={displayEvents}
        onBuyTicket={openBooking}
        isLoading={isLoadingEvents}
        error={eventsError}
        onRetry={loadLiveEvents}
      />

      <FAQSection />

      <Footer />

      <AnimatePresence>
        {bookingEvent && bookingCategory && (
          <BookingModal
            key={bookingEvent.id}
            event={bookingEvent}
            initialCategory={bookingCategory}
            onClose={closeBookingModal}
            onSubmit={handleBookingSubmit}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {activeSuccessOrder && (
          <ETicketConfirmation
            key={activeSuccessOrder.orderCode}
            order={activeSuccessOrder}
            onClose={() => setActiveSuccessOrder(null)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {activeDrawer === 'ORDERS' && (
          <OrdersDrawer
            orders={orders}
            onClose={closeDrawer}
            onShowTicket={setActiveSuccessOrder}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export const SymphoniaTicApp: React.FC = () => (
  <AuthProvider>
    <App />
  </AuthProvider>
);
