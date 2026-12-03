import { api } from "@/lib/api/client";
import type {
  BookingType,
  CheckoutInfo,
  FlightBookingSummary,
  FlightTimes,
  HotelBookingSummary,
  Payment,
  PaymentStart,
  Refund,
} from "./types";

const enc = encodeURIComponent;

function bookingPath(type: BookingType, bookingId: string): string {
  return `/bookings/${type}/${enc(bookingId)}`;
}

export const checkoutApi = {
  /** PAY-02: status, total, hold and the policies to accept. */
  info(type: BookingType, bookingId: string, signal?: AbortSignal) {
    return api.get<CheckoutInfo>(`${bookingPath(type, bookingId)}/policies`, {
      signal,
    });
  },

  /** PAY-02: stores the acceptance with a timestamp. */
  acceptPolicies(type: BookingType, bookingId: string) {
    return api.post<{ acceptedAt: string }>(
      `${bookingPath(type, bookingId)}/accept-policies`,
      { accepted: true },
    );
  },

  /** PAY-01: creates (or reuses) the Stripe PaymentIntent. */
  startPayment(type: BookingType, bookingId: string) {
    return api.post<PaymentStart>("/payments", {
      bookingType: type,
      bookingId,
    });
  },

  /** PAY-01: after a failed attempt, while the hold is still valid. */
  retryPayment(paymentId: string) {
    return api.post<PaymentStart>(`/payments/${enc(paymentId)}/retry`);
  },

  payment(paymentId: string) {
    return api.get<Payment>(`/payments/${enc(paymentId)}`);
  },

  /** PAY-03: the refund of a cancelled booking (404 if there is none). */
  refund(type: BookingType, bookingId: string, signal?: AbortSignal) {
    return api.get<Refund>(`${bookingPath(type, bookingId)}/refund`, {
      signal,
    });
  },

  flightBooking(bookingId: string, signal?: AbortSignal) {
    return api.get<FlightBookingSummary>(`/flight-bookings/${enc(bookingId)}`, {
      signal,
    });
  },

  flightTimes(flightId: string, signal?: AbortSignal) {
    return api.get<FlightTimes>(`/flights/${enc(flightId)}`, { signal });
  },

  hotelBooking(bookingId: string, signal?: AbortSignal) {
    return api.get<HotelBookingSummary>(`/hotel-bookings/${enc(bookingId)}`, {
      signal,
    });
  },
};
