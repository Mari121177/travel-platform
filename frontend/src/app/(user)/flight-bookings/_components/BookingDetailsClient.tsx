"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Spinner } from "@/components/ui/Spinner";
import { RefundStatus } from "@/components/hotel-bookings/RefundStatus";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import {
  cancelFlightBooking,
  downloadETicket,
  getCancelPreview,
  getFlightTimes,
  getMyFlightBooking,
} from "../_lib/api";
import { formatLocal, type FlightTimes } from "../_lib/flightTimes";
import type { CancelPreview, FlightBookingView } from "../_lib/types";
import { FlightStatusBadge } from "./FlightStatusBadge";
import { HoldCountdown } from "./HoldCountdown";

/** Whole days left before departure, rounded down like the backend (FLT-09). */
function daysBeforeDeparture(departure: string): number {
  return Math.max(
    0,
    Math.floor((new Date(departure).getTime() - Date.now()) / 86_400_000),
  );
}

export function BookingDetailsClient({ id }: { id: string }) {
  const [booking, setBooking] = useState<FlightBookingView | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);

  const [preview, setPreview] = useState<CancelPreview | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionErrors, setActionErrors] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [outbound, setOutbound] = useState<FlightTimes | null>(null);
  const [returnFlight, setReturnFlight] = useState<FlightTimes | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrors(null);
    setNotFound(false);
    try {
      setBooking(await getMyFlightBooking(id));
    } catch (e) {
      if (e instanceof ApiError && e.isNotFound) setNotFound(true);
      else setErrors(getErrorMessages(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const flightId = booking?.flightId;
  const returnFlightId = booking?.returnFlightId;
  useEffect(() => {
    let cancelled = false;
    setOutbound(null);
    setReturnFlight(null);
    if (!flightId) return;
    getFlightTimes(flightId)
      .then((f) => {
        if (!cancelled) setOutbound(f);
      })
      .catch(() => {});
    if (returnFlightId) {
      getFlightTimes(returnFlightId)
        .then((f) => {
          if (!cancelled) setReturnFlight(f);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [flightId, returnFlightId]);

  async function openCancel() {
    setActionErrors(null);
    setNotice(null);
    setPreviewLoading(true);
    try {
      setPreview(await getCancelPreview(id));
      setDialogOpen(true);
    } catch (e) {
      setActionErrors(getErrorMessages(e));
    } finally {
      setPreviewLoading(false);
    }
  }

  async function confirmCancel() {
    setCancelling(true);
    setActionErrors(null);
    try {
      const updated = await cancelFlightBooking(id);
      setBooking(updated);
      setDialogOpen(false);
      setNotice(
        preview && preview.refundAmount > 0
          ? `Booking cancelled. A refund of ${formatCurrency(preview.refundAmount)} (${preview.refundPercent}%) has been requested.`
          : "Booking cancelled. No refund applies under the airline's policy.",
      );
    } catch (e) {
      setDialogOpen(false);
      setActionErrors(getErrorMessages(e));
    } finally {
      setCancelling(false);
    }
  }

  async function onDownload() {
    if (!booking) return;
    setDownloading(true);
    setActionErrors(null);
    try {
      await downloadETicket(booking.bookingId, booking.reference);
    } catch (e) {
      setActionErrors(getErrorMessages(e));
    } finally {
      setDownloading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12 text-brand-600">
        <Spinner size="lg" label="Loading booking" />
      </div>
    );
  }

  if (notFound) {
    return (
      <ErrorState
        title="Booking not found"
        message="This booking does not exist or belongs to another account."
        action={
          <Link href="/flight-bookings">
            <Button variant="outline">Back to my bookings</Button>
          </Link>
        }
      />
    );
  }

  if (errors || !booking) {
    return (
      <ErrorState
        title="Could not load this booking"
        messages={errors ?? undefined}
        onRetry={() => void load()}
      />
    );
  }

  const holdActive =
    booking.status === "PendingPayment" &&
    booking.holdExpiresAt !== null &&
    new Date(booking.holdExpiresAt).getTime() > Date.now();
  const canCancel =
    booking.status === "Confirmed" &&
    booking.departureTime !== null &&
    new Date(booking.departureTime).getTime() > Date.now();
  const canDownload = booking.status === "Confirmed";

  return (
    <div className="space-y-5">
      {notice && <Alert variant="success">{notice}</Alert>}
      {actionErrors && (
        <Alert variant="error" onDismiss={() => setActionErrors(null)}>
          {actionErrors.map((m, i) => (
            <p key={i}>{m}</p>
          ))}
        </Alert>
      )}

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>
            {booking.origin ?? "—"} → {booking.destination ?? "—"}
          </CardTitle>
          <FlightStatusBadge status={booking.status} />
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p>
            <span className="text-slate-500">Reference:</span>{" "}
            <span className="font-semibold">
              {booking.reference ?? "assigned after payment"}
            </span>
          </p>
          <p>
            {booking.airlineName ?? "—"} · {booking.flightNumber ?? "—"} ·{" "}
            {booking.cabinClass}
          </p>
          <p>
            Departs{" "}
            {outbound
              ? `${formatLocal(outbound.departureLocal)} (local time, ${outbound.origin.timeZone})`
              : formatDateTime(booking.departureTime)}
          </p>
          <p>
            Arrives{" "}
            {outbound
              ? `${formatLocal(outbound.arrivalLocal)} (local time, ${outbound.destination.timeZone})`
              : formatDateTime(booking.arrivalTime)}
          </p>
          {returnFlight && (
            <>
              <p>
                Return departs {formatLocal(returnFlight.departureLocal)} (local
                time, {returnFlight.origin.timeZone})
              </p>
              <p>
                Return arrives {formatLocal(returnFlight.arrivalLocal)} (local
                time, {returnFlight.destination.timeZone})
              </p>
            </>
          )}
          {booking.cancelledAt && (
            <p>Cancelled {formatDateTime(booking.cancelledAt)}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Passengers</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {booking.passengers.map((p, i) => (
              <li key={i}>
                {p.fullName} ({p.type}) · extra bags: {p.extraBags}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p>Fare: {formatCurrency(booking.baseFare)}</p>
          <p>Baggage fee: {formatCurrency(booking.baggageFee)}</p>
          <p className="text-lg font-bold text-ink">
            Total: {formatCurrency(booking.totalPrice)}
          </p>
          {booking.status === "Cancelled" && booking.refundAmount !== null && (
            <p>Refund: {formatCurrency(booking.refundAmount)}</p>
          )}
          {booking.status === "Cancelled" &&
            booking.refundAmount !== null &&
            booking.refundAmount > 0 && (
              <div className="border-t border-line pt-3">
                <RefundStatus bookingId={booking.bookingId} type="flight" />
              </div>
            )}
          {booking.status === "PendingPayment" &&
            booking.holdExpiresAt &&
            holdActive && (
              <p>
                <HoldCountdown
                  expiresAt={booking.holdExpiresAt}
                  onExpire={() => void load()}
                />
              </p>
            )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        {holdActive && (
          <Link href={`/checkout/flight/${booking.bookingId}`}>
            <Button>Continue to payment</Button>
          </Link>
        )}
        {canDownload && (
          <Button
            variant="outline"
            onClick={() => void onDownload()}
            loading={downloading}
          >
            Download e-ticket
          </Button>
        )}
        {canCancel && (
          <Button
            variant="danger"
            onClick={() => void openCancel()}
            loading={previewLoading}
          >
            Cancel booking
          </Button>
        )}
        <Link href="/flight-bookings">
          <Button variant="outline">Back to my bookings</Button>
        </Link>
      </div>

      <ConfirmDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onConfirm={() => void confirmCancel()}
        title="Cancel this booking?"
        confirmLabel="Yes, cancel booking"
        cancelLabel="Keep booking"
        loading={cancelling}
        description="This cannot be undone. Your seats are released."
      >
        {preview && (
          <div className="space-y-1 text-sm">
            <p>Total paid: {formatCurrency(preview.totalPrice)}</p>
            {booking.departureTime && (
              <p>
                Departure is in {daysBeforeDeparture(booking.departureTime)}{" "}
                full {daysBeforeDeparture(booking.departureTime) === 1 ? "day" : "days"}.
              </p>
            )}
            <p>Refund percentage: {preview.refundPercent}%</p>
            <p className="font-bold text-ink">
              Refund amount: {formatCurrency(preview.refundAmount)}
            </p>
            {preview.refundAmount === 0 && (
              <p className="text-amber-700">
                Under the airline&apos;s policy, no refund applies at this time.
              </p>
            )}
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}