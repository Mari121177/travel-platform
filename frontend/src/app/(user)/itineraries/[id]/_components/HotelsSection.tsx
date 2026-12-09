"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { formatDate } from "../../_lib/types";
import { normalizeHotelGroups, type HotelGroup } from "../../_lib/trip";

interface Filters {
  guests: string;
  rooms: string;
  sortBy: "price" | "rating";
}

const DEFAULTS: Filters = { guests: "2", rooms: "1", sortBy: "price" };

function dateOnly(value?: string): string {
  return value ? value.slice(0, 10) : "";
}

function hotelHref(id: string, group: HotelGroup, filters: Filters): string {
  const params = new URLSearchParams();
  if (group.checkIn) params.set("checkIn", dateOnly(group.checkIn));
  if (group.checkOut) params.set("checkOut", dateOnly(group.checkOut));
  params.set("guests", filters.guests);
  params.set("rooms", filters.rooms);
  return `/hotels/${id}?${params.toString()}`;
}

export function HotelsSection({ itineraryId }: { itineraryId: string }) {
  const [form, setForm] = useState<Filters>(DEFAULTS);
  const [applied, setApplied] = useState<Filters>(DEFAULTS);
  const [formError, setFormError] = useState<string | null>(null);
  const [groups, setGroups] = useState<HotelGroup[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[] | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const current = ++seq.current;
    setLoading(true);
    setErrors(null);
    try {
      const raw = await api.get<unknown>(`/itineraries/${itineraryId}/hotels`, {
        query: {
          guests: Number(applied.guests),
          rooms: Number(applied.rooms),
          sortBy: applied.sortBy,
          order: applied.sortBy === "rating" ? "desc" : "asc",
        },
      });
      if (current !== seq.current) return; // a newer request superseded this one
      setGroups(normalizeHotelGroups(raw));
    } catch (error) {
      if (current !== seq.current) return;
      setErrors(getErrorMessages(error));
    } finally {
      if (current === seq.current) setLoading(false);
    }
  }, [itineraryId, applied]);

  useEffect(() => {
    void load();
  }, [load]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const guests = Number(form.guests);
    const rooms = Number(form.rooms);
    if (!Number.isInteger(guests) || guests < 1) {
      setFormError("Guests must be a whole number, at least 1.");
      return;
    }
    if (!Number.isInteger(rooms) || rooms < 1 || rooms > 10) {
      setFormError("Rooms must be a whole number from 1 to 10.");
      return;
    }
    if (rooms > guests) {
      setFormError("You cannot have more rooms than guests.");
      return;
    }
    setFormError(null);
    setApplied(form);
  }

  return (
    <section aria-labelledby="hotels-heading" className="space-y-4">
      <div>
        <h2 id="hotels-heading" className="text-lg font-semibold text-ink">
          Hotels for each city
        </h2>
        <p className="text-sm text-slate-500">
          Hotels with free rooms during the days you spend in each city.
        </p>
      </div>

      <Card>
        <CardContent>
          <form
            onSubmit={submit}
            noValidate
            className="grid gap-3 sm:grid-cols-4 sm:items-end"
          >
            <Input
              label="Guests"
              type="number"
              min={1}
              value={form.guests}
              onChange={(e) => setForm((f) => ({ ...f, guests: e.target.value }))}
            />
            <Input
              label="Rooms"
              type="number"
              min={1}
              max={10}
              value={form.rooms}
              onChange={(e) => setForm((f) => ({ ...f, rooms: e.target.value }))}
            />
            <Select
              label="Sort by"
              value={form.sortBy}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  sortBy: e.target.value as Filters["sortBy"],
                }))
              }
            >
              <option value="price">Lowest price</option>
              <option value="rating">Best rated</option>
            </Select>
            <Button type="submit" loading={loading}>
              Update
            </Button>
          </form>
          {formError && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {formError}
            </p>
          )}
        </CardContent>
      </Card>

      {loading && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}

      {!loading && errors && (
        <ErrorState
          title="Could not load hotels"
          messages={errors}
          onRetry={() => void load()}
        />
      )}

      {!loading && !errors && groups && groups.length === 0 && (
        <EmptyState
          title="No hotel suggestions yet"
          description="Add days with cities to your itinerary to see hotels for each stop."
        />
      )}

      {!loading && !errors && groups && groups.length > 0 && (
        <div className="space-y-4">
          {groups.map((group) => (
            <Card key={group.key}>
              <CardContent className="space-y-3">
                <div>
                  <h3 className="text-base font-semibold text-ink">
                    {group.cityName ?? group.cityId ?? "Your stay"}
                  </h3>
                  {(group.checkIn || group.checkOut) && (
                    <p className="text-sm text-slate-500">
                      {formatDate(group.checkIn)} – {formatDate(group.checkOut)}
                    </p>
                  )}
                </div>

                {group.hotels.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No hotels have free rooms for these dates.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {group.hotels.map((hotel) => (
                      <li
                        key={hotel.id}
                        className="flex flex-col gap-3 rounded-xl bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="break-words font-medium text-ink">
                            {hotel.name}
                            {hotel.starClass ? (
                              <span
                                className="ml-2 text-amber-500"
                                aria-label={`${hotel.starClass} star hotel`}
                              >
                                {"★".repeat(hotel.starClass)}
                              </span>
                            ) : null}
                          </p>
                          {hotel.address && (
                            <p className="text-sm text-slate-500">{hotel.address}</p>
                          )}
                          <p className="text-sm text-slate-600">
                            {hotel.ratingCount && hotel.ratingAvg !== undefined
                              ? `${hotel.ratingAvg.toFixed(1)} / 5 (${hotel.ratingCount} reviews)`
                              : "No reviews yet"}
                            {hotel.freeRooms !== undefined &&
                              ` · ${hotel.freeRooms} ${hotel.freeRooms === 1 ? "room" : "rooms"} free`}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-4 sm:text-right">
                          {hotel.pricePerNight !== undefined && (
                            <div>
                              <p className="text-lg font-bold text-ink">
                                {formatCurrency(hotel.pricePerNight)}
                              </p>
                              <p className="text-xs text-slate-500">
                                per night, from
                              </p>
                            </div>
                          )}
                          <Link
                            href={hotelHref(hotel.id, group, applied)}
                            className={buttonClasses("primary", "sm")}
                          >
                            View rooms
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
