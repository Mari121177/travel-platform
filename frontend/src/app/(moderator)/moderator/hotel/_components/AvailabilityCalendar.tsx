"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Building, Calendar, ChevronLeft, ChevronRight } from "@/components/ui/icons";
import { getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { formatDate } from "@/lib/utils";
import {
  addDaysIso,
  getAvailabilityView,
  todayIso,
  type AvailabilityView,
  type RoomNight,
} from "../_lib/api";
import { AddRangeForm } from "./AddRangeForm";

const LENGTHS = [7, 14, 31]; // nights shown at once (the backend allows max 31)

// Colour of one night cell (Pending Payment bookings are amber, Confirmed purple)
function cellClass(n: RoomNight): string {
  if (n.status === "Available") return "bg-emerald-100 text-emerald-800";
  if (n.status === "Booked") {
    return n.bookingStatus === "Confirmed" ? "bg-brand-600 text-white" : "bg-amber-200 text-amber-900";
  }
  return "bg-slate-200 text-slate-500";
}

function cellLabel(n: RoomNight): string {
  if (n.status === "Booked") return `${formatDate(n.date)}: booked (${n.bookingStatus ?? "booking"} ${n.reference ?? ""})`;
  return `${formatDate(n.date)}: ${n.status.toLowerCase()}`;
}

const weekday = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export function AvailabilityCalendar() {
  const { user } = useAuth();
  const hotelId = user?.assignedProviderId ?? null;

  const [from, setFrom] = useState(todayIso());
  const [length, setLength] = useState(14);
  const [view, setView] = useState<AvailabilityView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string[] | null>(null);

  const to = addDaysIso(from, length - 1);

  const load = useCallback(() => {
    if (!hotelId || !from) return;
    setLoading(true);
    setError(null);
    getAvailabilityView(hotelId, from, addDaysIso(from, length - 1))
      .then(setView)
      .catch((err) => setError(getErrorMessages(err)))
      .finally(() => setLoading(false));
  }, [hotelId, from, length]);

  useEffect(() => {
    load();
  }, [load]);

  if (!hotelId) {
    return (
      <EmptyState
        icon={<Building className="h-6 w-6" />}
        title="No hotel assigned"
        description="Your account isn't linked to a hotel yet. Ask an administrator to assign one."
      />
    );
  }

  const nights = view?.rooms[0]?.nights.map((n) => n.date) ?? [];

  return (
    <div className="space-y-6">
      {/* ---------- Status calendar (HTL-08) ---------- */}
      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CardTitle>Room calendar</CardTitle>
            <p className="text-sm text-slate-500">
              {formatDate(from)} to {formatDate(to)} · {length} nights
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Button
              variant="outline"
              size="sm"
              aria-label="Earlier nights"
              onClick={() => setFrom(addDaysIso(from, -length))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Input
              aria-label="First night"
              type="date"
              value={from}
              onChange={(e) => e.target.value && setFrom(e.target.value)}
              containerClassName="sm:w-44"
            />
            <Button
              variant="outline"
              size="sm"
              aria-label="Later nights"
              onClick={() => setFrom(addDaysIso(from, length))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Select
              aria-label="Nights to show"
              value={String(length)}
              onChange={(e) => setLength(Number(e.target.value))}
              containerClassName="sm:w-32"
            >
              {LENGTHS.map((n) => (
                <option key={n} value={n}>
                  {n} nights
                </option>
              ))}
            </Select>
            <Button variant="ghost" size="sm" onClick={() => setFrom(todayIso())}>
              Today
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Legend */}
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-emerald-100 ring-1 ring-emerald-300" /> Available</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-brand-600" /> Booked (Confirmed)</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-amber-200" /> Booked (Pending Payment)</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-slate-200" /> Blocked or closed</span>
          </div>

          {loading ? (
            <TableSkeleton rows={4} columns={6} />
          ) : error ? (
            <ErrorState title="Couldn't load the calendar" messages={error} onRetry={load} />
          ) : !view || view.rooms.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-6 w-6" />}
              title="No rooms yet"
              description="Add a room first, then open dates for it."
              action={
                <Link href="/moderator/hotel/rooms/new" className={buttonClasses("primary")}>
                  Add a room
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 min-w-[9rem] border-b border-line bg-white px-3 py-2 text-left font-semibold text-ink">
                      Room
                    </th>
                    {nights.map((d) => (
                      <th key={d} className="min-w-[2.75rem] border-b border-line bg-white px-1 py-2 text-center font-normal">
                        <span className="block text-[11px] uppercase text-slate-400">{weekday(d)}</span>
                        <span className="block font-semibold text-ink">{Number(d.slice(8, 10))}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {view.rooms.map((room) => {
                    const free = room.nights.filter((n) => n.status === "Available").length;
                    return (
                      <tr key={room.roomId}>
                        <th
                          scope="row"
                          className="sticky left-0 z-10 border-b border-line bg-white px-3 py-2 text-left font-normal"
                        >
                          <span className="block font-semibold text-ink">
                            {room.roomNumber}{" "}
                            {!room.isActive && <Badge variant="neutral">Inactive</Badge>}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {room.type} · {free} free
                          </span>
                        </th>
                        {room.nights.map((n) => (
                          <td key={n.date} className="border-b border-line p-0.5">
                            <div
                              title={cellLabel(n)}
                              aria-label={cellLabel(n)}
                              className={`flex h-9 items-center justify-center rounded-md text-[11px] font-semibold ${cellClass(n)}`}
                            >
                              {n.status === "Booked" ? (n.bookingStatus === "Confirmed" ? "B" : "P") : ""}
                            </div>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-slate-500">
            Hover a booked night to see its booking reference. Inactive rooms show every night as closed.
          </p>
        </CardContent>
      </Card>

      {/* ---------- Open or block dates (HTL-04, HTL-06) ---------- */}
      {view && view.rooms.length > 0 && (
        <AddRangeForm hotelId={hotelId} rooms={view.rooms} onAdded={load} />
      )}
    </div>
  );
}