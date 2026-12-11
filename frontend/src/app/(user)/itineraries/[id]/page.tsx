"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, assetUrl } from "@/lib/api/client";
import { ApiError, getErrorMessage, getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Spinner } from "@/components/ui/Spinner";
import { FlightsSection } from "./_components/FlightsSection";
import { HotelsSection } from "./_components/HotelsSection";
import { downloadFile } from "../_lib/download";
import { formatDate } from "../_lib/types";
import { useCountries } from "../_lib/useCountries";
import { useCities } from "../_lib/useCities";
import {
  formatMoney,
  humanize,
  toRows,
  type BudgetSummary,
  type ItineraryDetail,
} from "../_lib/detail";

export default function ItineraryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [itinerary, setItinerary] = useState<ItineraryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[] | null>(null);

  const [summary, setSummary] = useState<BudgetSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string[] | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const { countries } = useCountries();
  const { cities } = useCities();
  const countryNames = useMemo(
    () => new Map(countries.map((c) => [c.code, c.name])),
    [countries],
  );
  const cityNames = useMemo(
    () => new Map(cities.map((c) => [c.cityId, c.name])),
    [cities],
  );

  const loadItinerary = useCallback(async () => {
    setLoading(true);
    setErrors(null);
    try {
      setItinerary(await api.get<ItineraryDetail>(`/itineraries/${id}`));
    } catch (error) {
      setErrors(
        error instanceof ApiError && error.isNotFound
          ? ["This itinerary does not exist or you cannot view it."]
          : getErrorMessages(error),
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      setSummary(
        await api.get<BudgetSummary>(`/itineraries/${id}/budget-summary`),
      );
    } catch (error) {
      setSummaryError(getErrorMessages(error));
    } finally {
      setSummaryLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadItinerary();
    void loadSummary();
  }, [loadItinerary, loadSummary]);

  const authUser = user as { id?: string; _id?: string } | null;
  const currentUserId = authUser?.id ?? authUser?._id;
  const ownerId = (itinerary as (ItineraryDetail & { ownerId?: string }) | null)
    ?.ownerId;
  const isOwner =
    !!ownerId && !!currentUserId && String(ownerId) === String(currentUserId);

  async function exportPdf() {
    setExporting(true);
    setExportError(null);
    try {
      await downloadFile(`/itineraries/${id}/export`, "itinerary.pdf");
    } catch (error) {
      setExportError(getErrorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    );
  }

  if (errors || !itinerary) {
    return (
      <ErrorState
        title="Could not load this itinerary"
        messages={errors ?? undefined}
        onRetry={() => void loadItinerary()}
        action={
          <Link href="/itineraries" className={buttonClasses("outline", "md")}>
            Back to my itineraries
          </Link>
        }
      />
    );
  }

  const days = itinerary.days ?? [];
  const currency = summary?.currency ?? summary?.preferredCurrency;
  const categoryRows = toRows(summary?.byCategory);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <Link
            href="/itineraries"
            className="text-sm font-medium text-brand-700 hover:underline"
          >
            ← My itineraries
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="break-words text-2xl font-bold text-ink">
              {itinerary.title}
            </h1>
            <Badge
              variant={itinerary.visibility === "public" ? "success" : "neutral"}
            >
              {itinerary.visibility === "public" ? "Public" : "Private"}
            </Badge>
          </div>
          <p className="text-sm text-slate-600">
            {itinerary.countries
              .map((code) => countryNames.get(code) ?? code)
              .join(", ")}
            {" · "}Starts {formatDate(itinerary.startDate)}
            {" · "}
            {days.length} {days.length === 1 ? "day" : "days"}
          </p>
          {itinerary.clonedFrom?.authorName && (
            <p className="text-sm text-slate-500">
              Cloned from {itinerary.clonedFrom.authorName}
              {itinerary.clonedFrom.itineraryId && (
                <>
                  {" · "}
                  <Link
                    href={`/itineraries/public/${itinerary.clonedFrom.itineraryId}`}
                    className="font-medium text-brand-700 hover:underline"
                  >
                    view the original
                  </Link>
                </>
              )}
            </p>
          )}
        </div>
        {isOwner && (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/itineraries/${id}/edit`}
              className={buttonClasses("primary", "md")}
            >
              Edit
            </Link>
            <Button
              variant="outline"
              loading={exporting}
              onClick={() => void exportPdf()}
            >
              Export PDF
            </Button>
          </div>
        )}
      </div>

      {exportError && (
        <p role="alert" className="text-sm text-red-700">
          {exportError}
        </p>
      )}

      <section aria-labelledby="budget-heading">
        <Card>
          <CardContent className="space-y-4">
            <h2 id="budget-heading" className="text-lg font-semibold text-ink">
              Budget summary
            </h2>

            {summaryLoading && <Spinner size="sm" />}

            {!summaryLoading && summaryError && (
              <div role="alert" className="space-y-2 text-sm text-red-700">
                {summaryError.map((message, index) => (
                  <p key={index}>{message}</p>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadSummary()}
                >
                  Retry
                </Button>
              </div>
            )}

            {!summaryLoading && !summaryError && summary && (
              <>
                {typeof summary.total === "number" ? (
                  <p className="text-3xl font-bold text-ink">
                    {formatMoney(summary.total, currency)}
                  </p>
                ) : (
                  <p className="text-sm text-slate-500">
                    No budget entries yet.
                  </p>
                )}

                {categoryRows.length > 0 && (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {categoryRows.map((row) => (
                      <li
                        key={row.label}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm"
                      >
                        <span className="text-slate-600">
                          {humanize(row.label)}
                        </span>
                        <span className="font-medium text-ink">
                          {formatMoney(row.amount, currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {summary.rateDate && (
                  <p className="text-xs text-slate-500">
                    Exchange rates from {formatDate(summary.rateDate)}.
                  </p>
                )}
                {summary.ratesStale && (
                  <p role="status" className="text-xs text-amber-700">
                    Exchange rates may be out of date because the rate service
                    was unavailable.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {(itinerary.cityGroups?.length ?? 0) > 0 && (
        <section aria-labelledby="cities-heading" className="space-y-3">
          <h2 id="cities-heading" className="text-lg font-semibold text-ink">
            Cities
          </h2>
          <ul className="space-y-2">
            {itinerary.cityGroups?.map((group) => {
              const subtotals = Object.entries(group.budgetSubtotals ?? {});
              return (
                <li
                  key={`${group.cityId}-${group.startDay}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"
                >
                  <span>
                    <span className="font-medium text-ink">
                      {group.cityName ?? group.cityId}
                    </span>{" "}
                    · day {group.startDay}
                    {group.endDay !== group.startDay ? `–${group.endDay}` : ""} ·{" "}
                    {group.dayCount} {group.dayCount === 1 ? "day" : "days"}
                  </span>
                  <span className="text-slate-600">
                    {subtotals.length > 0
                      ? subtotals
                          .map(([code, amount]) =>
                            formatMoney(amount, code),
                          )
                          .join(" + ")
                      : "No budget"}
                    {typeof group.convertedSubtotal === "number" && (
                      <span className="ml-2 font-medium text-ink">
                        ≈ {formatMoney(group.convertedSubtotal, currency)}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {isOwner && (
        <>
          <HotelsSection itineraryId={id} />
          <FlightsSection itineraryId={id} />
        </>
      )}

      <section aria-labelledby="days-heading" className="space-y-4">
        <h2 id="days-heading" className="text-lg font-semibold text-ink">
          Day by day
        </h2>

        {days.length === 0 ? (
          <EmptyState
            title="No days planned yet"
            description={
              isOwner
                ? "Add days, activities and budget entries in the editor."
                : "Nothing has been planned yet."
            }
            action={
              isOwner ? (
                <Link
                  href={`/itineraries/${id}/edit`}
                  className={buttonClasses("primary", "md")}
                >
                  Open editor
                </Link>
              ) : undefined
            }
          />
        ) : (
          <ol className="space-y-4">
            {days.map((day) => {
              const dayTotal = summary?.byDay?.find(
                (entry) => entry.dayNumber === day.dayNumber,
              )?.total;
              return (
              <li key={day._id ?? day.dayNumber}>
                <Card>
                  <CardContent className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-ink">
                          Day {day.dayNumber} · {day.cityName ?? day.cityId}
                        </h3>
                        <p className="text-sm text-slate-500">
                          {formatDate(day.date)}
                        </p>
                        {day.notes && (
                          <p className="mt-2 text-sm text-slate-600">
                            {day.notes}
                          </p>
                        )}
                      </div>
                      {typeof dayTotal === "number" && dayTotal > 0 && (
                        <span className="text-sm font-medium text-ink">
                          Day total: {formatMoney(dayTotal, currency)}
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 className="text-sm font-semibold text-slate-700">
                        Activities
                      </h4>
                      {(day.activities?.length ?? 0) === 0 ? (
                        <p className="mt-1 text-sm text-slate-500">
                          No activities yet.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {day.activities?.map((activity, index) => (
                            <li
                              key={activity._id ?? activity.id ?? index}
                              className="rounded-xl bg-slate-50 px-3 py-2 text-sm"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <span className="font-medium text-ink">
                                  {activity.time ? `${activity.time} · ` : ""}
                                  {activity.name}
                                </span>
                                {typeof activity.cost === "number" && (
                                  <span className="shrink-0 text-slate-600">
                                    {formatMoney(
                                      activity.cost,
                                      activity.currency,
                                    )}
                                  </span>
                                )}
                              </div>
                              {activity.description && (
                                <p className="mt-1 text-slate-600">
                                  {activity.description}
                                </p>
                              )}
                              {(activity.images?.length ?? 0) > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {activity.images?.map((url) => (
                                    <img
                                      key={url}
                                      src={assetUrl(url)}
                                      alt={activity.name}
                                      className="h-20 w-28 rounded-lg object-cover"
                                    />
                                  ))}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {(day.budgetEntries?.length ?? 0) > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold text-slate-700">
                          Budget
                        </h4>
                        <ul className="mt-2 space-y-1 text-sm">
                          {day.budgetEntries?.map((entry, index) => (
                            <li
                              key={entry._id ?? entry.id ?? index}
                              className="flex justify-between"
                            >
                              <span className="text-slate-600">
                                {humanize(entry.category)}
                              </span>
                              <span className="font-medium text-ink">
                                {formatMoney(entry.amount, entry.currency)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {(day.transportCosts?.length ?? 0) > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold text-slate-700">
                          Transport
                        </h4>
                        <ul className="mt-2 space-y-1 text-sm">
                          {day.transportCosts?.map((cost, index) => (
                            <li
                              key={cost._id ?? cost.id ?? index}
                              className="flex justify-between"
                            >
                              <span className="text-slate-600">
                                {humanize(cost.mode)}:{" "}
                                {cost.fromCityName ??
                                  cityNames.get(cost.fromCityId ?? "") ??
                                  cost.fromCityId}{" "}
                                →{" "}
                                {cost.toCityName ??
                                  cityNames.get(cost.toCityId ?? "") ??
                                  cost.toCityId}
                              </span>
                              <span className="font-medium text-ink">
                                {formatMoney(cost.amount, cost.currency)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}