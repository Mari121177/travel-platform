import type { BadgeVariant } from "@/components/ui/Badge";
import type {
  BookedRoom,
  BookingStatus,
  CancellationTier,
  HotelBooking,
} from "./types";

export const STATUS_LABELS: Record<BookingStatus, string> = {
  PendingPayment: "Awaiting payment",
  Confirmed: "Confirmed",
  Completed: "Completed",
  Cancelled: "Cancelled",
  Expired: "Expired",
};

export const STATUS_VARIANTS: Record<BookingStatus, BadgeVariant> = {
  PendingPayment: "warning",
  Confirmed: "success",
  Completed: "info",
  Cancelled: "danger",
  Expired: "neutral",
};

/** Same day boundary as the backend (UTC). */
export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Formats a YYYY-MM-DD stay date without any time-zone shift. */
export function formatStayDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function plural(
  count: number,
  singular: string,
  pluralForm = `${singular}s`,
): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function isHoldActive(
  booking: Pick<HotelBooking, "status" | "holdExpiresAt">,
): boolean {
  return (
    booking.status === "PendingPayment" &&
    !!booking.holdExpiresAt &&
    new Date(booking.holdExpiresAt).getTime() > Date.now()
  );
}

/** A pending reservation whose hold ran out is shown as Expired, even before the server timer ran. */
export function effectiveStatus(
  booking: Pick<HotelBooking, "status" | "holdExpiresAt">,
): BookingStatus {
  if (booking.status === "PendingPayment" && !isHoldActive(booking)) {
    return "Expired";
  }
  return booking.status;
}

/** The backend allows cancelling a Confirmed reservation strictly before the check-in date. */
export function canCancel(
  booking: Pick<HotelBooking, "status" | "checkIn">,
): boolean {
  return booking.status === "Confirmed" && booking.checkIn > todayUtc();
}

/** Human-readable cancellation policy, highest threshold first. */
export function describeTiers(tiers: CancellationTier[] | undefined): string[] {
  const sorted = [...(tiers ?? [])].sort((a, b) => b.daysBefore - a.daysBefore);
  if (sorted.length === 0) return ["Cancellations are not refunded."];
  const lines = sorted.map((tier) =>
    tier.daysBefore === 0
      ? `Cancel any time before check-in: ${tier.refundPercent}% refund.`
      : `Cancel ${plural(tier.daysBefore, "day")} or more before check-in: ${tier.refundPercent}% refund.`,
  );
  if (sorted[sorted.length - 1].daysBefore > 0) {
    lines.push("Later than that: no refund.");
  }
  return lines;
}

export function describeGuests(
  room: Pick<BookedRoom, "adults" | "childrenAges">,
): string {
  const adults = plural(room.adults, "adult");
  if (room.childrenAges.length === 0) return adults;
  const ages = room.childrenAges.map((age) => (age === 0 ? "under 1" : String(age)));
  return `${adults}, ${plural(room.childrenAges.length, "child", "children")} (ages ${ages.join(", ")})`;
}

/** Total guests over all rooms of a reservation, for example "3 adults, 1 child". */
export function summarizeGuests(
  rooms: Pick<BookedRoom, "adults" | "childrenAges">[],
): string {
  const adults = rooms.reduce((sum, room) => sum + room.adults, 0);
  const children = rooms.reduce((sum, room) => sum + room.childrenAges.length, 0);
  return children > 0
    ? `${plural(adults, "adult")}, ${plural(children, "child", "children")}`
    : plural(adults, "adult");
}
