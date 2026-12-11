// Shapes returned by the hotel-bookings backend module and by the hotels module.

export type BookingStatus =
  | "PendingPayment"
  | "Confirmed"
  | "Completed" // derived by the backend: Confirmed and the check-out date has passed
  | "Cancelled"
  | "Expired";

export type BookingGroup = "upcoming" | "past" | "cancelled";

export interface CancellationTier {
  daysBefore: number;
  refundPercent: number;
}

export interface BookedRoom {
  roomId: string;
  roomNumber: string;
  roomType?: string;
  pricePerNight: number;
  adults: number;
  childrenAges: number[];
}

export interface HotelBooking {
  _id: string;
  reference?: string | null;
  userId: string;
  hotelId: string;
  hotelName: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD, departure day
  nights: number;
  rooms: BookedRoom[];
  totalPrice: number;
  status: BookingStatus;
  holdExpiresAt: string | null;
  cancellationTiers: CancellationTier[];
  checkInTime?: string;
  checkOutTime?: string;
  policiesAcceptedAt: string | null;
  paymentId: string | null;
  refundId: string | null;
  cancelledAt: string | null;
  refundPercent: number | null;
  refundAmount: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface HotelBookingPage {
  data: HotelBooking[];
  total: number;
  page: number;
  limit: number;
}

export interface CancellationQuote {
  daysRemaining: number;
  refundPercent: number;
  refundAmount: number;
  totalPrice: number;
}

export interface CancelResponse {
  booking: HotelBooking;
  refund: CancellationQuote & { refundId: string | null };
}

// GET /api/hotels/:id/rooms/available
export interface AvailableRoom {
  roomId: string;
  roomNumber: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNight: number;
  totalPrice: number; // pricePerNight x nights
}

export interface AvailableRoomsResponse {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: AvailableRoom[];
}

// GET /api/hotels/:id (only the fields this module uses)
export interface HotelSummary {
  name: string;
  address?: string;
  starClass?: number;
  checkInTime?: string;
  checkOutTime?: string;
  cancellationTiers?: CancellationTier[];
}

// GET /api/bookings/hotel/:id/refund (payments module). 404 means the reservation has no refund.
export interface RefundInfo {
  id?: string;
  _id?: string;
  status?: string; // Pending | Refunded | Failed
  amount?: number;
}

// ---------- reviews (HTL-23, HTL-24, HTL-26) ----------
export interface Review {
  _id: string;
  bookingId: string;
  hotelId: string;
  userId: string;
  rating: number; // 1-5
  comment?: string | null;
  isHidden?: boolean;
  reply?: string | null; // reply from the hotel moderator
  repliedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  author?: { _id: string; name: string };
}

// GET /api/hotels/:id/reviews (public, newest first, 10 per page)
export interface ReviewsPage {
  ratingAvg: number;
  ratingCount: number;
  data: Review[];
  total: number;
  page: number;
  limit: number;
}

// ---------- moderator reservations (HTL-22) ----------
export type ReservationStatus =
  | "PendingPayment"
  | "Confirmed"
  | "Completed"
  | "Cancelled"
  | "Expired";

export interface ModeratorReservation {
  _id: string;
  userId: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
  reference?: string | null;
  totalPrice: number;
  rooms: BookedRoom[];
  guest: { _id: string; name: string; email: string | null };
}

export interface ModeratorReservationPage {
  data: ModeratorReservation[];
  total: number;
  page: number;
  limit: number;
}
