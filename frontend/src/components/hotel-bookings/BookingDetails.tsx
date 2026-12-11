"use client";

import Link from "next/link";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api/client";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import {
  canCancel,
  describeGuests,
  effectiveStatus,
  formatStayDate,
  isHoldActive,
  plural,
} from "@/lib/hotel-bookings/format";
import type {
  CancelResponse,
  CancellationQuote,
  HotelBooking,
} from "@/lib/hotel-bookings/types";
import { useRemote } from "@/lib/hotel-bookings/useRemote";
import { buttonClasses } from "@/lib/ui";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { isValidMongoId } from "@/lib/validation";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { CancellationPolicy } from "./CancellationPolicy";
import { HoldCountdown } from "./HoldCountdown";
import { RefundStatus } from "./RefundStatus";

export interface BookingDetailsProps {
  id: string;
  /** True right after the hold was created (?held=1). */
  justHeld?: boolean;
}

export function BookingDetails({ id, justHeld = false }: BookingDetailsProps) {
  const valid = isValidMongoId(id);
  const load = useCallback(
    (signal: AbortSignal) =>
      valid
        ? api.get<HotelBooking>(`/hotel-bookings/${id}`, { signal })
        : Promise.reject(new ApiError(404, ["We could not find this reservation."])),
    [id, valid],
  );
  const { state, reload } = useRemote(load);

  const toList = (
    <Link href="/hotel-bookings" className={buttonClasses("outline", "md")}>
      My reservations
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]" aria-busy="true">
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <CardSkeleton />
      </div>
    );
  }

  if (state.status === "error") {
    const notFound = state.error instanceof ApiError && state.error.isNotFound;
    return (
      <ErrorState
        title={notFound ? "Reservation not found" : undefined}
        messages={getErrorMessages(state.error)}
        onRetry={notFound ? undefined : reload}
        action={toList}
      />
    );
  }

  return <Details booking={state.data} justHeld={justHeld} reload={reload} />;
}

// ---------------- loaded view ----------------

function Details({
  booking,
  justHeld,
  reload,
}: {
  booking: HotelBooking;
  justHeld: boolean;
  reload: () => void;
}) {
  const status = effectiveStatus(booking);
  const holdActive = isHoldActive(booking);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [quote, setQuote] = useState<CancellationQuote | null>(null);
  const [quoteErrors, setQuoteErrors] = useState<string[] | null>(null);
  const [cancelErrors, setCancelErrors] = useState<string[] | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const quoteRequest = useRef(0);

  async function openCancel() {
    const request = ++quoteRequest.current;
    setQuote(null);
    setQuoteErrors(null);
    setCancelErrors(null);
    setCancelOpen(true);
    try {
      const result = await api.get<CancellationQuote>(
        `/hotel-bookings/${booking._id}/cancellation-quote`,
      );
      if (quoteRequest.current === request) setQuote(result);
    } catch (error) {
      if (quoteRequest.current !== request) return;
      // Never let the user confirm without seeing the refund: close the dialog and offer a retry.
      setCancelOpen(false);
      setQuoteErrors(getErrorMessages(error));
    }
  }

  function closeCancel() {
    quoteRequest.current += 1; // ignore a quote that is still on its way
    setCancelOpen(false);
  }

  async function confirmCancel() {
    if (!quote) return; // the dialog keeps the button disabled until the quote is loaded
    setCancelling(true);
    setCancelErrors(null);
    try {
      const result = await api.post<CancelResponse>(`/hotel-bookings/${booking._id}/cancel`);
      setCancelOpen(false);
      setNotice(
        result.refund.refundAmount > 0
          ? `Your reservation was cancelled. A refund of ${formatCurrency(result.refund.refundAmount)} (${result.refund.refundPercent}%) is on its way.`
          : "Your reservation was cancelled. No refund applies under the hotel policy.",
      );
      reload();
    } catch (error) {
      setCancelErrors(getErrorMessages(error));
    } finally {
      setCancelling(false);
    }
  }

  const checkInLine = `${formatStayDate(booking.checkIn)}${booking.checkInTime ? ` from ${booking.checkInTime}` : ""}`;
  const checkOutLine = `${formatStayDate(booking.checkOut)}${booking.checkOutTime ? ` by ${booking.checkOutTime}` : ""}`;

  return (
    <div className="space-y-4">
      {notice && (
        <Alert variant="success" onDismiss={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {quoteErrors && (
        <Alert variant="error" title="We could not check your refund" onDismiss={() => setQuoteErrors(null)}>
          {quoteErrors.map((message) => (
            <p key={message}>{message}</p>
          ))}
          <div className="mt-3">
            <Button size="sm" variant="outline" onClick={openCancel}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {holdActive && booking.holdExpiresAt && (
        <Alert
          variant="warning"
          title={justHeld ? "Your rooms are held for you" : "Complete your payment"}
        >
          <p>
            Pay within <HoldCountdown holdExpiresAt={booking.holdExpiresAt} onExpired={reload} /> or the
            rooms are released.
          </p>
          <div className="mt-3">
            <Link href={`/checkout/hotel/${booking._id}`} className={buttonClasses("primary", "md")}>
              Continue to payment
            </Link>
          </div>
        </Alert>
      )}

      {status === "Expired" && (
        <Alert variant="warning" title="This hold has ended">
          <p>The rooms were released because the payment was not completed in time.</p>
          <div className="mt-3">
            <Link href={`/hotels/${booking.hotelId}`} className={buttonClasses("outline", "md")}>
              Choose rooms again
            </Link>
          </div>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>{booking.hotelName}</CardTitle>
                  <p className="text-sm text-slate-500">
                    {booking.reference ? `Reference ${booking.reference}` : "No reference yet"}
                  </p>
                </div>
                <BookingStatusBadge status={status} />
              </div>
            </CardHeader>
            <dl className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-2 sm:px-6">
              <Fact label="Check-in" value={checkInLine} />
              <Fact label="Check-out" value={checkOutLine} />
              <Fact label="Length of stay" value={plural(booking.nights, "night")} />
              <Fact label="Booked on" value={formatDateTime(booking.createdAt)} />
            </dl>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rooms and guests</CardTitle>
            </CardHeader>
            <ul className="divide-y divide-line">
              {booking.rooms.map((room) => (
                <li key={room.roomId} className="flex flex-wrap items-start justify-between gap-2 px-5 py-4 text-sm sm:px-6">
                  <div>
                    <p className="font-medium text-ink">
                      Room {room.roomNumber}
                      {room.roomType ? ` · ${room.roomType}` : ""}
                    </p>
                    <p className="text-slate-500">{describeGuests(room)}</p>
                  </div>
                  <p className="text-right text-slate-600">
                    {formatCurrency(room.pricePerNight * booking.nights)}
                    <span className="block text-xs text-slate-500">
                      {formatCurrency(room.pricePerNight)} x {plural(booking.nights, "night")}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Payment</CardTitle>
            </CardHeader>
            <div className="space-y-3 px-5 py-4 text-sm sm:px-6">
              <div className="flex items-baseline justify-between">
                <span className="font-semibold text-ink">Total</span>
                <span className="text-lg font-semibold text-ink">{formatCurrency(booking.totalPrice)}</span>
              </div>

              {status === "Cancelled" && (
                <div className="space-y-2 border-t border-line pt-3">
                  <p className="text-slate-600">
                    {booking.refundAmount && booking.refundAmount > 0
                      ? `Refund: ${formatCurrency(booking.refundAmount)} (${booking.refundPercent ?? 0}%).`
                      : "No refund applied."}
                  </p>
                  {booking.refundAmount !== null && booking.refundAmount > 0 && (
                    <RefundStatus bookingId={booking._id} />
                  )}
                </div>
              )}

              {canCancel(booking) && (
                <Button variant="danger" fullWidth onClick={openCancel}>
                  Cancel reservation
                </Button>
              )}
              {status === "Confirmed" && !canCancel(booking) && (
                <p className="text-slate-500">Cancellation is no longer possible once the stay has started.</p>
              )}
              {status === "Completed" && (
                <Link
                  href={`/reviews?bookingId=${booking._id}`}
                  className={buttonClasses("primary", "md", "w-full")}
                >
                  Rate your stay
                </Link>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cancellation policy</CardTitle>
            </CardHeader>
            <div className="px-5 py-4 sm:px-6">
              <CancellationPolicy tiers={booking.cancellationTiers} />
            </div>
          </Card>

          <Link href="/hotel-bookings" className={buttonClasses("outline", "md", "w-full")}>
            Back to my reservations
          </Link>
        </aside>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onClose={closeCancel}
        onConfirm={confirmCancel}
        title="Cancel this reservation?"
        description={
          quote
            ? quote.refundAmount > 0
              ? `You will get ${formatCurrency(quote.refundAmount)} back (${quote.refundPercent}% of ${formatCurrency(quote.totalPrice)}). The rooms are released and this cannot be undone.`
              : "No refund applies at this point under the hotel policy. The rooms are released and this cannot be undone."
            : "Checking your refund..."
        }
        confirmLabel="Cancel reservation"
        cancelLabel="Keep reservation"
        variant="danger"
        loading={cancelling || quote === null}
      >
        {cancelErrors && (
          <Alert variant="error">
            {cancelErrors.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </Alert>
        )}
      </ConfirmDialog>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}
