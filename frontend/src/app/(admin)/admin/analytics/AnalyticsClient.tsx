"use client";

import { useEffect, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { formatCurrency, formatDate } from "@/lib/utils";

interface ProviderAnalytics {
  type: "hotel" | "flight";
  providerId: string;
  providerName: string;
  bookings: number;
  upcomingBookings: number;
  completedBookings: number;
  revenue: number;
}

interface AnalyticsResponse {
  from: string;
  to: string;
  providers: ProviderAnalytics[];
  totals: {
    bookings: number;
    upcomingBookings: number;
    completedBookings: number;
    revenue: number;
  };
}

interface Range {
  from: string; // YYYY-MM-DD, "" = backend default (last 30 days)
  to: string;
}

const PRESETS = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
];

const UTC_DATE: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
};

function dateString(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toLocaleDateString("en-CA"); // YYYY-MM-DD
}

export function AnalyticsClient() {
  const [draft, setDraft] = useState<Range>({ from: "", to: "" });
  const [applied, setApplied] = useState<Range>({ from: "", to: "" });
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setErrors([]);
      try {
        // a plain date would mean the START of that day, so "to" is sent as the end of its day
        const result = await api.get<AnalyticsResponse>("/admin/analytics", {
          query: {
            from: applied.from ? `${applied.from}T00:00:00.000Z` : undefined,
            to: applied.to ? `${applied.to}T23:59:59.999Z` : undefined,
          },
          signal: controller.signal,
        });
        if (active) setData(result);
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
  }, [applied, reloadKey]);

  function handleApply(event: FormEvent) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setRangeError("The start date cannot be after the end date.");
      return;
    }
    setRangeError(null);
    setApplied(draft);
  }

  function applyPreset(days: number) {
    const range = { from: dateString(days), to: dateString(0) };
    setDraft(range);
    setApplied(range);
    setRangeError(null);
  }

  function clearRange() {
    setDraft({ from: "", to: "" });
    setApplied({ from: "", to: "" });
    setRangeError(null);
  }

  const providers = data?.providers ?? [];
  const totals = data?.totals;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        eyebrow="Administration"
        description="Confirmed bookings and revenue per hotel and airline for a period. Without dates, the last 30 days are shown."
        actions={
          data ? (
            <Badge variant="neutral">
              {formatDate(data.from, UTC_DATE)} – {formatDate(data.to, UTC_DATE)}
            </Badge>
          ) : (
            <Badge variant="neutral">Loading…</Badge>
          )
        }
      />

      <form
        onSubmit={handleApply}
        className="card-surface space-y-3 p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
          <Input
            label="From"
            type="date"
            value={draft.from}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, from: event.target.value }))
            }
          />
          <Input
            label="To"
            type="date"
            value={draft.to}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, to: event.target.value }))
            }
          />
          <div className="flex items-end gap-2">
            <Button type="submit">Apply</Button>
            <Button type="button" variant="outline" onClick={clearRange}>
              Reset
            </Button>
          </div>
        </div>
        {rangeError && <p className="error-text">{rangeError}</p>}
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <Button
              key={preset.days}
              type="button"
              size="sm"
              variant={
                applied.from === dateString(preset.days) &&
                applied.to === dateString(0)
                  ? "primary"
                  : "ghost"
              }
              aria-pressed={
                applied.from === dateString(preset.days) &&
                applied.to === dateString(0)
              }
              onClick={() => applyPreset(preset.days)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </form>

      {loading && !data ? (
        <div className="card-surface overflow-hidden">
          <TableSkeleton rows={5} columns={4} />
        </div>
      ) : errors.length > 0 ? (
        <ErrorState
          title="Could not load the analytics"
          messages={errors}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card-surface p-5">
              <p className="text-sm text-slate-500">Confirmed bookings</p>
              <p className="mt-1 text-3xl font-bold text-ink">
                {totals?.bookings ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {totals?.upcomingBookings ?? 0} upcoming ·{" "}
                {totals?.completedBookings ?? 0} completed
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-sm text-slate-500">Revenue</p>
              <p className="mt-1 text-3xl font-bold text-brand-700">
                {formatCurrency(totals?.revenue ?? 0)}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-sm text-slate-500">Providers with bookings</p>
              <p className="mt-1 text-3xl font-bold text-ink">
                {providers.length}
              </p>
            </div>
          </div>

          <div className="card-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Bookings and revenue per provider
                </h2>
                <p className="text-sm text-slate-500">
                  Highest revenue first. Confirmed bookings include completed
                  stays and flights.
                </p>
              </div>
              {loading && (
                <span className="text-xs font-medium text-slate-400">
                  Updating…
                </span>
              )}
            </div>

            {providers.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No confirmed bookings in this period"
                  description="Try a longer period or different dates."
                />
              </div>
            ) : (
              <Table>
                <THead>
                  <Tr>
                    <Th>Provider</Th>
                    <Th>Bookings (upcoming / completed)</Th>
                    <Th>Revenue</Th>
                    <Th>Share of revenue</Th>
                  </Tr>
                </THead>
                <TBody>
                  {providers.map((provider) => {
                    const total = totals?.revenue ?? 0;
                    const share = total > 0 ? (provider.revenue / total) * 100 : 0;
                    return (
                      <Tr key={`${provider.type}-${provider.providerId}`}>
                        <Td>
                          <p className="font-medium text-ink">
                            {provider.providerName}
                          </p>
                          <Badge
                            variant={provider.type === "hotel" ? "info" : "brand"}
                          >
                            {provider.type === "hotel" ? "Hotel" : "Airline"}
                          </Badge>
                        </Td>
                        <Td>
                          {provider.bookings}
                          <span className="ml-1 text-xs text-slate-500">
                            ({provider.upcomingBookings} /{" "}
                            {provider.completedBookings})
                          </span>
                        </Td>
                        <Td className="whitespace-nowrap">
                          {formatCurrency(provider.revenue)}
                        </Td>
                        <Td>
                          <div
                            role="img"
                            aria-label={`${share.toFixed(0)}% of revenue`}
                            className="flex items-center gap-2"
                          >
                            <div className="h-2 w-full min-w-[120px] rounded-full bg-brand-50">
                              <div
                                className="h-2 rounded-full bg-brand-600"
                                style={{ width: `${share}%` }}
                              />
                            </div>
                            <span className="w-10 text-right text-xs text-slate-500">
                              {share.toFixed(0)}%
                            </span>
                          </div>
                        </Td>
                      </Tr>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </div>
        </>
      )}
    </div>
  );
}