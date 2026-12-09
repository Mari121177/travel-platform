import { api, refreshSession } from "@/lib/api/client";
import { ApiError, extractMessages, readPayload } from "@/lib/api/errors";
import type { FlightTimes } from "./flightTimes";
import type {
  BookingGroup,
  CancelPreview,
  CreateFlightBookingPayload,
  FlightBookingPage,
  FlightBookingSummary,
  FlightBookingView,
} from "./types";

export function getFlightSummary(payload: CreateFlightBookingPayload) {
  return api.post<FlightBookingSummary>("/flight-bookings", payload);
}

export function holdFlightSeats(payload: CreateFlightBookingPayload) {
  return api.post<FlightBookingView>("/flight-bookings/hold", payload);
}

export function listMyFlightBookings(group?: BookingGroup, page = 1) {
  return api.get<FlightBookingPage>("/flight-bookings", {
    query: { group, page },
  });
}

export function getMyFlightBooking(id: string) {
  return api.get<FlightBookingView>(`/flight-bookings/${id}`);
}

export function getCancelPreview(id: string) {
  return api.get<CancelPreview>(`/flight-bookings/${id}/cancel-preview`);
}

export function cancelFlightBooking(id: string) {
  return api.post<FlightBookingView>(`/flight-bookings/${id}/cancel`);
}

/** Airport local times and time zones of a flight (GEN-06). */
export function getFlightTimes(id: string) {
  return api.get<FlightTimes>(`/flights/${id}`);
}

/** The e-ticket is a PDF, so it is fetched as a blob and saved by the browser. */
export async function downloadETicket(id: string, reference: string | null) {
  const url = `/api/flight-bookings/${id}/e-ticket`;
  const request = () =>
    fetch(url, { credentials: "same-origin", headers: { Accept: "application/pdf" } });

  let response = await request();
  if (response.status === 401 && (await refreshSession())) {
    response = await request();
  }
  if (!response.ok) {
    const payload = await readPayload(response);
    throw new ApiError(
      response.status,
      extractMessages(payload, "Could not download the e-ticket."),
    );
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = `e-ticket-${reference ?? id}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}