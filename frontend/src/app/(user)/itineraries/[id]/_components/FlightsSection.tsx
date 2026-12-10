"use client";

import { useRef, useState, type FormEvent } from "react";
import { AirportPicker } from "@/app/(public)/flights/AirportPicker";
import { FlightCard } from "@/app/(public)/flights/FlightCard";
import type { CabinClass } from "@/app/(public)/flights/types";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { normalizeFlights, type FlightsResult } from "../../_lib/trip";

const CABINS: CabinClass[] = ["Economy", "Premium Economy", "Business", "First"];

interface Values {
  origin: string;
  destinationAirport: string;
  roundTrip: boolean;
  adults: string;
  children: string;
  infants: string;
  cabin: CabinClass | "";
  sortBy: "price" | "duration" | "departureTime";
}

const DEFAULTS: Values = {
  origin: "",
  destinationAirport: "",
  roundTrip: false,
  adults: "1",
  children: "0",
  infants: "0",
  cabin: "",
  sortBy: "price",
};

export function FlightsSection({ itineraryId }: { itineraryId: string }) {
  const [form, setForm] = useState<Values>(DEFAULTS);
  const [formError, setFormError] = useState<string | null>(null);
  const [applied, setApplied] = useState<Values | null>(null);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<FlightsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[] | null>(null);
  const seq = useRef(0);

  async function search(values: Values, nextPage: number) {
    const current = ++seq.current;
    setLoading(true);
    setErrors(null);
    try {
      const raw = await api.get<unknown>(`/itineraries/${itineraryId}/flights`, {
        query: {
          origin: values.origin,
          destinationAirport: values.destinationAirport || undefined,
          roundTrip: values.roundTrip ? true : undefined,
          adults: Number(values.adults),
          children: Number(values.children),
          infants: Number(values.infants),
          cabin: values.cabin || undefined,
          sortBy: values.sortBy,
          page: nextPage,
        },
      });
      if (current !== seq.current) return; // a newer search superseded this one
      setResult(normalizeFlights(raw));
    } catch (error) {
      if (current !== seq.current) return;
      setResult(null);
      setErrors(getErrorMessages(error));
    } finally {
      if (current === seq.current) setLoading(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const adults = Number(form.adults);
    const children = Number(form.children);
    const infants = Number(form.infants);
    if (!form.origin) {
      setFormError("Choose the airport you are flying from.");
      return;
    }
    if (!Number.isInteger(adults) || adults < 1) {
      setFormError("At least 1 adult is required.");
      return;
    }
    if (!Number.isInteger(children) || children < 0 || !Number.isInteger(infants) || infants < 0) {
      setFormError("Children and infants must be whole numbers, 0 or more.");
      return;
    }
    if (infants > adults) {
      setFormError("Each infant needs an adult, so infants cannot exceed adults.");
      return;
    }
    setFormError(null);
    setApplied(form);
    setPage(1);
    void search(form, 1);
  }

  function changePage(next: number) {
    if (!applied) return;
    setPage(next);
    void search(applied, next);
  }

  // ITN-26: some cities have more than one airport; let the traveller choose.
  function changeDestination(code: string) {
    if (!applied) return;
    const next = { ...applied, destinationAirport: code };
    setApplied(next);
    setPage(1);
    void search(next, 1);
  }

  const totalPages = result
    ? Math.max(result.outbound.totalPages, result.returnLeg?.totalPages ?? 1)
    : 1;
  const nothingFound =
    result &&
    result.outbound.items.length === 0 &&
    (result.returnLeg?.items.length ?? 0) === 0;

  return (
    <section aria-labelledby="flights-heading" className="space-y-4">
      <div>
        <h2 id="flights-heading" className="text-lg font-semibold text-ink">
          Flights to your first city
        </h2>
        <p className="text-sm text-slate-500">
          Search flights from your home airport to the first city of this
          itinerary. Round trips return on the last day.
        </p>
      </div>

      <Card>
        <CardContent>
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <AirportPicker
                label="From"
                value={form.origin}
                onChange={(code) => setForm((f) => ({ ...f, origin: code }))}
              />
              <Select
                label="Cabin"
                optional
                placeholder="Any cabin"
                value={form.cabin}
                onChange={(e) =>
                  setForm((f) => ({ ...f, cabin: e.target.value as CabinClass | "" }))
                }
              >
                {CABINS.map((cabin) => (
                  <option key={cabin} value={cabin}>
                    {cabin}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <Input
                label="Adults"
                type="number"
                min={1}
                value={form.adults}
                onChange={(e) => setForm((f) => ({ ...f, adults: e.target.value }))}
              />
              <Input
                label="Children"
                type="number"
                min={0}
                value={form.children}
                onChange={(e) => setForm((f) => ({ ...f, children: e.target.value }))}
              />
              <Input
                label="Infants"
                type="number"
                min={0}
                value={form.infants}
                onChange={(e) => setForm((f) => ({ ...f, infants: e.target.value }))}
              />
              <Select
                label="Sort by"
                value={form.sortBy}
                onChange={(e) =>
                  setForm((f) => ({ ...f, sortBy: e.target.value as Values["sortBy"] }))
                }
              >
                <option value="price">Lowest price</option>
                <option value="duration">Shortest</option>
                <option value="departureTime">Earliest</option>
              </Select>
            </div>

            {(result?.destinationAirports?.length ?? 0) > 1 && (
              <Select
                label="Arrive at"
                value={
                  applied?.destinationAirport ||
                  result?.destinationAirport ||
                  ""
                }
                onChange={(e) => changeDestination(e.target.value)}
                hint="This city has more than one airport."
              >
                {result?.destinationAirports?.map((airport) => (
                  <option key={airport.iataCode} value={airport.iataCode}>
                    {airport.iataCode}
                    {airport.name ? ` · ${airport.name}` : ""}
                  </option>
                ))}
              </Select>
            )}

            <Checkbox
              label="Round trip (return on the last day)"
              checked={form.roundTrip}
              onChange={(e) => setForm((f) => ({ ...f, roundTrip: e.target.checked }))}
            />

            {formError && (
              <p role="alert" className="text-sm text-red-700">
                {formError}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" loading={loading}>
                Search flights
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}

      {!loading && errors && (
        <ErrorState
          title="Could not search flights"
          messages={errors}
          onRetry={applied ? () => void search(applied, page) : undefined}
        />
      )}

      {!loading && !errors && nothingFound && (
        <EmptyState
          title="No flights found"
          description={result?.message ?? "Try another airport or different options."}
        />
      )}

      {!loading && !errors && result && !nothingFound && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-ink">Outbound</h3>
            {result.outbound.items.length === 0 ? (
              <p className="text-sm text-slate-500">No outbound flights on this page.</p>
            ) : (
              result.outbound.items.map((flight) => (
                <FlightCard key={flight.id} flight={flight} />
              ))
            )}
          </div>

          {result.returnLeg && (
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-ink">Return</h3>
              {result.returnLeg.items.length === 0 ? (
                <p className="text-sm text-slate-500">No return flights on this page.</p>
              ) : (
                result.returnLeg.items.map((flight) => (
                  <FlightCard key={flight.id} flight={flight} />
                ))
              )}
            </div>
          )}

          <Pagination page={page} totalPages={totalPages} onPageChange={changePage} />
        </div>
      )}
    </section>
  );
}
