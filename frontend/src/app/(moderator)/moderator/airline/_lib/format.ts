import type { BadgeVariant } from "@/components/ui/Badge";
import type { FlightStatus, ManagedFlight } from "./api";

export const STATUS_VARIANT: Record<FlightStatus, BadgeVariant> = {
  Scheduled: "success",
  Departed: "neutral",
  Cancelled: "danger",
};

export function bookingStatusVariant(status: string): BadgeVariant {
  const normalized = status.replace(/\s+/g, "").toLowerCase();
  if (normalized === "confirmed") return "success";
  if (normalized === "cancelled") return "danger";
  if (normalized.startsWith("pending")) return "warning";
  return "neutral";
}

// "2027-01-10T08:00" (local time at an airport) -> "10 Jan 2027, 08:00".
// The text is read as it is, so the browser time zone never shifts it.
export function formatLocal(local: string | null | undefined): string {
  if (!local) return "—";
  const match = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return local;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  const day = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return `${day}, ${match[4]}:${match[5]}`;
}

export function routeLabel(flight: Pick<ManagedFlight, "departureAirport" | "arrivalAirport">): string {
  return `${flight.departureAirport} → ${flight.arrivalAirport}`;
}

export function totalSeats(flight: ManagedFlight): number {
  return flight.cabins.reduce((sum, cabin) => sum + cabin.totalSeats, 0);
}

export function availableSeats(flight: ManagedFlight): number {
  return flight.cabins.reduce((sum, cabin) => sum + cabin.availableSeats, 0);
}

export const LOCAL_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
