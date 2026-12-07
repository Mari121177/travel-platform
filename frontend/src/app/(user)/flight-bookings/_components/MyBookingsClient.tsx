"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Spinner } from "@/components/ui/Spinner";
import { getErrorMessages } from "@/lib/api/errors";
import { listMyFlightBookings } from "../_lib/api";
import type { BookingGroup, FlightBookingPage } from "../_lib/types";
import { BookingCard } from "./BookingCard";

const TABS: { label: string; value: BookingGroup | undefined }[] = [
  { label: "All", value: undefined },
  { label: "Upcoming", value: "upcoming" },
  { label: "Past", value: "past" },
  { label: "Cancelled", value: "cancelled" },
];

export function MyBookingsClient() {
  const [group, setGroup] = useState<BookingGroup | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<FlightBookingPage | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setErrors(null);
    try {
      setData(await listMyFlightBookings(group, page));
    } catch (e) {
      setErrors(getErrorMessages(e));
    } finally {
      setLoading(false);
    }
  }, [group, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Button
            key={tab.label}
            size="sm"
            variant={tab.value === group ? "primary" : "outline"}
            onClick={() => {
              setGroup(tab.value);
              setPage(1);
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {loading && (
        <div className="flex justify-center py-12 text-brand-600">
          <Spinner size="lg" label="Loading bookings" />
        </div>
      )}

      {!loading && errors && (
        <ErrorState
          title="Could not load your bookings"
          messages={errors}
          onRetry={() => void load()}
        />
      )}

      {!loading && !errors && data && data.data.length === 0 && (
        <EmptyState
          title="No flight bookings here"
          description="When you book a flight it will show up in this list."
          action={
            <Link href="/flights">
              <Button>Search flights</Button>
            </Link>
          }
        />
      )}

      {!loading && !errors && data && data.data.length > 0 && (
        <>
          <div className="space-y-3">
            {data.data.map((b) => (
              <BookingCard key={b.bookingId} booking={b} />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-slate-500">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}