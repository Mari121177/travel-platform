"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Plane, Plus } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { Textarea } from "@/components/ui/Textarea";
import { getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { cancelFlight, FLIGHT_STATUSES, listFlights, type Airline, type FlightStatus, type ManagedFlight } from "../_lib/api";
import { availableSeats, formatLocal, routeLabel, STATUS_VARIANT, totalSeats } from "../_lib/format";
import { useAsync } from "../_lib/useAsync";
import { WithAirline } from "./WithAirline";

export function FlightsListClient() {
  return (
    <WithAirline>
      {({ airline, airlineId }) => <FlightsList airline={airline} airlineId={airlineId} />}
    </WithAirline>
  );
}

function FlightsList({ airline, airlineId }: { airline: Airline; airlineId: string }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<FlightStatus | "">("");
  const [target, setTarget] = useState<ManagedFlight | null>(null);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; lines: string[] } | null>(null);

  const flights = useAsync(
    () => listFlights(airlineId, { page, status }),
    [airlineId, page, status],
  );
  const data = flights.data;
  const counts = data?.counts;
  const allCount = counts ? counts.Scheduled + counts.Departed + counts.Cancelled : 0;

  // After cancelling the last flight of a page, go back one page
  useEffect(() => {
    if (data && data.items.length === 0 && page > 1) setPage(page - 1);
  }, [data, page]);

  function pickStatus(next: FlightStatus | "") {
    setStatus(next);
    setPage(1);
  }

  async function confirmCancel() {
    if (!target) return;
    setCancelling(true);
    try {
      const result = await cancelFlight(target._id, reason);
      const cancelled = result.bookings?.cancelled ?? 0;
      const expired = result.bookings?.expired ?? 0;
      setNotice({
        variant: "success",
        lines: [
          `Flight ${target.flightNumber} was cancelled. ${cancelled} confirmed booking(s) were cancelled with a full refund and ${expired} pending hold(s) were released.`,
        ],
      });
      flights.reload();
    } catch (error) {
      setNotice({ variant: "error", lines: getErrorMessages(error) });
    } finally {
      setCancelling(false);
      setTarget(null);
      setReason("");
    }
  }

  const pills: { value: FlightStatus | ""; label: string; count: number }[] = [
    { value: "", label: "All", count: allCount },
    ...FLIGHT_STATUSES.map((value) => ({ value, label: value, count: counts?.[value] ?? 0 })),
  ];

  return (
    <div className="space-y-5">
      {notice && (
        <Alert variant={notice.variant} onDismiss={() => setNotice(null)}>
          {notice.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Alert>
      )}
      {!airline.isActive && (
        <Alert variant="warning" title="Your airline is deactivated">
          You cannot create new flights until an administrator reactivates it.
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter flights by status">
          {pills.map((pill) => (
            <button
              key={pill.label}
              type="button"
              aria-pressed={status === pill.value}
              onClick={() => pickStatus(pill.value)}
              className={buttonClasses(status === pill.value ? "primary" : "outline", "sm")}
            >
              {pill.label} ({pill.count})
            </button>
          ))}
        </div>
        {airline.isActive && (
          <Link href="/moderator/airline/flights/new" className={buttonClasses("primary", "md")}>
            <Plus className="h-4 w-4" />
            Create flight
          </Link>
        )}
      </div>

      <Card>
        {flights.loading && !data ? (
          <div className="space-y-3 p-6" aria-busy="true">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        ) : !data ? (
          <div className="p-6">
            <ErrorState
              title="We could not load your flights"
              messages={getErrorMessages(flights.error)}
              onRetry={flights.reload}
            />
          </div>
        ) : data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Plane className="h-6 w-6" />}
              title={status ? `No ${status.toLowerCase()} flights` : "You have no flights yet"}
              description={
                status
                  ? "Try another status filter."
                  : "Create your first flight and add its cabins so passengers can book it."
              }
              action={
                !status && airline.isActive ? (
                  <Link href="/moderator/airline/flights/new" className={buttonClasses("primary", "md")}>
                    Create flight
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className={flights.loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <Table>
              <THead>
                <Tr>
                  <Th>Flight</Th>
                  <Th>Route</Th>
                  <Th>Departure (local)</Th>
                  <Th>Arrival (local)</Th>
                  <Th>Status</Th>
                  <Th>Seats left</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </Tr>
              </THead>
              <TBody>
                {data.items.map((flight) => (
                  <Tr key={flight._id}>
                    <Td className="font-semibold text-slate-900">{flight.flightNumber}</Td>
                    <Td>{routeLabel(flight)}</Td>
                    <Td>{formatLocal(flight.departureLocal)}</Td>
                    <Td>{formatLocal(flight.arrivalLocal)}</Td>
                    <Td>
                      <Badge variant={STATUS_VARIANT[flight.status]}>{flight.status}</Badge>
                    </Td>
                    <Td>
                      {flight.cabins.length === 0 ? (
                        <span className="text-slate-400">No cabins</span>
                      ) : (
                        `${availableSeats(flight)} / ${totalSeats(flight)}`
                      )}
                    </Td>
                    <Td>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Link href={`/moderator/airline/flights/${flight._id}`} className={buttonClasses("outline", "sm")}>
                          View
                        </Link>
                        <Link href={`/moderator/airline/flights/${flight._id}/bookings`} className={buttonClasses("ghost", "sm")}>
                          Bookings
                        </Link>
                        {flight.status === "Scheduled" && (
                          <>
                            <Link href={`/moderator/airline/flights/${flight._id}/edit`} className={buttonClasses("ghost", "sm")}>
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => setTarget(flight)}
                              className={buttonClasses("danger", "sm")}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
            <div className="border-t border-slate-100 p-4">
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                onPageChange={setPage}
                disabled={flights.loading}
              />
            </div>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={target !== null}
        onClose={() => {
          setTarget(null);
          setReason("");
        }}
        onConfirm={() => void confirmCancel()}
        loading={cancelling}
        title={`Cancel flight ${target?.flightNumber ?? ""}?`}
        description="All confirmed bookings on this flight will be cancelled with a full refund, pending seat holds will be released and passengers will be notified. This cannot be undone."
        confirmLabel="Cancel flight"
      >
        <Textarea
          id="cancel-reason"
          label="Reason (optional)"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          rows={3}
        />
      </ConfirmDialog>
    </div>
  );
}
