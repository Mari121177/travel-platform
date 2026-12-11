"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { Spinner } from "@/components/ui/Spinner";
import {
  formatDate,
  idOf,
  normalizeList,
  useCountries,
  type Itinerary,
  type Paged,
} from "./_lib/itinerary";
interface Filters {
  q: string;
  country: string;
  city: string;
  minDays: string;
  maxDays: string;
}
const EMPTY: Filters = { q: "", country: "", city: "", minDays: "", maxDays: "" };
const field =
  "w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500";

export default function PublicItinerariesPage() {
  const [form, setForm] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Itinerary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadSeq = useRef(0);

  const { countries } = useCountries();
  const countryNames = useMemo(
    () => new Map(countries.map((c) => [c.code, c.name])),
    [countries],
  );

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setErrors(null);
    try {
      const raw = await api.get<unknown>("/itineraries/public/search", {
        query: { ...applied, page },
      });
      if (seq !== loadSeq.current) return; // a newer search superseded this one
      setData(normalizeList<Itinerary>(raw, page));
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setErrors(getErrorMessages(e));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    void load();
  }, [load]);

  function set<K extends keyof Filters>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const min = form.minDays === "" ? undefined : Number(form.minDays);
    const max = form.maxDays === "" ? undefined : Number(form.maxDays);
    if (min !== undefined && max !== undefined && min > max) {
      setFormError("Minimum days cannot be greater than maximum days.");
      return;
    }
    setFormError(null);
    setPage(1);
    setApplied(form);
  }
  function reset() {
    setForm(EMPTY);
    setApplied(EMPTY);
    setFormError(null);
    setPage(1);
  }

  return (
    <div className="container-page space-y-6 py-8 sm:py-10">
      <div>
        <h1 className="text-2xl font-bold text-ink">Public itineraries</h1>
        <p className="text-sm text-slate-500">
          Get inspired by trips shared by other travellers.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <input
          className={`${field} lg:col-span-2`}
          placeholder="Keyword (title, country, city)"
          maxLength={100}
          value={form.q}
          onChange={(e) => set("q", e.target.value)}
          aria-label="Keyword"
        />
        <select
          className={field}
          value={form.country}
          onChange={(e) => set("country", e.target.value)}
          aria-label="Country"
        >
          <option value="">Any country</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          className={field}
          placeholder="City (e.g. cairo)"
          maxLength={100}
          value={form.city}
          onChange={(e) => set("city", e.target.value)}
          aria-label="City"
        />
        <input
          className={field}
          type="number"
          min={0}
          max={60}
          placeholder="Min days"
          value={form.minDays}
          onChange={(e) => set("minDays", e.target.value)}
          aria-label="Minimum days"
        />
        <input
          className={field}
          type="number"
          min={0}
          max={60}
          placeholder="Max days"
          value={form.maxDays}
          onChange={(e) => set("maxDays", e.target.value)}
          aria-label="Maximum days"
        />
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-6">
          <Button type="submit">Search</Button>
          <Button type="button" variant="outline" onClick={reset}>
            Reset
          </Button>
          {formError && (
            <p role="alert" className="text-sm text-red-700">
              {formError}
            </p>
          )}
        </div>
      </form>

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      )}

      {!loading && errors && (
        <ErrorState
          title="Could not load public itineraries"
          messages={errors}
          onRetry={() => void load()}
        />
      )}

      {!loading && !errors && data && data.items.length === 0 && (
        <EmptyState
          title="No itineraries found"
          description="Try different keywords or loosen the filters."
        />
      )}

      {!loading && !errors && data && data.items.length > 0 && (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((it) => {
              const id = idOf(it);
              return (
                <li key={id}>
                  <Card className="h-full">
                    <CardContent className="flex h-full flex-col gap-3">
                      <h2 className="break-words text-base font-semibold text-ink">
                        {it.title}
                      </h2>
                      <p className="text-sm text-slate-600">
                        {(it.countries ?? [])
                          .map((c) => countryNames.get(c) ?? c)
                          .join(", ")}
                      </p>
                      <p className="text-sm text-slate-500">
                        {it.dayCount ?? it.days?.length ?? 0}{" "}
                        {(it.dayCount ?? it.days?.length ?? 0) === 1 ? "day" : "days"} · Starts{" "}
                        {formatDate(it.startDate)}
                      </p>
                      <Link
                        href={`/itineraries/public/${id}`}
                        className={`${buttonClasses("primary", "sm")} mt-auto self-start`}
                      >
                        View itinerary
                      </Link>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
          {data.totalPages > 1 && (
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  );
}