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
