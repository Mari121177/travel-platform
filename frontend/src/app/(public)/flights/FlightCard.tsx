import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatCurrency } from "@/lib/utils";
import { formatDuration, localDate, localTime } from "./format";
import type { FlightResult } from "./types";

// Round trips only: the traveller picks one outbound and one return flight
export interface FlightSelection {
  selected: boolean;
  disabledReason?: string; // why this flight can't be picked with the other leg
  onSelect: () => void;
}

export function FlightCard({
  flight,
  selection,
}: {
  flight: FlightResult;
  selection?: FlightSelection;
}) {
  const summary = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-2">
        <p className="text-sm text-slate-500">
          {flight.airline.name} · {flight.flightNumber}
        </p>
        <div className="flex items-center gap-3 text-ink">
          <div>
            <p className="text-xl font-bold">{localTime(flight.departureLocal)}</p>
            <p className="text-xs text-slate-500">
              {flight.origin.iataCode} · {localDate(flight.departureLocal)}
            </p>
          </div>
          <div className="px-2 text-center text-xs text-slate-500">
            <p>{formatDuration(flight.durationMinutes)}</p>
            <p>→</p>
          </div>
          <div>
            <p className="text-xl font-bold">{localTime(flight.arrivalLocal)}</p>
            <p className="text-xs text-slate-500">
              {flight.destination.iataCode} · {localDate(flight.arrivalLocal)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {flight.cabins.map((c) => (
            <Badge key={c.cabin} variant="brand">
              {c.cabin} · {c.seatsAvailable} left
            </Badge>
          ))}
        </div>
      </div>
      <div className="sm:text-right">
        <p className="text-2xl font-bold text-brand-700">
          {formatCurrency(flight.price)}
        </p>
        <p className="text-xs text-slate-500">per traveller</p>
      </div>
    </div>
  );

  // One-way: the whole card opens the flight details
  if (!selection) {
    return (
      <Link href={`/flights/${flight.id}`} className="block">
        <Card className="p-5 transition hover:border-brand-300">{summary}</Card>
      </Link>
    );
  }

  // Round trip: pick this flight, or open its details
  return (
    <Card
      className={`p-5 ${selection.selected ? "border-brand-700 ring-1 ring-brand-700" : ""}`}
    >
      {summary}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <Link
          href={`/flights/${flight.id}`}
          className="text-sm font-medium text-brand-700 hover:underline"
        >
          View details
        </Link>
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
      </div>
    </Card>
  );
}