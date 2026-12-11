"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessage, getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { Spinner } from "@/components/ui/Spinner";
import {
  idOf,
  normalizeList,
  type Paged,
} from "@/app/(public)/itineraries/public/_lib/itinerary";

type Fav = Record<string, unknown> & { type?: string; targetId?: string };

function describe(f: Fav) {
  const target = (f.target ?? f.hotel ?? f.itinerary ?? {}) as Record<
    string,
    unknown
  >;
  const type = f.type === "hotel" ? "hotel" : "itinerary";
  const targetId = String(f.targetId ?? idOf(target));
  const name = String(
    target.name ?? target.title ?? f.name ?? f.title ?? "Unavailable item",
  );
  const sub = [target.city, target.country].filter(Boolean).join(", ");
  const href =
    type === "hotel" ? `/hotels/${targetId}` : `/itineraries/public/${targetId}`;
  return { type, targetId, name, sub, href };
}

export default function FavouritesPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Fav> | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[] | null>(null);

  const [toRemove, setToRemove] = useState<ReturnType<typeof describe> | null>(
    null,
  );
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrors(null);
    try {
      const raw = await api.get<unknown>("/favorites", { query: { page } });
      const next = normalizeList<Fav>(raw, page);
      if (page > 1 && next.items.length === 0) {
        setPage(Math.max(1, next.totalPages));
        return;
      }
      setData(next);
    } catch (e) {
      setErrors(getErrorMessages(e));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmRemove() {
    if (!toRemove) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await api.delete(`/favorites/${toRemove.type}/${toRemove.targetId}`);
      setToRemove(null);
      void load();
    } catch (e) {
      setRemoveError(getErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Favourites</h1>
        <p className="text-sm text-slate-500">
          Hotels and public itineraries you saved.
        </p>
      </div>

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      )}

      {!loading && errors && (
        <ErrorState
          title="Could not load your favourites"
          messages={errors}
          onRetry={() => void load()}
        />
      )}

      {!loading && !errors && data && data.items.length === 0 && (
        <EmptyState
          title="No favourites yet"
          description="Save hotels and public itineraries to find them here."
          action={
            <Link
              href="/itineraries/public"
              className={buttonClasses("primary", "md")}
            >
              Browse public itineraries
            </Link>
          }
        />
      )}

      {!loading && !errors && data && data.items.length > 0 && (
        <>
          <ul className="grid gap-4 sm:grid-cols-2">
            {data.items.map((f, i) => {
              const v = describe(f);
              return (
                <li key={`${v.type}-${v.targetId}-${i}`}>
                  <Card className="h-full">
                    <CardContent className="flex h-full flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="min-w-0 break-words text-base font-semibold text-ink">
                          {v.name}
                        </h2>
                        <Badge variant={v.type === "hotel" ? "brand" : "success"}>
                          {v.type === "hotel" ? "Hotel" : "Itinerary"}
                        </Badge>
                      </div>
                      {v.sub && <p className="text-sm text-slate-500">{v.sub}</p>}
                      <div className="mt-auto flex gap-2 pt-2">
                        <Link
                          href={v.href}
                          className={buttonClasses("primary", "sm")}
                        >
                          View
                        </Link>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-red-300 text-red-700 hover:bg-red-50"
                          onClick={() => {
                            setRemoveError(null);
                            setToRemove(v);
                          }}
                        >
                          Remove
                        </Button>
                      </div>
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

      <Modal
        open={toRemove !== null}
        onClose={() => (removing ? undefined : setToRemove(null))}
        title="Remove from favourites?"
        description={toRemove ? `"${toRemove.name}" will be removed from your list.` : undefined}
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              disabled={removing}
              onClick={() => setToRemove(null)}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-50"
              loading={removing}
              onClick={() => void confirmRemove()}
            >
              Remove
            </Button>
          </>
        }
      >
        {removeError && (
          <p role="alert" className="text-sm text-red-700">
            {removeError}
          </p>
        )}
      </Modal>
    </div>
  );
}