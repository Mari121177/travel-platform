import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import type { FlightBookingView } from "../_lib/types";
import { FlightStatusBadge } from "./FlightStatusBadge";

export function BookingCard({ booking }: { booking: FlightBookingView }) {
  const holdActive =
    booking.status === "PendingPayment" &&
    booking.holdExpiresAt !== null &&
    new Date(booking.holdExpiresAt).getTime() > Date.now();

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-ink">
              {booking.origin ?? "—"} → {booking.destination ?? "—"}
            </h3>
            <FlightStatusBadge status={booking.status} />
          </div>
          <p className="text-sm text-slate-600">
            {booking.airlineName ?? "—"} · {booking.flightNumber ?? "—"} ·{" "}
            {booking.cabinClass}
          </p>
          <p className="text-sm text-slate-500">
            Departs{" "}
            {booking.departureLocal
              ? `${booking.departureLocal.slice(0, 10)} ${booking.departureLocal.slice(11, 16)}`
              : formatDateTime(booking.departureTime)}{" "}
            · {booking.passengers.length} passenger
            {booking.passengers.length === 1 ? "" : "s"}
          </p>
          <p className="text-xs text-slate-500">
            Reference: {booking.reference ?? "assigned after payment"}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <p className="text-lg font-bold text-ink">
            {formatCurrency(booking.totalPrice)}
          </p>
          <div className="flex flex-wrap gap-2">
            {holdActive && (
              <Link href={`/checkout/flight/${booking.bookingId}`}>
                <Button size="sm">Continue to payment</Button>
              </Link>
            )}
            <Link href={`/flight-bookings/${booking.bookingId}`}>
              <Button size="sm" variant="outline">
                Details
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}