"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessage, getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import {
  formatDate,
  idOf,
  normalizeList,
  type Itinerary,
  type Paged,
} from "./_lib/types";
import { useCountries } from "./_lib/useCountries";

export default function ItinerariesPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Itinerary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[] | null>(null);

  const [toDelete, setToDelete] = useState<Itinerary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { countries } = useCountries();
  const countryNames = useMemo(
    () => new Map(countries.map((c) => [c.code, c.name])),
    [countries],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setErrors(null);
    let clamped = false;
    try {
      const raw = await api.get<unknown>("/itineraries", { query: { page } });
      const next = normalizeList<Itinerary>(raw, page);
      const lastPage = Math.max(1, next.totalPages);
      if (page > 1 && page > lastPage) {
        clamped = true;
        setPage(lastPage);
        return;
      }
      setData(next);
    } catch (error) {
      setErrors(getErrorMessages(error));
    } finally {
      if (!clamped) setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/itineraries/${idOf(toDelete)}`);
      setToDelete(null);
      if (data && data.items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        void load();
      }
    } catch (error) {
      setDeleteError(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">My itineraries</h1>
          <p className="text-sm text-slate-500">
            Plan trips day by day and keep your budget in one place.
          </p>
        </div>
        <Link
          href="/itineraries/new"
          className={buttonClasses("primary", "md")}
        >
          New itinerary
        </Link>
      </div>

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      )}

      {!loading && errors && (
        <ErrorState
          title="Could not load your itineraries"
          messages={errors}
          onRetry={() => void load()}
        />
      )}

      {!loading && !errors && data && data.items.length === 0 && (
        <EmptyState
          title="No itineraries yet"
          description="Create your first itinerary to start planning a trip."
          action={
            <Link
              href="/itineraries/new"
              className={buttonClasses("primary", "md")}
            >
              Create itinerary
            </Link>
          }
        />
      )}

      {!loading && !errors && data && data.items.length > 0 && (
        <>
          <ul className="grid gap-4 sm:grid-cols-2">
            {data.items.map((itinerary) => {
              const id = idOf(itinerary);
              return (
                <li key={id}>
                  <Card className="h-full">
                    <CardContent className="flex h-full flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="min-w-0 break-words text-base font-semibold text-ink">
                          {itinerary.title}
                        </h2>
                        <Badge
                          variant={
                            itinerary.visibility === "public"
                              ? "success"
                              : "neutral"
                          }
                        >
                          {itinerary.visibility === "public"
                            ? "Public"
                            : "Private"}
                        </Badge>
                      </div>
                      <dl className="space-y-1 text-sm text-slate-600">
                        <div>
                          <dt className="inline font-medium">Countries: </dt>
                          <dd className="inline">
                            {itinerary.countries
                              .map((code) => countryNames.get(code) ?? code)
                              .join(", ")}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline font-medium">Starts: </dt>
                          <dd className="inline">
                            {formatDate(itinerary.startDate)}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline font-medium">Days: </dt>
                          <dd className="inline">
                            {itinerary.dayCount ?? itinerary.days?.length ?? 0}
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-auto flex flex-wrap gap-2 pt-2">
                        <Link
                          href={`/itineraries/${id}`}
                          className={buttonClasses("primary", "sm")}
                        >
                          View
                        </Link>
                        <Link
                          href={`/itineraries/${id}/edit`}
                          className={buttonClasses("outline", "sm")}
                        >
                          Edit
                        </Link>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-red-300 text-red-700 hover:bg-red-50"
                          onClick={() => {
                            setDeleteError(null);
                            setToDelete(itinerary);
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>

          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-slate-600">
                Page {data.page} of {data.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}

      <Modal
        open={toDelete !== null}
        onClose={() => (deleting ? undefined : setToDelete(null))}
        title="Delete this itinerary?"
        description={
          toDelete
            ? `"${toDelete.title}" and all its days, activities and budget entries will be permanently removed.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-50"
              loading={deleting}
              onClick={() => void confirmDelete()}
            >
              Delete itinerary
            </Button>
          </>
        }
      >
        {deleteError && (
          <p role="alert" className="text-sm text-red-700">
            {deleteError}
          </p>
        )}
      </Modal>
    </div>
  );
}