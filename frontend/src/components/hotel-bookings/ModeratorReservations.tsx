"use client";

import { useCallback, useState } from "react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { THead, Table } from "@/components/ui/Table";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { formatStayDate, summarizeGuests } from "@/lib/hotel-bookings/format";
import type {
  ModeratorReservation,
  ModeratorReservationPage,
  ReservationStatus,
} from "@/lib/hotel-bookings/types";
import { useRemote } from "@/lib/hotel-bookings/useRemote";
import { formatCurrency } from "@/lib/utils";
import { BookingStatusBadge } from "./BookingStatusBadge";

const FILTERS: { value: "" | ReservationStatus; label: string }[] = [
  { value: "", label: "All reservations" },
  { value: "Confirmed", label: "Confirmed" },
  { value: "Completed", label: "Completed" },
  { value: "PendingPayment", label: "Awaiting payment" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "Expired", label: "Expired" },
];

/** HTL-22: reservations of the hotel assigned to the logged-in hotel moderator. */
export function ModeratorReservations() {
  const { user, status } = useAuth();
  const hotelId = user?.assignedProviderId ?? null;

  if (status === "loading") {
    return (
      <div aria-busy="true">
        <CardSkeleton />
      </div>
    );
  }
  if (!hotelId) {
    return (
      <ErrorState
        title="No hotel is assigned to your account"
        message="Ask an administrator to link your moderator account to a hotel."
      />
    );
  }
  return <ReservationsTable hotelId={hotelId} />;
}

function ReservationsTable({ hotelId }: { hotelId: string }) {
  const [filter, setFilter] = useState<"" | ReservationStatus>("");
  const [page, setPage] = useState(1);

  const load = useCallback(
    (signal: AbortSignal) =>
      api.get<ModeratorReservationPage>(`/hotels/${hotelId}/reservations`, {
        query: { status: filter || undefined, page },
        signal,
      }),
    [hotelId, filter, page],
  );
  const { state, fetching, reload } = useRemote(load);

  return (
    <div className="space-y-5">
      <div className="max-w-xs">
        <Select
          label="Status"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value as "" | ReservationStatus);
            setPage(1);
          }}
        >
          {FILTERS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>

      {state.status === "loading" && (
        <div aria-busy="true" className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      )}

      {state.status === "error" && (
        <ErrorState messages={getErrorMessages(state.error)} onRetry={reload} />
      )}

      {state.status === "ready" && state.data.data.length === 0 && (
        <EmptyState
          title="No reservations found"
          description={
            filter
              ? "No reservation has this status. Try another filter."
              : "Reservations for your hotel will appear here."
          }
        />
      )}

      {state.status === "ready" && state.data.data.length > 0 && (
        <div className={fetching ? "space-y-4 opacity-60 transition-opacity" : "space-y-4"}>
          <Card className="overflow-hidden">
            <Table>
              <THead>
                <tr>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Guest</th>
                  <th className="px-4 py-3 font-semibold">Stay</th>
                  <th className="px-4 py-3 font-semibold">Rooms</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </THead>
              <tbody>
                {state.data.data.map((reservation) => (
                  <ReservationRow key={reservation._id} reservation={reservation} />
                ))}
              </tbody>
            </Table>
          </Card>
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

function ReservationRow({ reservation }: { reservation: ModeratorReservation }) {
  return (
    <tr className="border-t border-line align-top">
      <td className="px-4 py-3 text-ink">{reservation.reference ?? "Pending"}</td>
      <td className="px-4 py-3">
        <p className="font-medium text-ink">{reservation.guest.name}</p>
        {reservation.guest.email && <p className="text-xs text-slate-500">{reservation.guest.email}</p>}
      </td>
      <td className="px-4 py-3 text-slate-700">
        {formatStayDate(reservation.checkIn)} to {formatStayDate(reservation.checkOut)}
      </td>
      <td className="px-4 py-3 text-slate-700">
        <p>{reservation.rooms.map((room) => room.roomNumber).join(", ")}</p>
        <p className="text-xs text-slate-500">{summarizeGuests(reservation.rooms)}</p>
      </td>
      <td className="px-4 py-3 text-right text-ink">{formatCurrency(reservation.totalPrice)}</td>
      <td className="px-4 py-3">
        <BookingStatusBadge status={reservation.status} />
      </td>
    </tr>
  );
}
