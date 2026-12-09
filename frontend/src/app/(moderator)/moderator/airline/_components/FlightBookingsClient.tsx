"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Download, Users } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { exportPassengersCsv, getFlight, getFlightBookings } from "../_lib/api";
import { bookingStatusVariant, formatLocal, routeLabel } from "../_lib/format";
import { useAsync } from "../_lib/useAsync";
import { WithAirline } from "./WithAirline";

export function FlightBookingsClient({ flightId }: { flightId: string }) {
  return (
    <WithAirline>
      {({ airlineId }) => <FlightBookings airlineId={airlineId} flightId={flightId} />}
    </WithAirline>
  );
}

function FlightBookings({ airlineId, flightId }: { airlineId: string; flightId: string }) {
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string[]>([]);
  const flight = useAsync(() => getFlight(airlineId, flightId), [airlineId, flightId]);
  const bookings = useAsync(() => getFlightBookings(flightId, page), [flightId, page]);

  async function onExport() {
    if (!flight.data) return;
    setExporting(true);
    setExportError([]);
    try {
      const csv = await exportPassengersCsv(flightId);
      const text = typeof csv === "string" ? csv : "";
      const blob = new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `passengers-${flight.data.flightNumber}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(getErrorMessages(error));
    } finally {
      setExporting(false);
    }
  }

  if (flight.error instanceof ApiError && flight.error.status === 404) {
    return (
      <EmptyState
        title="Flight not found"
        description="This flight does not exist or belongs to another airline."
        action={
          <Link href="/moderator/airline/flights" className={buttonClasses("primary", "md")}>
            Back to flights
          </Link>
        }
      />
    );
  }

  const data = bookings.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {flight.data ? (
            <>
              <p className="text-lg font-semibold text-slate-900">
                {flight.data.flightNumber} · {routeLabel(flight.data)}
              </p>
              <p className="text-sm text-slate-500">
                Departure {formatLocal(flight.data.departureLocal)} (local)
              </p>
            </>
          ) : (
            <Skeleton className="h-10 w-64" />
          )}
        </div>
        <div className="flex gap-2">
          <Link href={`/moderator/airline/flights/${flightId}`} className={buttonClasses("outline", "md")}>
            Back to flight
          </Link>
          <Button onClick={() => void onExport()} loading={exporting} disabled={!flight.data}>
            <Download className="h-4 w-4" />
            Export passengers (CSV)
          </Button>
        </div>
      </div>

      {exportError.length > 0 && (
        <Alert variant="error" title="The export failed" onDismiss={() => setExportError([])}>
          {exportError.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Seats remaining</CardTitle>
          <CardDescription>Per cabin, counting booked and held seats.</CardDescription>
        </CardHeader>
        <CardContent>
          {bookings.loading && !data ? (
            <Skeleton className="h-16 w-full" />
          ) : data && data.seatsRemaining.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.seatsRemaining.map((cabin) => {
                const used = cabin.totalSeats - cabin.remaining;
                const percent = cabin.totalSeats > 0 ? Math.round((used / cabin.totalSeats) * 100) : 0;
                return (
                  <div key={cabin.cabinClass} className="rounded-xl border border-slate-200 p-4">
                    <p className="text-sm font-semibold text-slate-900">{cabin.cabinClass}</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {cabin.remaining}
                      <span className="text-sm font-medium text-slate-500"> / {cabin.totalSeats} left</span>
                    </p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">This flight has no cabins yet.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        {bookings.loading && !data ? (
          <div className="space-y-3 p-6" aria-busy="true">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        ) : !data ? (
          <div className="p-6">
            <ErrorState
              title="We could not load the bookings"
              messages={getErrorMessages(bookings.error)}
              onRetry={bookings.reload}
            />
          </div>
        ) : data.data.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No bookings yet"
              description="Bookings and their passengers appear here once passengers book this flight."
            />
          </div>
        ) : (
          <div className={bookings.loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <Table>
              <THead>
                <Tr>
                  <Th>Reference</Th>
                  <Th>Passengers</Th>
                  <Th>Cabin</Th>
                  <Th>Seats</Th>
                  <Th>Status</Th>
                </Tr>
              </THead>
              <TBody>
                {data.data.map((booking) => (
                  <Tr key={booking.bookingId}>
                    <Td className="font-semibold text-slate-900">{booking.reference ?? "Pending"}</Td>
                    <Td>
                      {booking.passengers.length > 0 ? booking.passengers.join(", ") : "—"}
                    </Td>
                    <Td>{booking.cabinClass}</Td>
                    <Td>{booking.seats}</Td>
                    <Td>
                      <Badge variant={bookingStatusVariant(booking.status)}>{booking.status}</Badge>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
            <div className="border-t border-slate-100 p-4">
              <Pagination page={data.page} totalPages={totalPages} onPageChange={setPage} disabled={bookings.loading} />
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
