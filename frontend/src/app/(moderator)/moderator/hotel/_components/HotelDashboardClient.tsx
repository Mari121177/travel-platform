"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { ArrowRight, Building, Calendar, Check, Ticket } from "@/components/ui/icons";
import { assetUrl } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { formatDate } from "@/lib/utils";
import {
  addDaysIso,
  getAvailabilityView,
  getMyHotel,
  todayIso,
  type AvailabilityView,
  type Hotel,
} from "../_lib/api";

const DAYS = 7; // the numbers cover the next 7 nights
const LOOKAHEAD = 31; // the checklist looks a month ahead (the backend allows max 31 nights)

export function HotelDashboardClient() {
  const { user } = useAuth();
  const hotelId = user?.assignedProviderId ?? null;

  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [week, setWeek] = useState<AvailabilityView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string[] | null>(null);

  const load = useCallback(() => {
    if (!hotelId) return;
    const from = todayIso();
    setLoading(true);
    setError(null);
    Promise.all([getMyHotel(hotelId),getAvailabilityView(hotelId, from, addDaysIso(from, LOOKAHEAD - 1))])
      .then(([h, w]) => {
        setHotel(h);
        setWeek(w);
      })
      .catch((err) => setError(getErrorMessages(err)))
      .finally(() => setLoading(false));
  }, [hotelId]);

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
  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }
  if (error || !hotel || !week) {
    return <ErrorState title="Couldn't load your dashboard" messages={error ?? undefined} onRetry={load} />;
  }

    // ---------- Numbers for the next 7 nights ----------
  const rooms = week.rooms.map((r) => ({ ...r, nights: r.nights.slice(0, DAYS) }));
  const openThisMonth = week.rooms.some((r) => r.isActive && r.nights.some((n) => n.status !== "Blocked"));
  const activeRooms = rooms.filter((r) => r.isActive);
  const allNights = activeRooms.flatMap((r) => r.nights);
  const booked = allNights.filter((n) => n.status === "Booked").length;
  const blocked = allNights.filter((n) => n.status === "Blocked").length;
  const available = allNights.filter((n) => n.status === "Available").length;
  const occupancy = allNights.length > 0 ? Math.round((booked / allNights.length) * 100) : 0;
  const tonight = activeRooms.map((r) => r.nights[0]).filter(Boolean);
  const tonightBooked = tonight.filter((n) => n.status === "Booked").length;

  // Upcoming booked nights, one line per booking reference
  const bookings = new Map<string, { reference: string; room: string; first: string; nights: number; status?: string }>();
  for (const r of rooms) {
    for (const n of r.nights) {
      if (n.status !== "Booked" || !n.reference) continue;
      const key = `${n.reference}|${r.roomId}`;
      const b = bookings.get(key);
      if (b) b.nights += 1;
      else bookings.set(key, { reference: n.reference, room: r.roomNumber, first: n.date, nights: 1, status: n.bookingStatus });
    }
  }
  const upcoming = [...bookings.values()].sort((a, b) => a.first.localeCompare(b.first)).slice(0, 5);

  // ---------- Setup checklist (what guests need to see a complete hotel) ----------
  const checklist = [
    { done: hotel.description.trim().length > 0, label: "Add a description", href: "/moderator/hotel/profile" },
    { done: hotel.photos.length > 0, label: "Upload at least one photo", href: "/moderator/hotel/profile" },
    { done: hotel.amenities.length > 0, label: "List your amenities", href: "/moderator/hotel/profile" },
    { done: Boolean(hotel.checkInTime && hotel.checkOutTime), label: "Set check-in and check-out times", href: "/moderator/hotel/profile" },
    { done: hotel.cancellationTiers.length > 0, label: "Set a cancellation policy", href: "/moderator/hotel/profile" },
    { done: rooms.length > 0, label: "Add your rooms", href: "/moderator/hotel/rooms/new" },
    { done: openThisMonth, label: "Open dates for the next month", href: "/moderator/hotel/availability" },  ];
  const doneCount = checklist.filter((c) => c.done).length;

  const stats = [
    { label: "Rooms", value: String(rooms.length), note: `${activeRooms.length} active` },
    { label: "Booked tonight", value: `${tonightBooked} / ${activeRooms.length}`, note: formatDate(week.from) },
    { label: "Occupancy, next 7 nights", value: `${occupancy}%`, note: `${booked} of ${allNights.length} room-nights` },
    { label: "Free room-nights", value: String(available), note: `${blocked} blocked or closed` },
  ];

  return (
    <div className="space-y-6">
      {/* ---------- Hotel summary ---------- */}
      <Card className="overflow-hidden">
        <div className="flex flex-col sm:flex-row">
          <div className="h-36 w-full shrink-0 bg-brand-50 sm:h-auto sm:w-48">
            {hotel.photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetUrl(hotel.photos[0])} alt={hotel.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-brand-300">
                <Building className="h-10 w-10" />
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-ink">{hotel.name}</h2>
              {hotel.starClass ? <p className="text-sm text-amber-500">{"★".repeat(hotel.starClass)}</p> : null}
              <p className="text-sm text-slate-500">{hotel.address}</p>
              <p className="mt-1 text-sm text-slate-600">
                {hotel.ratingCount > 0
                  ? `${hotel.ratingAvg.toFixed(1)} / 5 from ${hotel.ratingCount} ${hotel.ratingCount === 1 ? "rating" : "ratings"}`
                  : "No ratings yet"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/moderator/hotel/profile" className={buttonClasses("outline", "sm")}>
                Edit profile
              </Link>
              <Link href={`/hotels/${hotel._id}`} className={buttonClasses("ghost", "sm")}>
                View public page
              </Link>
            </div>
          </div>
        </div>
      </Card>

      {/* ---------- Key numbers ---------- */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card-surface p-4">
            <p className="text-xs font-medium text-slate-500">{s.label}</p>
            <p className="mt-1 text-2xl font-bold text-ink">{s.value}</p>
            <p className="text-xs text-slate-500">{s.note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ---------- Upcoming bookings ---------- */}
        <Card>
          <CardHeader>
            <CardTitle>Booked in the next 7 nights</CardTitle>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<Ticket className="h-6 w-6" />}
                title="No bookings this week"
                description="Booked nights will show up here."
              />
            ) : (
              <ul className="divide-y divide-line">
                {upcoming.map((b) => (
                  <li key={`${b.reference}-${b.room}`} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{b.reference}</p>
                      <p className="text-sm text-slate-500">
                        Room {b.room} · from {formatDate(b.first)} · {b.nights} {b.nights === 1 ? "night" : "nights"}
                      </p>
                    </div>
                    {b.status && (
                      <Badge variant={b.status === "Confirmed" ? "success" : "warning"}>{b.status}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/moderator/hotel/availability"
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-500"
            >
              <Calendar className="h-4 w-4" /> Open the availability calendar <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>

        {/* ---------- Setup checklist ---------- */}
        <Card>
          <CardHeader>
            <CardTitle>Setup checklist</CardTitle>
            <p className="text-sm text-slate-500">
              {doneCount} of {checklist.length} done
            </p>
          </CardHeader>
          <CardContent>
            <div className="mb-4 h-2 overflow-hidden rounded-full bg-brand-50" aria-hidden="true">
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
            </div>
            <ul className="space-y-2">
              {checklist.map((c) => (
                <li key={c.label} className="flex items-center justify-between gap-3 text-sm">
                  <span className={`flex items-center gap-2 ${c.done ? "text-slate-500" : "font-medium text-ink"}`}>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full ${
                        c.done ? "bg-emerald-100 text-emerald-700" : "border border-line"
                      }`}
                    >
                      {c.done && <Check className="h-3.5 w-3.5" />}
                    </span>
                    {c.label}
                  </span>
                  {!c.done && (
                    <Link href={c.href} className="shrink-0 font-medium text-brand-600 hover:text-brand-500">
                      Fix
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}