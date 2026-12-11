"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Plus, Trash } from "@/components/ui/icons";
import { getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { createCabin, createFlight, type CabinClass } from "../_lib/api";
import {
  emptyCabin,
  toCabinInput,
  unusedClasses,
  validateCabin,
  type CabinDraft,
  type CabinErrors,
} from "../_lib/cabins";
import { LOCAL_DATETIME_REGEX } from "../_lib/format";
import { useAirports } from "../_lib/useAirports";
import { AirportInput } from "./AirportInput";
import { CabinFields } from "./CabinFields";
import { WithAirline } from "./WithAirline";

export function NewFlightClient() {
  return (
    <WithAirline>
      {({ airline }) =>
        airline.isActive ? (
          <NewFlightForm />
        ) : (
          <Alert variant="warning" title="Your airline is deactivated">
            You cannot create new flights until an administrator reactivates it.
          </Alert>
        )
      }
    </WithAirline>
  );
}

interface CabinRow {
  key: number;
  draft: CabinDraft;
}

let cabinKey = 1;

function NewFlightForm() {
  const router = useRouter();
  const airports = useAirports();
  const [flightNumber, setFlightNumber] = useState("");
  const [departureAirport, setDepartureAirport] = useState("");
  const [arrivalAirport, setArrivalAirport] = useState("");
  const [departureTime, setDepartureTime] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [cabins, setCabins] = useState<CabinRow[]>([{ key: 0, draft: emptyCabin("Economy") }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cabinErrors, setCabinErrors] = useState<Record<number, CabinErrors>>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ flightId: string; failures: string[] } | null>(null);

  const usedClasses = cabins.map((row) => row.draft.cabinClass);
  const freeClasses = unusedClasses(usedClasses);
  const zoneOf = (code: string) => airports.find((airport) => airport.iataCode === code)?.timeZone;

  function addCabinRow() {
    const next = freeClasses[0];
    if (!next) return;
    setCabins((current) => [...current, { key: cabinKey++, draft: emptyCabin(next) }]);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessages([]);

    const nextErrors: Record<string, string> = {};
    const number = flightNumber.trim().toUpperCase();
    if (!/^[A-Z0-9]{2}\d{1,4}$/.test(number)) {
      nextErrors.flightNumber = "Use the airline code and digits, for example MS777";
    }
    if (!/^[A-Z]{3}$/.test(departureAirport)) nextErrors.departureAirport = "Enter a 3-letter IATA code";
    if (!/^[A-Z]{3}$/.test(arrivalAirport)) nextErrors.arrivalAirport = "Enter a 3-letter IATA code";
    if (!nextErrors.departureAirport && departureAirport === arrivalAirport) {
      nextErrors.arrivalAirport = "Departure and arrival airports must differ";
    }
    if (!LOCAL_DATETIME_REGEX.test(departureTime)) nextErrors.departureTime = "Pick the departure date and time";
    if (!LOCAL_DATETIME_REGEX.test(arrivalTime)) nextErrors.arrivalTime = "Pick the arrival date and time";
    setErrors(nextErrors);

    const nextCabinErrors: Record<number, CabinErrors> = {};
    for (const row of cabins) {
      const rowErrors = validateCabin(row.draft);
      if (Object.keys(rowErrors).length > 0) nextCabinErrors[row.key] = rowErrors;
    }
    setCabinErrors(nextCabinErrors);
    if (Object.keys(nextErrors).length > 0 || Object.keys(nextCabinErrors).length > 0) return;

    setSaving(true);
    try {
      const flight = await createFlight({
        flightNumber: number,
        departureAirport,
        arrivalAirport,
        departureTime,
        arrivalTime,
      });

      const failures: string[] = [];
      for (const row of cabins) {
        try {
          await createCabin(flight._id, toCabinInput(row.draft));
        } catch (error) {
          failures.push(`${row.draft.cabinClass}: ${getErrorMessages(error).join(" ")}`);
        }
      }

      if (failures.length === 0) {
        router.push(`/moderator/airline/flights/${flight._id}`);
        return;
      }
      setCreated({ flightId: flight._id, failures });
    } catch (error) {
      setMessages(getErrorMessages(error));
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Alert variant="warning" title="The flight was created, but some cabins could not be added">
          <ul className="list-disc pl-4">
            {created.failures.map((failure) => (
              <li key={failure}>{failure}</li>
            ))}
          </ul>
          <p className="mt-2">Open the flight to add the missing cabins.</p>
        </Alert>
        <Link
          href={`/moderator/airline/flights/${created.flightId}`}
          className={buttonClasses("primary", "md")}
        >
          Open the flight
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto max-w-4xl space-y-6">
      {messages.length > 0 && (
        <Alert variant="error" title="The flight could not be created">
          <ul className="list-disc pl-4">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Flight details</CardTitle>
          <CardDescription>
            Enter local times. The departure time is in the departure airport&apos;s
            time zone and the arrival time is in the arrival airport&apos;s time zone.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="max-w-xs">
            <Input
              id="flight-number"
              label="Flight number"
              value={flightNumber}
              onChange={(event) => setFlightNumber(event.target.value.toUpperCase())}
              maxLength={6}
              placeholder="MS777"
              error={errors.flightNumber}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <AirportInput
              id="departure-airport"
              label="From (IATA code)"
              value={departureAirport}
              onChange={setDepartureAirport}
              options={airports}
              error={errors.departureAirport}
            />
            <AirportInput
              id="arrival-airport"
              label="To (IATA code)"
              value={arrivalAirport}
              onChange={setArrivalAirport}
              options={airports}
              error={errors.arrivalAirport}
            />
            <Input
              id="departure-time"
              label="Departure (local)"
              type="datetime-local"
              value={departureTime}
              onChange={(event) => setDepartureTime(event.target.value)}
              hint={zoneOf(departureAirport) ? `Time zone: ${zoneOf(departureAirport)}` : undefined}
              error={errors.departureTime}
            />
            <Input
              id="arrival-time"
              label="Arrival (local)"
              type="datetime-local"
              value={arrivalTime}
              onChange={(event) => setArrivalTime(event.target.value)}
              hint={zoneOf(arrivalAirport) ? `Time zone: ${zoneOf(arrivalAirport)}` : undefined}
              error={errors.arrivalTime}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cabins</CardTitle>
          <CardDescription>
            Each cabin class can be used once per flight. You can add more cabins later.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {cabins.length === 0 && (
            <Alert variant="info">This flight cannot be booked until it has at least one cabin.</Alert>
          )}
          {cabins.map((row, index) => (
            <div key={row.key} className="rounded-xl border border-slate-200 p-4">
              <CabinFields
                idPrefix={`cabin-${row.key}`}
                value={row.draft}
                onChange={(draft) =>
                  setCabins((current) => current.map((item) => (item.key === row.key ? { ...item, draft } : item)))
                }
                errors={cabinErrors[row.key]}
                classOptions={[row.draft.cabinClass, ...freeClasses] as CabinClass[]}
              />
              <div className="mt-3 flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove cabin ${index + 1}`}
                  onClick={() => setCabins((current) => current.filter((item) => item.key !== row.key))}
                >
                  <Trash className="h-4 w-4" />
                  Remove cabin
                </Button>
              </div>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={addCabinRow} disabled={freeClasses.length === 0}>
            <Plus className="h-4 w-4" />
            Add cabin
          </Button>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Link href="/moderator/airline/flights" className={buttonClasses("outline", "md")}>
          Cancel
        </Link>
        <Button type="submit" loading={saving}>
          Create flight
        </Button>
      </div>
    </form>
  );
}
