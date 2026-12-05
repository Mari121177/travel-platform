"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { ErrorState } from "@/components/ui/ErrorState";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { BookingSummary } from "./_components/BookingSummary";
import { RefundPanel } from "./_components/RefundPanel";
import {
  BookingNotFound,
  ExpiredPanel,
  PaidPanel,
} from "./_components/StatusPanels";
import { CheckoutFlow } from "./CheckoutFlow";
import { checkoutApi } from "./_lib/api";
import { holdRemainingMs, isBookingType, isObjectId } from "./_lib/format";
import type { BookingType, CheckoutInfo } from "./_lib/types";

type LoadState =
  | { status: "loading" }
  | { status: "notfound" }
  | { status: "error"; messages: string[] }
  | { status: "ready"; info: CheckoutInfo };

const TITLES: Record<string, { title: string; description: string }> = {
  PendingPayment: {
    title: "Checkout",
    description: "Review the policies and pay securely to confirm your booking.",
  },
  Confirmed: {
    title: "Booking confirmed",
    description: "This booking is paid and confirmed.",
  },
  Completed: {
    title: "Booking completed",
    description: "This booking is paid and the trip is over.",
  },
  Expired: {
    title: "Hold expired",
    description: "This booking can no longer be paid.",
  },
  Cancelled: {
    title: "Refund status",
    description: "This booking was cancelled. Here is the status of its refund.",
  },
};

function CheckoutSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <div className="skeleton h-4 w-28" />
        <div className="skeleton h-8 w-56" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <CardSkeleton />
      </div>
    </div>
  );
}

export function CheckoutClient() {
  const params = useParams<{ bookingType: string; bookingId: string }>();
  const rawType = params.bookingType ?? "";
  const bookingId = params.bookingId ?? "";
  const valid = isBookingType(rawType) && isObjectId(bookingId);
  const type: BookingType = rawType === "hotel" ? "hotel" : "flight";

  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [justPaid, setJustPaid] = useState(false);
  const [holdExpired, setHoldExpired] = useState(false);
  const [summaryKey, setSummaryKey] = useState(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!valid) {
      setState({ status: "notfound" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading" });
    checkoutApi
      .info(type, bookingId, controller.signal)
      .then((info) => {
        // The server marks the booking Expired a little after the hold ends.
        setHoldExpired(
          info.status === "PendingPayment" &&
            holdRemainingMs(info.holdExpiresAt, Date.now()) <= 0,
        );
        setState({ status: "ready", info });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
          setState({ status: "notfound" });
          return;
        }
        setState({ status: "error", messages: getErrorMessages(err) });
      });
    return () => controller.abort();
  }, [valid, type, bookingId, reloadKey]);

  const handleSettled = useCallback((info: CheckoutInfo) => {
    setJustPaid(info.status === "Confirmed" || info.status === "Completed");
    setSummaryKey((key) => key + 1); // load the new booking reference
    setState({ status: "ready", info });
  }, []);

  const handleHoldExpired = useCallback(() => setHoldExpired(true), []);

  if (state.status === "loading") return <CheckoutSkeleton />;

  if (state.status === "notfound") {
    return (
      <div className="space-y-6">
        <PageHeader title="Checkout" />
        <BookingNotFound />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-6">
        <PageHeader title="Checkout" />
        <ErrorState
          title="Could not load this booking"
          messages={state.messages}
          onRetry={reload}
        />
      </div>
    );
  }

  const { info } = state;
  const pending = info.status === "PendingPayment";
  const expired = info.status === "Expired" || (pending && holdExpired);
  const heading = expired
    ? TITLES.Expired
    : (TITLES[info.status] ?? { title: "Checkout", description: "" });

  let main: React.ReactNode;
  if (expired) {
    main = (
      <>
        <ExpiredPanel type={type} />
        {/* A payment that arrived after the hold ended is refunded in full. */}
        <RefundPanel type={type} bookingId={bookingId} hideWhenMissing />
      </>
    );
  } else if (pending) {
    main = (
      <CheckoutFlow
        info={info}
        onSettled={handleSettled}
        onHoldExpired={handleHoldExpired}
        onReload={reload}
      />
    );
  } else if (info.status === "Confirmed" || info.status === "Completed") {
    main = <PaidPanel type={type} bookingId={bookingId} justPaid={justPaid} />;
  } else if (info.status === "Cancelled") {
    main = <RefundPanel type={type} bookingId={bookingId} />;
  } else {
    main = (
      <Alert variant="info">
        This booking is {info.status}, so it cannot be paid here.
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={type === "flight" ? "Flight booking" : "Hotel reservation"}
        title={heading.title}
        description={heading.description}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-6">{main}</div>
        <aside className="lg:sticky lg:top-24">
          <BookingSummary
            type={type}
            bookingId={bookingId}
            totalPrice={info.totalPrice}
            currency={info.currency}
            refreshKey={summaryKey}
          />
        </aside>
      </div>
    </div>
  );
}
