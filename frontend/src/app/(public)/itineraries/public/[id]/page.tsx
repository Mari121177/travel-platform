"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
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
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { FavouriteButton } from "@/components/favourites/FavouriteButton";
import { ReportDialog } from "@/components/blog/ReportDialog";
import {
  formatDate,
  formatMoney,
  humanize,
  idOf,
  useCountries,
  type ItineraryDetail,
} from "../_lib/itinerary";

type PublicItinerary = ItineraryDetail & {
  author?: {
    name?: string;
    displayName?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};

function authorName(a: PublicItinerary["author"]) {
  if (!a) return "Unknown traveller";
  return (
    a.displayName ??
    a.name ??
    [a.firstName, a.lastName].filter(Boolean).join(" ") ??
    "Unknown traveller"
  ) || "Unknown traveller";
}

export default function PublicItineraryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { status } = useAuth();

  const [it, setIt] = useState<PublicItinerary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[] | null>(null);

  const [confirmClone, setConfirmClone] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const { countries } = useCountries();
  const countryNames = useMemo(
    () => new Map(countries.map((c) => [c.code, c.name])),
    [countries],
  );
  const [cityNames, setCityNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    api
      .get<{ data: { cityId: string; name: string }[] }>("/reference/cities")
      .then((res) => setCityNames(new Map(res.data.map((c) => [c.cityId, c.name]))))
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setErrors(null);
    try {
      setIt(await api.get<PublicItinerary>(`/itineraries/public/${id}`));
    } catch (e) {
      setErrors(
        e instanceof ApiError && e.isNotFound
          ? ["This itinerary does not exist or is no longer public."]
          : getErrorMessages(e),
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function clone() {
    setCloning(true);
    setCloneError(null);
    try {
      const copy = await api.post<{ _id?: string; id?: string }>(
        `/itineraries/${id}/clone`,
      );
      router.push(`/itineraries/${idOf(copy)}`);
    } catch (e) {
      setCloneError(getErrorMessage(e));
      setCloning(false);
    }
  }

  const back = (
    <Link href="/itineraries/public" className={buttonClasses("outline", "md")}>
      Back to public itineraries
    </Link>
  );

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    );

  if (errors || !it)
    return (
      <div className="container-page py-8">
        <ErrorState
          title="Could not load this itinerary"
          messages={errors ?? undefined}
          onRetry={() => void load()}
          action={back}
        />
      </div>
    );

  const days = it.days ?? [];

  return (
    <div className="container-page space-y-8 py-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <Link
            href="/itineraries/public"
            className="text-sm font-medium text-brand-700 hover:underline"
          >
            ← Public itineraries
          </Link>
          <h1 className="break-words text-2xl font-bold text-ink">{it.title}</h1>
          <p className="text-sm text-slate-600">
            By {authorName(it.author)} ·{" "}
            {(it.countries ?? [])
              .map((c) => countryNames.get(c) ?? c)
              .join(", ")}{" "}
            · Starts {formatDate(it.startDate)} · {days.length}{" "}
            {days.length === 1 ? "day" : "days"}
          </p>
        </div>

        <div className="flex flex-wrap items-start gap-2">
          <FavouriteButton type="itinerary" targetId={id} />
          {status === "authenticated" && (
            <Button variant="ghost" onClick={() => setReportOpen(true)}>
              Report
            </Button>
          )}
          {status === "authenticated" ? (
            <Button onClick={() => setConfirmClone(true)}>
              Clone to my itineraries
            </Button>
          ) : (
            status === "guest" && (
              <Link href="/login" className={buttonClasses("primary", "md")}>
                Log in to clone
              </Link>
            )
          )}
        </div>
      </div>

      {(it.cityGroups?.length ?? 0) > 0 && (
        <ul className="flex flex-wrap gap-2">
          {it.cityGroups?.map((g) => (
            <li key={`${g.cityId}-${g.startDay}`}>
              <Badge variant="brand">
                {g.cityName ?? g.cityId} · day {g.startDay}
                {g.endDay !== g.startDay ? `–${g.endDay}` : ""}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {Object.keys(it.budgetTotals ?? {}).length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-ink">Budget</h2>
          <ul className="space-y-2">
            {Object.entries(it.budgetTotals ?? {}).map(([code, totals]) => (
              <li
                key={code}
                className="rounded-xl bg-slate-50 px-3 py-2 text-sm"
              >
                <div className="flex justify-between font-medium text-ink">
                  <span>Total ({code})</span>
                  <span>{formatMoney(totals.total, code)}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                  {Object.entries(totals.byCategory ?? {})
                    .filter(([, amount]) => amount > 0)
                    .map(([category, amount]) => (
                      <span key={category}>
                        {humanize(category)}: {formatMoney(amount, code)}
                      </span>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink">Day by day</h2>
        {days.length === 0 ? (
          <EmptyState
            title="No days planned"
            description="The author has not added any days yet."
          />
        ) : (
          <ol className="space-y-4">
            {days.map((day, i) => (
              <li key={day._id ?? day.dayNumber ?? i}>
                <Card>
                  <CardContent className="space-y-3">
                    <div>
                      <h3 className="text-base font-semibold text-ink">
                        Day {day.dayNumber} · {day.cityName ?? day.cityId}
                      </h3>
                      <p className="text-sm text-slate-500">
                        {formatDate(day.date)}
                      </p>
                      {day.notes && (
                        <p className="mt-2 text-sm text-slate-600">{day.notes}</p>
                      )}
                    </div>

                    {(day.activities?.length ?? 0) > 0 && (
                      <ul className="space-y-2">
                        {day.activities?.map((a, j) => (
                          <li
                            key={a._id ?? a.id ?? j}
                            className="rounded-xl bg-slate-50 px-3 py-2 text-sm"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="font-medium text-ink">
                                {a.time ? `${a.time} · ` : ""}
                                {a.name}
                              </span>
                              {typeof a.cost === "number" && (
                                <span className="shrink-0 text-slate-600">
                                  {formatMoney(a.cost, a.currency)}
                                </span>
                              )}
                            </div>
                            {a.description && (
                              <p className="mt-1 text-slate-600">{a.description}</p>
                            )}
                            {(a.images?.length ?? 0) > 0 && (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {a.images?.map((url) => (
                                  <img
                                    key={url}
                                    src={assetUrl(url)}
                                    alt={a.name}
                                    className="h-20 w-28 rounded-lg object-cover"
                                  />
                                ))}
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                    {(day.budgetEntries?.length ?? 0) > 0 && (
                      <ul className="space-y-1 text-sm">
                        {day.budgetEntries?.map((b, j) => (
                          <li key={b._id ?? b.id ?? j} className="flex justify-between">
                            <span className="text-slate-600">
                              {humanize(b.category)}
                            </span>
                            <span className="font-medium text-ink">
                              {formatMoney(b.amount, b.currency)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {(day.transportCosts?.length ?? 0) > 0 && (
                      <ul className="space-y-1 text-sm">
                        {day.transportCosts?.map((cost, j) => (
                          <li
                            key={cost._id ?? cost.id ?? j}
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
                    )}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Modal
        open={confirmClone}
        onClose={() => (cloning ? undefined : setConfirmClone(false))}
        title="Clone this itinerary?"
        description="A private copy will be added to your itineraries, crediting the original author."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              disabled={cloning}
              onClick={() => setConfirmClone(false)}
            >
              Cancel
            </Button>
            <Button loading={cloning} onClick={() => void clone()}>
              Clone
            </Button>
          </>
        }
      >
        {cloneError && (
          <p role="alert" className="text-sm text-red-700">
            {cloneError}
          </p>
        )}
      </Modal>

      {reportOpen && (
        <ReportDialog
          open
          onClose={() => setReportOpen(false)}
          target="itinerary"
          targetId={id}
        />
      )}
    </div>
  );
}