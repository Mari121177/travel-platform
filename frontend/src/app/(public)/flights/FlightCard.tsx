import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn, formatCurrency } from "@/lib/utils";
import { formatDuration, localDate, localTime } from "./format";
import type { FlightResult } from "./types";

// Round trips only: the traveller picks one outbound and one return flight
export interface FlightSelection {
  selected: boolean;
  disabledReason?: string; // why this flight can't be picked with the other leg
  onSelect: () => void;
}

// Small airliner seen from above, flying right (decorative)
function JetIcon() {
  return (
    <svg viewBox="-40 -40 80 80" aria-hidden="true" className="h-3.5 w-5 fill-brand-600">
      <path d="M32 0 C32 -3 28 -4 24 -4 L-26 -3.5 C-31 -3 -34 -1.2 -35 0 C-34 1.2 -31 3 -26 3.5 L24 4 C28 4 32 3 32 0Z" />
      <polygon points="6,-3 -8,-30 -14,-30 -6,-3" />
      <polygon points="6,3 -8,30 -14,30 -6,3" />
      <polygon points="-22,-2 -29,-12 -33,-12 -29,-2" />
      <polygon points="-22,2 -29,12 -33,12 -29,2" />
    </svg>
  );
}

// "Boarding pass" layout: flight details on the left, a dashed tear line,
// and a stub on the right (below on phones) holding the price and actions
function Ticket({
  flight,
  selected,
  stubActions,
}: {
  flight: FlightResult;
  selected?: boolean;
  stubActions: ReactNode;
}) {
  return (
    <Card
      className={cn(
        "grid overflow-hidden transition duration-200 sm:grid-cols-[minmax(0,1fr)_11rem]",
        selected ? "border-brand-700 ring-1 ring-brand-700" : "hover:-translate-y-0.5 hover:border-brand-300",
      )}
    >
      <div className="min-w-0 p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-sm font-semibold text-ink">
            {flight.airline.name} · {flight.flightNumber}
          </p>
          <p className="shrink-0 text-[10px] font-bold uppercase tracking-[0.14em] text-accent-500">
            Boarding pass
          </p>
        </div>

        <div className="mt-3 flex items-center gap-3 text-ink">
          <div>
            <p className="text-2xl font-black leading-none">{localTime(flight.departureLocal)}</p>
            <p className="mt-1 text-xs font-black tracking-wide text-brand-700">{flight.origin.iataCode}</p>
            <p className="text-xs text-muted">{localDate(flight.departureLocal)}</p>
          </div>

          <div className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1">
            <p className="text-xs text-muted">{formatDuration(flight.durationMinutes)}</p>
            <div className="relative flex w-full items-center justify-center">
              <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t-[1.5px] border-dashed border-brand-300" />
              <span className="relative bg-white px-1">
                <JetIcon />
              </span>
            </div>
          </div>

          <div className="text-right">
            <p className="text-2xl font-black leading-none">{localTime(flight.arrivalLocal)}</p>
            <p className="mt-1 text-xs font-black tracking-wide text-brand-700">{flight.destination.iataCode}</p>
            <p className="text-xs text-muted">{localDate(flight.arrivalLocal)}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {flight.cabins.map((c) => (
            <Badge key={c.cabin} variant="brand">
              {c.cabin} · {c.seatsAvailable} left
            </Badge>
          ))}
        </div>
      </div>

      {/* tear-off stub */}
      <div className="flex flex-col items-center justify-center gap-2 border-t-2 border-dashed border-brand-200 bg-brand-50/60 p-5 text-center sm:border-l-2 sm:border-t-0">
        <div>
          <p className="text-2xl font-black text-ink">{formatCurrency(flight.price)}</p>
          <p className="text-xs text-muted">per traveller</p>
        </div>
        {stubActions}
      </div>
    </Card>
  );
}

export function FlightCard({
  flight,
  selection,
}: {
  flight: FlightResult;
  selection?: FlightSelection;
}) {
  // One-way: the whole card opens the flight details
  if (!selection) {
    return (
      <Link href={`/flights/${flight.id}`} className="block">
        <Ticket
          flight={flight}
          stubActions={
            <span className="text-sm font-semibold text-brand-700">View details →</span>
          }
        />
      </Link>
    );
  }

  // Round trip: pick this flight, or open its details
  return (
    <Ticket
      flight={flight}
      selected={selection.selected}
      stubActions={
        <>
          {selection.disabledReason ? (
            <p className="text-xs text-slate-500">{selection.disabledReason}</p>
          ) : (
            <Button
              size="sm"
              variant={selection.selected ? "primary" : "outline"}
              onClick={selection.onSelect}
            >
              {selection.selected ? "Selected" : "Select"}
            </Button>
          )}
          <Link
            href={`/flights/${flight.id}`}
            className="text-sm font-medium text-brand-700 hover:underline"
          >
            View details
          </Link>
        </>
      }
    />
  );
}