// Airline moderator API calls (FLT-01, FLT-03 to FLT-06, FLT-08, FLT-09, FLT-29, FLT-30)
import { api } from "@/lib/api/client";

export type FlightStatus = "Scheduled" | "Departed" | "Cancelled";
export const FLIGHT_STATUSES: FlightStatus[] = ["Scheduled", "Departed", "Cancelled"];

export const CABIN_CLASSES = [
  "Economy",
  "Premium Economy",
  "Business",
  "First",
] as const;
export type CabinClass = (typeof CABIN_CLASSES)[number];

// ---------- Airline profile and policies (FLT-01, FLT-08, FLT-09) ----------

export interface CancellationTier {
  daysBeforeDeparture: number;
  refundPercent: number;
}

export interface Airline {
  _id: string;
  name: string;
  code: string;
  logoUrl?: string;
  isActive: boolean;
  extraBagPrice?: number | null;
  maxExtraBags: number;
  cancellationTiers: CancellationTier[];
}

export interface AirlineProfileInput {
  name?: string;
  code?: string;
  logoUrl?: string;
}

export function getAirline(airlineId: string) {
  return api.get<Airline>(`/airlines/${airlineId}`);
}

export function updateAirline(airlineId: string, input: AirlineProfileInput) {
  return api.patch<Airline>(`/airlines/${airlineId}`, input);
}

export function saveBaggagePolicy(
  airlineId: string,
  input: { extraBagPrice: number; maxExtraBags: number },
) {
  return api.put<Airline>(`/airlines/${airlineId}/baggage-policy`, input);
}

export function saveCancellationPolicy(
  airlineId: string,
  tiers: CancellationTier[],
) {
  return api.put<Airline>(`/airlines/${airlineId}/cancellation-policy`, {
    tiers,
  });
}

export interface UploadedImage {
  url: string; // "/uploads/<uuid>.jpg"
  size: number;
  mimeType: string;
}

export function uploadImage(file: File) {
  const form = new FormData();
  form.append("file", file);
  return api.upload<UploadedImage>("/uploads/images", form);
}

// ---------- Flights and cabins (FLT-03 to FLT-06, FLT-30) ----------

export interface ManagedCabin {
  _id: string;
  cabinClass: CabinClass;
  totalSeats: number;
  bookedSeats: number;
  heldSeats: number;
  availableSeats: number;
  price: number;
  freeBags: number;
  maxBagWeightKg: number;
}

export interface ManagedFlight {
  _id: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: string; // UTC
  arrivalTime: string; // UTC
  departureLocal: string; // "YYYY-MM-DDTHH:mm" at the departure airport
  arrivalLocal: string; // "YYYY-MM-DDTHH:mm" at the arrival airport
  departureTimeZone?: string;
  arrivalTimeZone?: string;
  status: FlightStatus;
  cancelReason?: string;
  cancelledAt?: string;
  seatsTaken: number; // booked + held seats across all cabins
  cabins: ManagedCabin[];
}

export interface FlightPage {
  items: ManagedFlight[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  counts: Record<FlightStatus, number>;
}

export interface FlightListQuery {
  page?: number;
  status?: FlightStatus | "";
  order?: "asc" | "desc";
}

export function listFlights(airlineId: string, query: FlightListQuery) {
  return api.get<FlightPage>(`/airlines/${airlineId}/flights`, {
    query: { page: query.page, status: query.status, order: query.order },
  });
}

export function getFlight(airlineId: string, flightId: string) {
  return api.get<ManagedFlight>(`/airlines/${airlineId}/flights/${flightId}`);
}

export interface NewFlightInput {
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: string; // local time at the departure airport
  arrivalTime: string; // local time at the arrival airport
}

export function createFlight(input: NewFlightInput) {
  return api.post<{ _id: string }>("/flights", input);
}

export type FlightUpdateInput = Partial<NewFlightInput>;

export function updateFlight(flightId: string, input: FlightUpdateInput) {
  return api.patch<{ _id: string }>(`/flights/${flightId}`, input);
}

export interface CancelFlightResult {
  bookings?: { cancelled: number; expired: number };
}

export function cancelFlight(flightId: string, reason?: string) {
  const body = reason && reason.trim() ? { reason: reason.trim() } : {};
  return api.post<CancelFlightResult>(`/flights/${flightId}/cancel`, body);
}

export interface CabinInput {
  cabinClass: CabinClass;
  totalSeats: number;
  price: number;
  freeBags: number;
  maxBagWeightKg: number;
}

export function createCabin(flightId: string, input: CabinInput) {
  return api.post<{ _id: string }>(`/flights/${flightId}/cabins`, input);
}

// FLT-05: only the price and the seat count of a cabin can be edited
export function updateCabin(
  flightId: string,
  cabinId: string,
  input: { price?: number; totalSeats?: number },
) {
  return api.patch<{ _id: string }>(
    `/flights/${flightId}/cabins/${cabinId}`,
    input,
  );
}

// ---------- FLT-29: bookings, passengers and CSV export ----------

export interface FlightBookingRow {
  bookingId: string;
  reference: string | null;
  passengers: string[];
  cabinClass: string;
  seats: number;
  status: string;
}

export interface FlightBookingsPage {
  seatsRemaining: { cabinClass: string; totalSeats: number; remaining: number }[];
  data: FlightBookingRow[];
  total: number;
  page: number;
  limit: number;
}

export function getFlightBookings(flightId: string, page: number) {
  return api.get<FlightBookingsPage>(`/flights/${flightId}/bookings`, {
    query: { page },
  });
}

export function exportPassengersCsv(flightId: string) {
  return api.get<string>(`/flights/${flightId}/passengers/export`);
}

// ---------- Airports for the IATA suggestions (FLT-02) ----------

export interface AirportOption {
  iataCode: string;
  name: string;
  cityId?: string;
  timeZone?: string;
}

function normalizeAirports(raw: unknown): AirportOption[] {
  const list: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? ((raw as { data?: unknown; items?: unknown }).data as unknown[]) ??
        ((raw as { items?: unknown }).items as unknown[]) ??
        []
      : [];
  const options: AirportOption[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const airport = item as Record<string, unknown>;
    if (typeof airport.iataCode !== "string") continue;
    options.push({
      iataCode: airport.iataCode.toUpperCase(),
      name: typeof airport.name === "string" ? airport.name : airport.iataCode,
      cityId: typeof airport.cityId === "string" ? airport.cityId : undefined,
      timeZone:
        typeof airport.timeZone === "string" ? airport.timeZone : undefined,
    });
  }
  return options;
}

// The list only gives suggestions. Typing a code still works if it fails.
export async function loadAirports(): Promise<AirportOption[]> {
  try {
    return normalizeAirports(await api.get<unknown>("/airports", { query: { limit: 100 } }));
  } catch {
    return normalizeAirports(await api.get<unknown>("/airports"));
  }
}
