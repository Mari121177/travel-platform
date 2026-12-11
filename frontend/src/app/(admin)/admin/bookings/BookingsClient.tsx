"use client";

import { useEffect, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { formatCurrency, formatDateTime } from "@/lib/utils";

type BookingStatus =
  | "PendingPayment"
  | "Confirmed"
  | "Expired"
  | "Cancelled"
  | "Completed";

interface BaseBooking {
  bookingId: string;
  reference: string | null;
  userId: string;
  userName?: string | null;
  userEmail?: string | null;
  totalPrice: number;
  status: BookingStatus;
  createdAt: string;
}

interface HotelBooking extends BaseBooking {
  type: "hotel";
  hotelId: string;
  hotelName: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
}

interface FlightBooking extends BaseBooking {
  type: "flight";
  flightId: string;
  flightNumber: string;
  airlineId: string;
  airlineName: string;
  origin: string; // IATA
  destination: string; // IATA
  departureTime: string; // UTC
  arrivalTime: string; // UTC
  departureTimeZone?: string | null; // GEN-06
  departureLocal?: string | null; // GEN-06, e.g. 2026-12-20T10:00
}

type AdminBooking = HotelBooking | FlightBooking;

interface BookingsPage {
  data: AdminBooking[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface Filters {
  type: string;
  status: string;
  from: string;
  to: string;
  travelFrom: string;
  travelTo: string;
}

const EMPTY_FILTERS: Filters = {
  type: "all",
  status: "",
  from: "",
  to: "",
  travelFrom: "",
  travelTo: "",
};

const STATUSES: { value: BookingStatus; label: string; variant: BadgeVariant }[] = [
  { value: "PendingPayment", label: "Pending payment", variant: "warning" },
  { value: "Confirmed", label: "Confirmed", variant: "success" },
  { value: "Completed", label: "Completed", variant: "info" },
  { value: "Cancelled", label: "Cancelled", variant: "danger" },
  { value: "Expired", label: "Expired", variant: "neutral" },
];

// GEN-06: prefer the departure airport&apos;s local time from the backend. Fall
// back to a clearly labelled UTC instant only if the airport is unknown.
function formatDeparture(booking: FlightBooking): string {
  if (booking.departureLocal) {
    const local = `${booking.departureLocal.slice(0, 10)} ${booking.departureLocal.slice(11, 16)}`;
    return booking.departureTimeZone
      ? `${local} (${booking.departureTimeZone})`
      : local;
  }
  const formatted = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(booking.departureTime));
  return `${formatted} UTC`;
}

export function BookingsClient() {
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] = useState<BookingsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setErrors([]);
      try {
        const result = await api.get<BookingsPage>("/admin/bookings", {
          query: {
            type: applied.type,
            status: applied.status || undefined,
            from: applied.from || undefined,
            to: applied.to || undefined,
            travelFrom: applied.travelFrom || undefined,
            travelTo: applied.travelTo || undefined,
            page,
          },
          signal: controller.signal,
        });
        if (active) {
          setData(result);
          if (result.totalPages > 0 && page > result.totalPages) {
            setPage(result.totalPages);
          }
        }
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setErrors(getErrorMessages(error));
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [page, applied, reloadKey]);

  function setField(key: keyof Filters, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function handleApply(event: FormEvent) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setRangeError("The booked-from date cannot be after the booked-to date.");
      return;
    }
    if (draft.travelFrom && draft.travelTo && draft.travelFrom > draft.travelTo) {
      setRangeError("The travel-from date cannot be after the travel-to date.");
      return;
    }
    setRangeError(null);
    setApplied(draft);
    setPage(1);
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setRangeError(null);
    setPage(1);
  }

  const bookings = data?.data ?? [];
  const hasFilters = JSON.stringify(applied) !== JSON.stringify(EMPTY_FILTERS);
  const pages = data?.totalPages ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        eyebrow="Administration"
        description="All flight and hotel bookings, newest first. Filter by type, status, booking date and travel date."
        actions={
          <Badge variant="neutral">
            {data
              ? `${data.total} ${data.total === 1 ? "booking" : "bookings"}`
              : "Loading…"}
          </Badge>
        }
      />

      <form
        onSubmit={handleApply}
        className="card-surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <Select
          label="Type"
          value={draft.type}
          onChange={(event) => setField("type", event.target.value)}
        >
          <option value="all">All bookings</option>
          <option value="flight">Flights</option>
          <option value="hotel">Hotels</option>
        </Select>
        <Select
          label="Status"
          placeholder="Any status"
          value={draft.status}
          onChange={(event) => setField("status", event.target.value)}
        >
          {STATUSES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
        <div className="hidden lg:block" />
        <Input
          label="Booked from"
          type="date"
          value={draft.from}
          onChange={(event) => setField("from", event.target.value)}
        />
        <Input
          label="Booked to"
          type="date"
          value={draft.to}
          onChange={(event) => setField("to", event.target.value)}
        />
        <div className="hidden lg:block" />
        <Input
          label="Travel from"
          hint="Flights: matched on the UTC departure date, so it can differ from the local time in the table"
          type="date"
          value={draft.travelFrom}
          onChange={(event) => setField("travelFrom", event.target.value)}
        />
        <Input
          label="Travel to"
          hint="Flights: matched on the UTC departure date, so it can differ from the local time in the table"
          type="date"
          value={draft.travelTo}
          onChange={(event) => setField("travelTo", event.target.value)}
        />
        <div className="flex items-end gap-2">
          <Button type="submit">Apply filters</Button>
          {hasFilters && (
            <Button type="button" variant="outline" onClick={clearFilters}>
              Clear
            </Button>
          )}
        </div>
        {rangeError && (
          <p className="error-text sm:col-span-2 lg:col-span-3">{rangeError}</p>
        )}
      </form>

      <div className="card-surface overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">All bookings</h2>
            <p className="text-sm text-slate-500">
              Newest first, 10 per page. Flight departure times are shown in the departure airport&apos;s local time.
            </p>
          </div>
          {loading && data && (
            <span className="text-xs font-medium text-slate-400">Updating…</span>
          )}
        </div>

        {loading && !data ? (
          <TableSkeleton rows={6} columns={7} />
        ) : errors.length > 0 ? (
          <div className="p-5">
            <ErrorState
              title="Could not load the bookings"
              messages={errors}
              onRetry={() => setReloadKey((key) => key + 1)}
            />
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No bookings found"
              description={
                hasFilters
                  ? "Try different filters."
                  : "Bookings will appear here once users start booking."
              }
              action={
                hasFilters ? (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <Table>
            <THead>
              <Tr>
                <Th>Reference</Th>
                <Th>Type</Th>
                <Th>Booking</Th>
                <Th>Total</Th>
                <Th>Status</Th>
                <Th>Booked</Th>
                <Th>User</Th>
              </Tr>
            </THead>
            <TBody>
              {bookings.map((booking) => {
                const status = STATUSES.find((s) => s.value === booking.status);
                return (
                  <Tr key={`${booking.type}-${booking.bookingId}`}>
                    <Td className="whitespace-nowrap font-medium text-ink">
                      {booking.reference ?? "—"}
                    </Td>
                    <Td>
                      <Badge variant={booking.type === "flight" ? "brand" : "info"}>
                        {booking.type === "flight" ? "Flight" : "Hotel"}
                      </Badge>
                    </Td>
                    <Td>
                      {booking.type === "flight" ? (
                        <>
                          <p className="font-medium text-ink">
                            {booking.airlineName} {booking.flightNumber}
                          </p>
                          <p className="text-xs text-slate-500">
                            {booking.origin} → {booking.destination}
                          </p>
                          <p className="text-xs text-slate-500">
                            Departs {formatDeparture(booking)}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-medium text-ink">{booking.hotelName}</p>
                          <p className="text-xs text-slate-500">
                            {booking.checkIn} → {booking.checkOut}
                          </p>
                        </>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {formatCurrency(booking.totalPrice)}
                    </Td>
                    <Td>
                      <Badge variant={status?.variant ?? "neutral"}>
                        {status?.label ?? booking.status}
                      </Badge>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {formatDateTime(booking.createdAt)}
                    </Td>
                    <Td className="text-xs" title={booking.userId}>
                      {booking.userName || booking.userEmail ? (
                        <>
                          <div className="font-medium text-ink">
                            {booking.userName ?? "—"}
                          </div>
                          <div className="text-slate-500">
                            {booking.userEmail ?? ""}
                          </div>
                        </>
                      ) : (
                        <span className="whitespace-nowrap text-slate-500">
                          {booking.userId.slice(0, 8)}…
                        </span>
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        )}

        {data && pages > 1 && (
          <div className="border-t border-line px-5 py-4">
            <Pagination
              page={data.page}
              totalPages={pages}
              onPageChange={setPage}
              disabled={loading}
            />
          </div>
        )}
      </div>
    </div>
  );
}