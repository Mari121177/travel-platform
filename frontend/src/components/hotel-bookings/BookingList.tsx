"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import {
  effectiveStatus,
  formatStayDate,
  isHoldActive,
  plural,
  summarizeGuests,
} from "@/lib/hotel-bookings/format";
import type {
  BookingGroup,
  HotelBooking,
  HotelBookingPage,
} from "@/lib/hotel-bookings/types";
import { useRemote } from "@/lib/hotel-bookings/useRemote";
import { buttonClasses } from "@/lib/ui";
import { formatCurrency } from "@/lib/utils";
import { BookingStatusBadge } from "./BookingStatusBadge";

type Tab = BookingGroup | "all";

const TABS: { value: Tab; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" },
];

const EMPTY_TEXT: Record<Tab, { title: string; description: string }> = {
  upcoming: {
    title: "No upcoming reservations",
    description: "When you reserve a hotel, it will show up here.",
  },
  past: {
    title: "No past stays yet",
    description: "Completed stays appear here, and you can rate them.",
  },
  cancelled: {
    title: "No cancelled reservations",
    description: "Reservations you cancel will be listed here.",
  },
  all: {
    title: "You have no reservations yet",
    description: "Find a hotel and reserve your first stay.",
  },
};

export function BookingList() {
  const [tab, setTab] = useState<Tab>("upcoming");
  const [page, setPage] = useState(1);

  const load = useCallback(
    (signal: AbortSignal) =>
      api.get<HotelBookingPage>("/hotel-bookings", {
        query: { group: tab === "all" ? undefined : tab, page },
        signal,
      }),
    [tab, page],
  );
  const { state, fetching, reload } = useRemote(load);

  function selectTab(next: Tab) {
    setTab(next);
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Reservation groups" className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Button
            key={item.value}
            role="tab"
            aria-selected={tab === item.value}
            size="sm"
            variant={tab === item.value ? "primary" : "outline"}
            onClick={() => selectTab(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {state.status === "loading" && (
        <div className="space-y-4" aria-busy="true">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      )}

      {state.status === "error" && (
        <ErrorState messages={getErrorMessages(state.error)} onRetry={reload} />
      )}

      {state.status === "ready" && state.data.data.length === 0 && (
        <EmptyState
          title={EMPTY_TEXT[tab].title}
          description={EMPTY_TEXT[tab].description}
          action={
            <Link href="/hotels" className={buttonClasses("primary", "md")}>
              Search hotels
            </Link>
          }
        />
      )}

      {state.status === "ready" && state.data.data.length > 0 && (
        <div className={fetching ? "space-y-4 opacity-60 transition-opacity" : "space-y-4"}>
          {state.data.data.map((booking) => (
            <BookingCard key={booking._id} booking={booking} />
          ))}
          {Math.ceil(state.data.total / state.data.limit) > 1 && (
            <Pagination
              page={state.data.page}
              totalPages={Math.ceil(state.data.total / state.data.limit)}
              onPageChange={setPage}
              disabled={fetching}
            />
          )}
        </div>
      )}
    </div>
  );
}

function BookingCard({ booking }: { booking: HotelBooking }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">{booking.hotelName}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {formatStayDate(booking.checkIn)} to {formatStayDate(booking.checkOut)} ·{" "}
            {plural(booking.nights, "night")}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {plural(booking.rooms.length, "room")} ({booking.rooms.map((room) => room.roomNumber).join(", ")}) ·{" "}
            {summarizeGuests(booking.rooms)}
          </p>
          {booking.reference && (
            <p className="mt-1 text-xs text-slate-500">Reference {booking.reference}</p>
          )}
        </div>
        <BookingStatusBadge status={effectiveStatus(booking)} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Total <span className="font-semibold text-ink">{formatCurrency(booking.totalPrice)}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {isHoldActive(booking) && (
            <Link href={`/checkout/hotel/${booking._id}`} className={buttonClasses("primary", "sm")}>
              Pay now
            </Link>
          )}
          <Link href={`/hotel-bookings/${booking._id}`} className={buttonClasses("outline", "sm")}>
            View details
          </Link>
        </div>
      </div>
    </Card>
  );
}
