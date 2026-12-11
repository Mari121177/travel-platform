import Link from "next/link";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { AlertTriangle, Check, Ticket } from "@/components/ui/icons";
import { buttonClasses } from "@/lib/ui";
import {
  bookingDetailsHref,
  myBookingsHref,
  searchHref,
} from "../_lib/format";
import type { BookingType } from "../_lib/types";

/** Booking is Confirmed or Completed: nothing left to pay. */
export function PaidPanel({
  type,
  bookingId,
  justPaid,
}: {
  type: BookingType;
  bookingId: string;
  justPaid: boolean;
}) {
  const what = type === "flight" ? "flight booking" : "reservation";
  return (
    <Card>
      <CardContent className="flex flex-col items-center px-6 py-10 text-center sm:py-12">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <Check className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-ink">
          {justPaid ? "Payment successful" : "This booking is already paid"}
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          {justPaid
            ? `Your ${what} is confirmed. We also sent you a notification with the details.`
            : `Your ${what} is confirmed, so there is nothing left to pay.`}
        </p>
        <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Link
            href={bookingDetailsHref(type, bookingId)}
            className={buttonClasses("primary", "md")}
          >
            View booking
          </Link>
          <Link
            href={myBookingsHref(type)}
            className={buttonClasses("outline", "md")}
          >
            My {type === "flight" ? "flight bookings" : "reservations"}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

/** The 10-minute hold ran out (FLT-22 / HTL-18). */
export function ExpiredPanel({ type }: { type: BookingType }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center px-6 py-10 text-center sm:py-12">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-ink">The hold has expired</h2>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          The 10-minute hold on this booking ran out before the payment was
          completed, so the {type === "flight" ? "seats were" : "rooms were"}{" "}
          released. Please search again to book.
        </p>
        <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Link href={searchHref(type)} className={buttonClasses("primary", "md")}>
            Search {type === "flight" ? "flights" : "hotels"}
          </Link>
          <Link
            href={myBookingsHref(type)}
            className={buttonClasses("outline", "md")}
          >
            My {type === "flight" ? "flight bookings" : "reservations"}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export function BookingNotFound() {
  return (
    <EmptyState
      icon={<Ticket className="h-6 w-6" />}
      title="Booking not found"
      description="This booking does not exist or it belongs to another account."
      action={
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link href="/flight-bookings" className={buttonClasses("outline", "md")}>
            My flight bookings
          </Link>
          <Link href="/hotel-bookings" className={buttonClasses("outline", "md")}>
            My reservations
          </Link>
        </div>
      }
    />
  );
}
