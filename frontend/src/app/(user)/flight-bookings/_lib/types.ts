export type FlightBookingStatus =
  | "PendingPayment"
  | "Confirmed"
  | "Expired"
  | "Cancelled"
  | "Completed";

export type PassengerType = "adult" | "child" | "infant";

export type BookingGroup = "upcoming" | "past" | "cancelled";

export interface ExtraBagInput {
  weightKg: number;
}

export interface PassengerInput {
  fullName: string;
  dateOfBirth: string; // YYYY-MM-DD
  passportNumber: string;
  type?: PassengerType;
  extraBags?: ExtraBagInput[];
}

/** Body for POST /flight-bookings (summary) and POST /flight-bookings/hold */
export interface CreateFlightBookingPayload {
  flightId: string;
  returnFlightId?: string;
  cabinClass: string;
  passengers: PassengerInput[];
}

export interface BookingPassengerView {
  fullName: string;
  type: string;
  extraBags: number;
}

/** What the owner sees: list items, details, hold result, cancel result */
export interface FlightBookingView {
  bookingId: string;
  reference: string | null;
  status: FlightBookingStatus;
  flightId: string;
  returnFlightId: string | null;
  returnFlightNumber?: string | null;
  flightNumber: string | null;
  airlineName: string | null;
  origin: string | null;
  destination: string | null;
  departureTime: string | null;
  arrivalTime: string | null;
  // GEN-06: airport-local times ("YYYY-MM-DDTHH:mm") from the backend.
  departureLocal?: string | null;
  arrivalLocal?: string | null;
  returnDepartureLocal?: string | null;
  returnArrivalLocal?: string | null;
  departureTimeZone?: string | null;
  arrivalTimeZone?: string | null;
  cabinClass: string;
  passengers: BookingPassengerView[];
  baseFare: number;
  baggageFee: number;
  totalPrice: number;
  holdExpiresAt: string | null;
  policiesAcceptedAt: string | null;
  cancelledAt: string | null;
  refundAmount: number | null;
  createdAt: string | null;
}

export interface FlightBookingPage {
  data: FlightBookingView[];
  total: number;
  page: number;
  limit: number;
}

/** Response of POST /flight-bookings (no seats are reserved) */
export interface FlightBookingSummary {
  flightNumber: string;
  airlineName: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  departureLocal?: string | null;
  arrivalLocal?: string | null;
  returnDepartureLocal?: string | null;
  returnArrivalLocal?: string | null;
  departureTimeZone?: string | null;
  arrivalTimeZone?: string | null;
  roundTrip: boolean;
  returnFlightNumber: string | null;
  cabinClass: string;
  passengers: BookingPassengerView[];
  farePerPassenger: number;
  baseFare: number;
  baggageFee: number;
  totalPrice: number;
  holdMinutesOnPayment: number;
}

export interface CancelPreview {
  bookingId: string;
  reference: string | null;
  totalPrice: number;
  refundPercent: number;
  refundAmount: number;
}