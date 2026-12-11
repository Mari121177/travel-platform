"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Plane } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { getFlight, updateFlight, type FlightUpdateInput, type ManagedFlight } from "../_lib/api";
import { LOCAL_DATETIME_REGEX } from "../_lib/format";
import { useAirports } from "../_lib/useAirports";
import { useAsync } from "../_lib/useAsync";
import { AirportInput } from "./AirportInput";
import { WithAirline } from "./WithAirline";

export function EditFlightClient({ flightId }: { flightId: string }) {
  return (
    <WithAirline>
      {({ airlineId }) => <EditFlightLoader airlineId={airlineId} flightId={flightId} />}
    </WithAirline>
  );
}

function EditFlightLoader({ airlineId, flightId }: { airlineId: string; flightId: string }) {
  const query = useAsync(() => getFlight(airlineId, flightId), [airlineId, flightId]);

  if (query.loading && !query.data) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (!query.data) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <EmptyState
          icon={<Plane className="h-6 w-6" />}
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
    return (
      <ErrorState
        title="We could not load this flight"
        messages={getErrorMessages(query.error)}
        onRetry={query.reload}
      />
    );
  }
  if (query.data.status !== "Scheduled") {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Alert variant="info" title={`This flight is ${query.data.status.toLowerCase()}`}>
          Only scheduled flights can be edited.
        </Alert>
        <Link href={`/moderator/airline/flights/${flightId}`} className={buttonClasses("outline", "md")}>
          Back to the flight
        </Link>
      </div>
    );
  }
  return <EditFlightForm flight={query.data} />;
}

function EditFlightForm({ flight }: { flight: ManagedFlight }) {
  const router = useRouter();
  const airports = useAirports();
  const locked = flight.seatsTaken > 0;
  const initialDeparture = flight.departureLocal.slice(0, 16);
  const initialArrival = flight.arrivalLocal.slice(0, 16);

  const [departureAirport, setDepartureAirport] = useState(flight.departureAirport);
  const [arrivalAirport, setArrivalAirport] = useState(flight.arrivalAirport);
  const [departureTime, setDepartureTime] = useState(initialDeparture);
  const [arrivalTime, setArrivalTime] = useState(initialArrival);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const zoneOf = (code: string) => airports.find((airport) => airport.iataCode === code)?.timeZone;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessages([]);
    const found: Record<string, string> = {};
    if (!/^[A-Z]{3}$/.test(departureAirport)) found.departureAirport = "Enter a 3-letter IATA code";
    if (!/^[A-Z]{3}$/.test(arrivalAirport)) found.arrivalAirport = "Enter a 3-letter IATA code";
    if (!found.departureAirport && departureAirport === arrivalAirport) {
      found.arrivalAirport = "Departure and arrival airports must differ";
    }
    if (!LOCAL_DATETIME_REGEX.test(departureTime)) found.departureTime = "Pick the departure date and time";
    if (!LOCAL_DATETIME_REGEX.test(arrivalTime)) found.arrivalTime = "Pick the arrival date and time";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const airportsChanged =
      departureAirport !== flight.departureAirport || arrivalAirport !== flight.arrivalAirport;
    const timesChanged = departureTime !== initialDeparture || arrivalTime !== initialArrival;
    if (!airportsChanged && !timesChanged) {
      setMessages(["You have not changed anything."]);
      return;
    }

    // Both times are sent together so the new schedule is checked as a whole
    const body: FlightUpdateInput = { departureTime, arrivalTime };
    if (departureAirport !== flight.departureAirport) body.departureAirport = departureAirport;
    if (arrivalAirport !== flight.arrivalAirport) body.arrivalAirport = arrivalAirport;

    setSaving(true);
    try {
      await updateFlight(flight._id, body);
      router.push(`/moderator/airline/flights/${flight._id}`);
    } catch (error) {
      setMessages(getErrorMessages(error));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto max-w-3xl space-y-6">
      {messages.length > 0 && (
        <Alert variant="error" title="The flight could not be updated">
          <ul className="list-disc pl-4">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}
      {locked && (
        <Alert variant="info" title="This flight has bookings">
          Passengers with confirmed bookings are notified when the times change. The
          airports can no longer be changed.
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Edit schedule for {flight.flightNumber}</CardTitle>
          <CardDescription>
            Times are local to each airport. Prices and seats are edited on the flight page.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <AirportInput
            id="edit-departure-airport"
            label="From (IATA code)"
            value={departureAirport}
            onChange={setDepartureAirport}
            options={airports}
            error={errors.departureAirport}
            disabled={locked}
            hint={flight.departureTimeZone}
          />
          <AirportInput
            id="edit-arrival-airport"
            label="To (IATA code)"
            value={arrivalAirport}
            onChange={setArrivalAirport}
            options={airports}
            error={errors.arrivalAirport}
            disabled={locked}
            hint={flight.arrivalTimeZone}
          />
          <Input
            id="edit-departure-time"
            label="Departure (local)"
            type="datetime-local"
            value={departureTime}
            onChange={(event) => setDepartureTime(event.target.value)}
            hint={zoneOf(departureAirport) ? `Time zone: ${zoneOf(departureAirport)}` : undefined}
            error={errors.departureTime}
          />
          <Input
            id="edit-arrival-time"
            label="Arrival (local)"
            type="datetime-local"
            value={arrivalTime}
            onChange={(event) => setArrivalTime(event.target.value)}
            hint={zoneOf(arrivalAirport) ? `Time zone: ${zoneOf(arrivalAirport)}` : undefined}
            error={errors.arrivalTime}
          />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Link href={`/moderator/airline/flights/${flight._id}`} className={buttonClasses("outline", "md")}>
          Cancel
        </Link>
        <Button type="submit" loading={saving}>
          Save schedule
        </Button>
      </div>
    </form>
  );
}
