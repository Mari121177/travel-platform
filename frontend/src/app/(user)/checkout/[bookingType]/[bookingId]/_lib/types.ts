// Shapes returned by the payments API (Member 7) and the booking details
// endpoints used for the summary. See Swagger: /api/docs.

export type BookingType = "flight" | "hotel";

export type BookingStatus =
  | "PendingPayment"
  | "Confirmed"
  | "Completed"
  | "Expired"
  | "Cancelled";

/** Hotels send daysBefore, airlines send daysBeforeDeparture. */
export interface CancellationTier {
  daysBefore?: number;
  daysBeforeDeparture?: number;
  refundPercent: number;
}

export interface BaggagePolicy {
  extraBagPrice: number | null;
  maxExtraBagsPerPassenger: number;
  freeBags: number | null;
  maxBagWeightKg: number | null;
}

export interface BookingPolicies {
  cancellationTiers?: CancellationTier[];
  baggagePolicy?: BaggagePolicy;
  checkInTime?: string;
  checkOutTime?: string;
}

/** GET /api/bookings/{type}/{id}/policies */
export interface CheckoutInfo {
  bookingType: BookingType;
  bookingId: string;
  status: BookingStatus | string;
  totalPrice: number;
  currency: string;
  holdExpiresAt: string | null;
  policies: BookingPolicies;
  policiesAcceptedAt: string | null;
}

export type PaymentStatus = "Pending" | "Succeeded" | "Failed" | "Cancelled";

export interface Payment {
  id: string;
  bookingType: BookingType;
  bookingId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt?: string;
  updatedAt?: string;
}

/** POST /api/payments and POST /api/payments/{id}/retry */
export interface PaymentStart {
  payment: Payment;
  clientSecret: string | null;
}

export type RefundStatus = "Pending" | "Refunded" | "Failed";

export type RefundReason =
  | "UserCancellation"
  | "ProviderCancellation"
  | "LatePayment";

/** GET /api/bookings/{type}/{id}/refund */
export interface Refund {
  id: string;
  paymentId: string;
  bookingType: BookingType;
  bookingId: string;
  amount: number;
  currency: string;
  status: RefundStatus;
  reason: RefundReason;
  stripeRefundId: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** GET /api/flight-bookings/{id} (Member 4). Only the fields shown here. */
export interface FlightBookingSummary {
  reference: string | null;
  flightId: string;
  returnFlightId: string | null;
  flightNumber: string | null;
  airlineName: string | null;
  origin: string | null;
  destination: string | null;
  cabinClass: string;
  passengers: { fullName: string; type: string; extraBags: number }[];
  baseFare: number;
  baggageFee: number;
}

/** GET /api/flights/{id} (public). Used for local departure times (GEN-06). */
export interface FlightTimes {
  departureLocal: string;
  arrivalLocal: string;
  origin: { iataCode: string; name: string };
  destination: { iataCode: string; name: string };
}

/** GET /api/hotel-bookings/{id} (Member 6). Only the fields shown here. */
export interface HotelBookingSummary {
  reference?: string | null;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: {
    roomNumber: string;
    roomType: string;
    pricePerNight: number;
    adults: number;
    childrenAges: number[];
  }[];
}
