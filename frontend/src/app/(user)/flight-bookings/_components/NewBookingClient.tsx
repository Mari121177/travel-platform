"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { getErrorMessages } from "@/lib/api/errors";
import { formatCurrency } from "@/lib/utils";
import { getFlightSummary, getFlightTimes, holdFlightSeats } from "../_lib/api";
import type { FlightTimes } from "../_lib/flightTimes";
import type {
  FlightBookingSummary,
  PassengerInput,
  PassengerType,
} from "../_lib/types";

interface PassengerForm {
  fullName: string;
  dateOfBirth: string;
  passportNumber: string;
  type: PassengerType;
  bags: string[]; // weight in kg for each extra bag
}

// GEN-06: local times arrive as "YYYY-MM-DDTHH:mm"; slice instead of new Date()
// so the browser's own time zone cannot shift them.
function localDateTime(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

const zoneLabel = (zone?: string | null) => (zone ? ` (${zone})` : "");

/** Outbound arrival. For round trips the summary's arrivalLocal is the RETURN
 *  arrival, so the outbound flight's own time is used (hidden until loaded). */
function outboundArrival(
  summary: FlightBookingSummary,
  outFlight: FlightTimes | null,
): string | null {
  if (outFlight) return outFlight.arrivalLocal;
  if (summary.roundTrip) return null;
  return summary.arrivalLocal ?? summary.arrivalTime;
}

const MAX_PASSENGERS = 9;

const emptyPassenger = (): PassengerForm => ({
  fullName: "",
  dateOfBirth: "",
  passportNumber: "",
  type: "adult",
  bags: [],
});

function parseDate(s: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  // 2026-02-31 rolls over to March, so it does not round-trip and is rejected.
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

function ageOn(dob: string, on: string): number {
  const a = parseDate(dob)!;
  const b = parseDate(on)!;
  let age = b.y - a.y;
  if (b.m < a.m || (b.m === a.m && b.d < a.d)) age -= 1;
  return age;
}

function validate(p: PassengerForm, travelDates: string[]): string | null {
  if (!p.fullName.trim()) return "Full name is required.";
  if (!p.dateOfBirth) return "Date of birth is required.";
  if (!parseDate(p.dateOfBirth)) return "Enter a real date of birth.";
  if (p.dateOfBirth > new Date().toISOString().slice(0, 10))
    return "Date of birth cannot be in the future.";
  for (const date of travelDates) {
    const age = ageOn(p.dateOfBirth, date);
    if (age < 0) return "Date of birth must be before the travel date.";
    if (p.type === "infant" && age >= 2)
      return "Infants must be under 2 on the travel date.";
    if (p.type === "child" && (age < 2 || age >= 12))
      return "Children must be 2-11 on the travel date.";
    if (p.type === "adult" && age < 12)
      return "Adults must be 12 or older on the travel date.";
  }
  if (!/^[A-Za-z0-9]{5,20}$/.test(p.passportNumber))
    return "Passport/ID must be 5-20 letters or digits.";
  for (const w of p.bags) {
    if (!(Number(w) > 0)) return "Each extra bag needs a weight above 0 kg.";
  }
  return null;
}

function toPayload(p: PassengerForm): PassengerInput {
  return {
    fullName: p.fullName.trim(),
    dateOfBirth: p.dateOfBirth,
    passportNumber: p.passportNumber,
    type: p.type,
    extraBags: p.bags.map((w) => ({ weightKg: Number(w) })),
  };
}

export function NewBookingClient({
  flightId,
  returnFlightId,
  cabinClass,
}: {
  flightId: string;
  returnFlightId?: string;
  cabinClass: string;
}) {
  const router = useRouter();
  const [passengers, setPassengers] = useState<PassengerForm[]>([
    emptyPassenger(),
  ]);
  const [fieldErrors, setFieldErrors] = useState<(string | null)[]>([]);
  const [summary, setSummary] = useState<FlightBookingSummary | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  // Flight info: the extra-bag limit (FLT-08) and each leg's time zone (GEN-06)
  const [outFlight, setOutFlight] = useState<FlightTimes | null>(null);
  const [retFlight, setRetFlight] = useState<FlightTimes | null>(null);

  useEffect(() => {
    let stale = false;
    if (flightId) {
      getFlightTimes(flightId)
        .then((f) => !stale && setOutFlight(f))
        .catch(() => undefined);
    }
    if (returnFlightId) {
      getFlightTimes(returnFlightId)
        .then((f) => !stale && setRetFlight(f))
        .catch(() => undefined);
    }
    return () => {
      stale = true;
    };
  }, [flightId, returnFlightId]);

  // Same rule as the backend: no extra bags without a price. null = still loading.
  const bagRules = outFlight?.extraBaggage;
  const maxBags = bagRules
    ? bagRules.pricePerBag != null
      ? bagRules.maxExtraBags
      : 0
    : null;

  if (!flightId || !cabinClass) {
    return (
      <Alert variant="warning" title="No flight selected">
        Open this page from a flight&apos;s details page so the flight and
        cabin are known.
      </Alert>
    );
  }

  function update(i: number, patch: Partial<PassengerForm>) {
    setSummary(null); // any change invalidates the previous summary
    setPassengers((list) =>
      list.map((p, idx) => (idx === i ? { ...p, ...patch } : p)),
    );
  }

  // Airport-local departure dates (GEN-06): outbound, plus return for round trips.
  async function travelDates(): Promise<string[]> {
    const ids = [flightId, returnFlightId].filter((x): x is string => !!x);
    try {
      const flights = await Promise.all(ids.map((id) => getFlightTimes(id)));
      return flights.map((f) => f.departureLocal.slice(0, 10));
    } catch {
      // If the flight cannot be loaded, fall back to today. The backend still validates.
      return [new Date().toISOString().slice(0, 10)];
    }
  }

  async function buildPayload() {
    const dates = await travelDates();
    const errs = passengers.map((p) => validate(p, dates));
    setFieldErrors(errs);
    if (errs.some(Boolean)) return null;
    return {
      flightId,
      returnFlightId: returnFlightId || undefined,
      cabinClass,
      passengers: passengers.map(toPayload),
    };
  }

  async function onSummary() {
    setBusy(true);
    setErrors(null);
    try {
      const payload = await buildPayload();
      if (!payload) return;
      setSummary(await getFlightSummary(payload));
    } catch (e) {
      setErrors(getErrorMessages(e));
    } finally {
      setBusy(false);
    }
  }

  async function onReserve() {
    setBusy(true);
    setErrors(null);
    try {
      const payload = await buildPayload();
      if (!payload) {
        setBusy(false);
        return;
      }
      const booking = await holdFlightSeats(payload);
      router.push(`/checkout/flight/${booking.bookingId}`);
    } catch (e) {
      setErrors(getErrorMessages(e));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {passengers.map((p, i) => (
        <Card key={i}>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Passenger {i + 1}</CardTitle>
            {passengers.length > 1 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSummary(null);
                  setPassengers((l) => l.filter((_, idx) => idx !== i));
                }}
              >
                Remove
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {fieldErrors[i] && <Alert variant="error">{fieldErrors[i]}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                value={p.fullName}
                onChange={(e) => update(i, { fullName: e.target.value })}
              />
              <Input
                label="Date of birth"
                type="date"
                value={p.dateOfBirth}
                onChange={(e) => update(i, { dateOfBirth: e.target.value })}
              />
              <Input
                label="Passport / ID number"
                value={p.passportNumber}
                onChange={(e) =>
                  update(i, { passportNumber: e.target.value.trim() })
                }
              />
              <Select
                label="Passenger type"
                value={p.type}
                onChange={(e) =>
                  update(i, { type: e.target.value as PassengerType })
                }
              >
                <option value="adult">Adult</option>
                <option value="child">Child</option>
                <option value="infant">Infant</option>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="field-label">Extra baggage (optional)</p>
              {p.bags.map((w, b) => (
                <div key={b} className="flex items-end gap-2">
                  <Input
                    label={`Bag ${b + 1} weight (kg)`}
                    type="number"
                    min={1}
                    value={w}
                    onChange={(e) =>
                      update(i, {
                        bags: p.bags.map((x, k) =>
                          k === b ? e.target.value : x,
                        ),
                      })
                    }
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      update(i, { bags: p.bags.filter((_, k) => k !== b) })
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
              {maxBags === 0 ? (
                <p className="helper-text">
                  This airline does not offer extra baggage on this flight.
                </p>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={maxBags !== null && p.bags.length >= maxBags}
                    onClick={() => update(i, { bags: [...p.bags, ""] })}
                  >
                    Add extra bag
                  </Button>
                  {maxBags !== null && (
                    <p className="helper-text">
                      Up to {maxBags} extra {maxBags === 1 ? "bag" : "bags"} per
                      passenger
                      {bagRules?.pricePerBag != null
                        ? `, ${formatCurrency(bagRules.pricePerBag)} each`
                        : ""}
                      .
                    </p>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>
      ))}

      {passengers.length < MAX_PASSENGERS && (
        <Button
          variant="outline"
          onClick={() => {
            setSummary(null);
            setPassengers((l) => [...l, emptyPassenger()]);
          }}
        >
          Add passenger
        </Button>
      )}

      {errors && (
        <Alert variant="error" title="Could not complete the request">
          {errors.map((m, i) => (
            <p key={i}>{m}</p>
          ))}
        </Alert>
      )}

      {summary && (
        <Card>
          <CardHeader>
            <CardTitle>Booking summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-semibold text-ink">
              {summary.origin} → {summary.destination} · {summary.airlineName}{" "}
              {summary.flightNumber}
            </p>
            {/* GEN-06: each time is shown in its own airport's local time zone. */}
            <p>
              Departs {localDateTime(summary.departureLocal ?? summary.departureTime)}
              {zoneLabel(summary.departureTimeZone ?? outFlight?.origin.timeZone)}
              {outboundArrival(summary, outFlight) && (
                <>
                  {" "}· Arrives {localDateTime(outboundArrival(summary, outFlight) as string)}
                  {zoneLabel(
                    outFlight?.destination.timeZone ??
                      (summary.roundTrip ? null : summary.arrivalTimeZone),
                  )}
                </>
              )}
            </p>
            {summary.roundTrip && (
              <p>
                Return flight: {summary.returnFlightNumber} · Departs{" "}
                {localDateTime(
                  retFlight?.departureLocal ??
                    summary.returnDepartureLocal ??
                    summary.departureTime,
                )}
                {zoneLabel(retFlight?.origin.timeZone)} · Arrives{" "}
                {localDateTime(summary.returnArrivalLocal ?? summary.arrivalTime)}
                {zoneLabel(retFlight?.destination.timeZone ?? summary.arrivalTimeZone)}
              </p>
            )}
            <p>
              Cabin: {summary.cabinClass} · {summary.passengers.length}{" "}
              passenger{summary.passengers.length === 1 ? "" : "s"}
            </p>
            <ul className="list-disc pl-5 text-slate-600">
              {summary.passengers.map((p, i) => (
                <li key={i}>
                  {p.fullName} ({p.type}) · extra bags: {p.extraBags}
                </li>
              ))}
            </ul>
            <div className="border-t border-line pt-2">
              <p>Fare: {formatCurrency(summary.baseFare)}</p>
              <p>Baggage fee: {formatCurrency(summary.baggageFee)}</p>
              <p className="text-lg font-bold text-ink">
                Total: {formatCurrency(summary.totalPrice)}
              </p>
            </div>
            <Alert variant="info">
              Reserving holds your seats for {summary.holdMinutesOnPayment}{" "}
              minutes. You pay on the next page.
            </Alert>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onSummary} loading={busy && !summary}>
          Review summary
        </Button>
        <Button onClick={onReserve} disabled={!summary} loading={busy && !!summary}>
          Reserve seats and continue to payment
        </Button>
      </div>
    </div>
  );
}