import type { BookingType, CancellationTier } from "./types";

export function isBookingType(value: string): value is BookingType {
  return value === "flight" || value === "hotel";
}

export function isObjectId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value);
}

export function bookingDetailsHref(type: BookingType, bookingId: string) {
  return type === "flight"
    ? `/flight-bookings/${bookingId}`
    : `/hotel-bookings/${bookingId}`;
}

export function myBookingsHref(type: BookingType) {
  return type === "flight" ? "/flight-bookings" : "/hotel-bookings";
}

export function searchHref(type: BookingType) {
  return type === "flight" ? "/flights" : "/hotels";
}

/** Milliseconds left on the hold (0 when expired or missing). */
export function holdRemainingMs(
  holdExpiresAt: string | null,
  now: number,
): number {
  if (!holdExpiresAt) return 0;
  const end = new Date(holdExpiresAt).getTime();
  if (Number.isNaN(end)) return 0;
  return Math.max(0, end - now);
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Flight times arrive in the airport's local time (GEN-06), e.g.
 *  "2026-12-20T10:00:00+02:00". Slice instead of new Date() so the
 *  browser's time zone does not change them. */
export function localDateTime(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

export interface TierRow {
  label: string;
  refundPercent: number;
}

/** Cancellation tiers, most days first, as readable rows.
 *  A tier applies when cancelling at least that many days before;
 *  later cancellations get no refund. */
export function tierRows(
  tiers: CancellationTier[] | undefined,
  type: BookingType,
): TierRow[] {
  const event = type === "flight" ? "departure" : "check-in";
  return [...(tiers ?? [])]
    .map((tier) => ({
      days: tier.daysBeforeDeparture ?? tier.daysBefore ?? 0,
      refundPercent: tier.refundPercent,
    }))
    .sort((a, b) => b.days - a.days)
    .map(({ days, refundPercent }) => ({
      label:
        days === 0
          ? `Up to the day of ${event}`
          : `${days}+ day${days === 1 ? "" : "s"} before ${event}`,
      refundPercent,
    }));
}

export const REFUND_REASON_LABELS: Record<string, string> = {
  UserCancellation: "You cancelled the booking",
  ProviderCancellation: "Cancelled by the provider (full refund)",
  LatePayment: "Payment arrived after the hold expired (full refund)",
};
