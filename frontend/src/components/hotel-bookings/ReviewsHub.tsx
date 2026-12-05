"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { formatStayDate, plural } from "@/lib/hotel-bookings/format";
import type { HotelBookingPage } from "@/lib/hotel-bookings/types";
import { useRemote } from "@/lib/hotel-bookings/useRemote";
import { isValidMongoId } from "@/lib/validation";
import { buttonClasses } from "@/lib/ui";
import { ReviewEditor } from "./ReviewEditor";

/** /reviews?bookingId=... opens the review of one stay; /reviews lists the stays that can be reviewed. */
export function ReviewsHub({ bookingId }: { bookingId?: string }) {
  if (bookingId && isValidMongoId(bookingId)) {
    return <ReviewEditor bookingId={bookingId} />;
  }
  return <PastStays />;
}

function PastStays() {
  const [page, setPage] = useState(1);
  const load = useCallback(
    (signal: AbortSignal) =>
      api.get<HotelBookingPage>("/hotel-bookings", { query: { group: "past", page }, signal }),
    [page],
  );
  const { state, fetching, reload } = useRemote(load);

  if (state.status === "loading") {
    return (
      <div className="space-y-4" aria-busy="true">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }
  if (state.status === "error") {
    return <ErrorState messages={getErrorMessages(state.error)} onRetry={reload} />;
  }
  if (state.data.data.length === 0) {
    return (
      <EmptyState
        title="No completed stays yet"
        description="After a stay ends, you can rate it here."
        action={
          <Link href="/hotels" className={buttonClasses("primary", "md")}>
            Search hotels
          </Link>
        }
      />
    );
  }

  const totalPages = Math.ceil(state.data.total / state.data.limit);
  return (
    <div className={fetching ? "space-y-4 opacity-60 transition-opacity" : "space-y-4"}>
      <p className="text-sm text-slate-600">Choose a completed stay to rate, edit or delete your review.</p>
      {state.data.data.map((booking) => (
        <Card key={booking._id} className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">{booking.hotelName}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {formatStayDate(booking.checkIn)} to {formatStayDate(booking.checkOut)} ·{" "}
                {plural(booking.nights, "night")}
              </p>
            </div>
            <Link href={`/reviews?bookingId=${booking._id}`} className={buttonClasses("primary", "sm")}>
              Review this stay
            </Link>
          </div>
        </Card>
      ))}
      {totalPages > 1 && (
        <Pagination page={state.data.page} totalPages={totalPages} onPageChange={setPage} disabled={fetching} />
      )}
    </div>
  );
}
