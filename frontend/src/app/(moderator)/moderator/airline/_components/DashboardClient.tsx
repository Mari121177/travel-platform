"use client";

import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Check, Plane } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/Skeleton";
import { assetUrl } from "@/lib/api/client";
import { buttonClasses } from "@/lib/ui";
import { initials } from "@/lib/utils";
import { listFlights, type Airline } from "../_lib/api";
import { formatLocal, routeLabel } from "../_lib/format";
import { useAsync } from "../_lib/useAsync";
import { WithAirline } from "./WithAirline";

export function DashboardClient() {
  return (
    <WithAirline>
      {({ airline, airlineId }) => (
        <Dashboard airline={airline} airlineId={airlineId} />
      )}
    </WithAirline>
  );
}

function Dashboard({ airline, airlineId }: { airline: Airline; airlineId: string }) {
  const upcoming = useAsync(
    () => listFlights(airlineId, { page: 1, status: "Scheduled", order: "asc" }),
    [airlineId],
  );
  const counts = upcoming.data?.counts;

  const checklist = [
    { done: Boolean(airline.logoUrl), label: "Airline logo uploaded", href: "/moderator/airline/profile" },
    {
      done: airline.extraBagPrice !== undefined && airline.extraBagPrice !== null,
      label: "Extra baggage policy set",
      href: "/moderator/airline/policies",
    },
    {
      done: airline.cancellationTiers.length > 0,
      label: "Cancellation policy set",
      href: "/moderator/airline/policies",
    },
    {
      done: (counts?.Scheduled ?? 0) > 0,
      label: "At least one scheduled flight",
      href: "/moderator/airline/flights/new",
    },
  ];

  return (
    <div className="space-y-6">
      {!airline.isActive && (
        <Alert variant="warning" title="Your airline is deactivated">
          It is hidden from search and cannot be booked. Existing confirmed
          bookings stay valid. You cannot create new flights until an
          administrator reactivates the airline.
        </Alert>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 pt-6">
          {airline.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={assetUrl(airline.logoUrl)}
              alt={`${airline.name} logo`}
              className="h-16 w-16 rounded-xl border border-slate-200 bg-white object-contain"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-brand-50 text-lg font-bold text-brand-700">
              {initials(airline.name)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl font-semibold text-slate-900">{airline.name}</h2>
              <Badge variant="brand">{airline.code}</Badge>
              <Badge variant={airline.isActive ? "success" : "warning"}>
                {airline.isActive ? "Active" : "Deactivated"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Manage your profile, policies, flights and cabins.
            </p>
          </div>
          <Link href="/moderator/airline/profile" className={buttonClasses("outline", "md")}>
            Edit profile
          </Link>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        {(["Scheduled", "Departed", "Cancelled"] as const).map((status) => (
          <Card key={status}>
            <CardContent className="pt-6">
              <p className="text-sm font-medium text-slate-500">{status} flights</p>
              {upcoming.loading && !counts ? (
                <Skeleton className="mt-2 h-8 w-12" />
              ) : (
                <p className="mt-1 text-3xl font-bold text-slate-900">{counts?.[status] ?? 0}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Setup checklist</CardTitle>
            <CardDescription>Passengers can only book once these are in place.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm text-slate-700">
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full ${
                        item.done ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {item.done && <Check className="h-3 w-3" />}
                    </span>
                    {item.label}
                  </span>
                  {!item.done && (
                    <Link href={item.href} className="text-sm font-semibold text-brand-700 hover:underline">
                      Set up
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Next departures</CardTitle>
            <CardDescription>Local times at each airport.</CardDescription>
          </CardHeader>
          <CardContent>
            {upcoming.loading && !upcoming.data ? (
              <Skeleton className="h-20 w-full" />
            ) : upcoming.data && upcoming.data.items.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {upcoming.data.items.slice(0, 5).map((flight) => (
                  <li key={flight._id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Plane className="h-4 w-4 text-brand-600" />
                        {flight.flightNumber} · {routeLabel(flight)}
                      </p>
                      <p className="text-xs text-slate-500">{formatLocal(flight.departureLocal)}</p>
                    </div>
                    <Link
                      href={`/moderator/airline/flights/${flight._id}`}
                      className="text-sm font-semibold text-brand-700 hover:underline"
                    >
                      Open
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                {upcoming.error
                  ? "Flights could not be loaded right now."
                  : "No scheduled flights yet."}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <Link href="/moderator/airline/flights" className={buttonClasses("outline", "sm")}>
                All flights
              </Link>
              {airline.isActive && (
                <Link href="/moderator/airline/flights/new" className={buttonClasses("primary", "sm")}>
                  Create flight
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
