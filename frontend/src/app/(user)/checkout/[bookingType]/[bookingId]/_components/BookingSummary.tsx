"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Building, Plane } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatCurrency, formatDate } from "@/lib/utils";
import { checkoutApi } from "../_lib/api";
import { localDateTime } from "../_lib/format";
import type {
  BookingType,
  FlightBookingSummary,
  FlightTimes,
  HotelBookingSummary,
} from "../_lib/types";

export interface BookingSummaryProps {
  type: BookingType;
  bookingId: string;
  totalPrice: number;
  currency: string;
  /** Change it to load the summary again (e.g. to show the new reference). */
  refreshKey?: number;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  );
}

function guestsLabel(adults: number, children: number): string {
  const parts = [`${adults} adult${adults === 1 ? "" : "s"}`];
  if (children > 0) parts.push(`${children} child${children === 1 ? "" : "ren"}`);
  return parts.join(", ");
}

export function BookingSummary({
  type,
  bookingId,
  totalPrice,
  currency,
  refreshKey = 0,
}: BookingSummaryProps) {
  const [flight, setFlight] = useState<FlightBookingSummary | null>(null);
  const [times, setTimes] = useState<FlightTimes | null>(null);
  const [hotel, setHotel] = useState<HotelBookingSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);

    async function load() {
      try {
        if (type === "flight") {
          const booking = await checkoutApi.flightBooking(
            bookingId,
            controller.signal,
          );
          setFlight(booking);
          // Local times are extra detail; the summary works without them.
          checkoutApi
            .flightTimes(booking.flightId, controller.signal)
            .then(setTimes)
            .catch(() => undefined);
        } else {
          setHotel(await checkoutApi.hotelBooking(bookingId, controller.signal));
        }
      } catch {
        // The summary is extra information: the total below still shows.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [type, bookingId, refreshKey]);

  const reference = type === "flight" ? flight?.reference : hotel?.reference;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {type === "flight" ? (
            <Plane className="h-4 w-4 text-brand-600" />
          ) : (
            <Building className="h-4 w-4 text-brand-600" />
          )}
          Booking summary
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3" aria-hidden="true">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : (
          <dl className="space-y-3">
            {flight && (
              <>
                <p className="text-sm font-semibold text-ink">
                  {[flight.airlineName, flight.flightNumber]
                    .filter(Boolean)
                    .join(" · ") || "Flight"}
                </p>
                <Row
                  label="Route"
                  value={`${flight.origin ?? "—"} → ${flight.destination ?? "—"}`}
                />
                {times && (
                  <>
                    <Row
                      label="Departs (local time)"
                      value={localDateTime(times.departureLocal)}
                    />
                    <Row
                      label="Arrives (local time)"
                      value={localDateTime(times.arrivalLocal)}
                    />
                  </>
                )}
                {flight.returnFlightId && (
                  <Row label="Trip" value="Round trip" />
                )}
                <Row label="Cabin" value={flight.cabinClass} />
                <Row
                  label="Passengers"
                  value={
                    <ul className="space-y-0.5">
                      {flight.passengers.map((passenger, index) => (
                        <li key={index}>
                          {passenger.fullName}{" "}
                          <span className="font-normal text-slate-500">
                            ({passenger.type})
                          </span>
                        </li>
                      ))}
                    </ul>
                  }
                />
                <Row
                  label="Fare"
                  value={formatCurrency(flight.baseFare, currency)}
                />
                {flight.baggageFee > 0 && (
                  <Row
                    label="Extra baggage"
                    value={formatCurrency(flight.baggageFee, currency)}
                  />
                )}
              </>
            )}

            {hotel && (
              <>
                <p className="text-sm font-semibold text-ink">
                  {hotel.hotelName}
                </p>
                <Row label="Check-in" value={formatDate(hotel.checkIn)} />
                <Row label="Check-out" value={formatDate(hotel.checkOut)} />
                <Row
                  label="Nights"
                  value={hotel.nights}
                />
                <Row
                  label={hotel.rooms.length === 1 ? "Room" : "Rooms"}
                  value={
                    <ul className="space-y-0.5">
                      {hotel.rooms.map((room, index) => (
                        <li key={index}>
                          {room.roomType} {room.roomNumber}{" "}
                          <span className="font-normal text-slate-500">
                            ({guestsLabel(room.adults, room.childrenAges.length)})
                          </span>
                        </li>
                      ))}
                    </ul>
                  }
                />
              </>
            )}

            {reference && <Row label="Reference" value={reference} />}

            <div className="flex items-center justify-between border-t border-line pt-3">
              <dt className="text-sm font-semibold text-ink">Total</dt>
              <dd className="text-lg font-bold text-brand-700">
                {formatCurrency(totalPrice, currency)}
              </dd>
            </div>
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
