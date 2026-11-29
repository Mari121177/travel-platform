"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api/client";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { formatStayDate, plural } from "@/lib/hotel-bookings/format";
import {
  parseBookingParams,
  type BookingParams,
} from "@/lib/hotel-bookings/params";
import type {
  AvailableRoom,
  AvailableRoomsResponse,
  HotelBooking,
  HotelSummary,
} from "@/lib/hotel-bookings/types";
import { useRemote } from "@/lib/hotel-bookings/useRemote";
import { buttonClasses } from "@/lib/ui";
import { formatCurrency } from "@/lib/utils";
import { CancellationPolicy } from "./CancellationPolicy";

export interface NewBookingFormProps {
  hotelId?: string;
  roomIds?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
}

/** Entry point: validates the link, then loads the rooms and the hotel. */
export function NewBookingForm({ hotelId, roomIds, checkIn, checkOut, guests }: NewBookingFormProps) {
  const parsed = useMemo(
    () => parseBookingParams({ hotelId, roomIds, checkIn, checkOut, guests }),
    [hotelId, roomIds, checkIn, checkOut, guests],
  );

  if (!parsed.ok) {
    return (
      <ErrorState
        title="This booking link is not valid"
        messages={parsed.errors}
        action={
          <Link href="/hotels" className={buttonClasses("primary", "md")}>
            Search hotels
          </Link>
        }
      />
    );
  }
  return <BookingFlow params={parsed.value} />;
}

function BookingFlow({ params }: { params: BookingParams }) {
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [availability, hotel] = await Promise.all([
        api.get<AvailableRoomsResponse>(`/hotels/${params.hotelId}/rooms/available`, {
          query: { checkIn: params.checkIn, checkOut: params.checkOut },
          signal,
        }),
        api.get<HotelSummary>(`/hotels/${params.hotelId}`, { signal }),
      ]);
      return { availability, hotel };
    },
    [params],
  );
  const { state, reload } = useRemote(load);

  const backToHotel = (
    <Link href={`/hotels/${params.hotelId}`} className={buttonClasses("outline", "md")}>
      Back to the hotel
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]" aria-busy="true">
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <CardSkeleton />
      </div>
    );
  }

  if (state.status === "error") {
    const notFound = state.error instanceof ApiError && state.error.isNotFound;
    return (
      <ErrorState
        title={notFound ? "This hotel is not available" : undefined}
        messages={getErrorMessages(state.error)}
        onRetry={notFound ? undefined : reload}
        action={backToHotel}
      />
    );
  }

  return (
    <BookingEditor
      params={params}
      availability={state.data.availability}
      hotel={state.data.hotel}
      backToHotel={backToHotel}
    />
  );
}

// ---------------- editor ----------------

interface RoomGuests {
  adults: number;
  childrenAges: number[];
}

interface Validation {
  general: string[];
  byRoom: Record<string, string[]>;
  valid: boolean;
}

const MAX_CHILD_AGE = 17;
const DEFAULT_CHILD_AGE = 5;
const MAX_CHILDREN_PER_ROOM = 10; // the backend accepts at most 10 child ages per room
const AGE_OPTIONS = Array.from({ length: MAX_CHILD_AGE + 1 }, (_, age) => age);

/** Every room starts with one adult; the optional guests count from the link is spread over the rooms. */
function initialGuests(rooms: AvailableRoom[], guests: number | null): Record<string, RoomGuests> {
  const result: Record<string, RoomGuests> = {};
  for (const room of rooms) result[room.roomId] = { adults: 1, childrenAges: [] };
  let extra = guests ? guests - rooms.length : 0;
  let progressed = true;
  while (extra > 0 && progressed) {
    progressed = false;
    for (const room of rooms) {
      if (extra <= 0) break;
      const current = result[room.roomId];
      if (current.adults + current.childrenAges.length < room.maxOccupancy) {
        current.adults += 1;
        extra -= 1;
        progressed = true;
      }
    }
  }
  return result;
}

/** Mirrors the backend rules (HTL-16); the backend stays authoritative. */
function validateGuests(rooms: AvailableRoom[], guests: Record<string, RoomGuests>): Validation {
  const general: string[] = [];
  const byRoom: Record<string, string[]> = {};
  let adults = 0;
  for (const room of rooms) {
    const current = guests[room.roomId];
    if (!current) continue;
    adults += current.adults;
    const headcount = current.adults + current.childrenAges.length;
    const errors: string[] = [];
    if (headcount < 1) errors.push("Add at least one guest to this room.");
    if (headcount > room.maxOccupancy) {
      errors.push(`This room allows at most ${plural(room.maxOccupancy, "guest")}.`);
    }
    if (current.childrenAges.length > MAX_CHILDREN_PER_ROOM) {
      errors.push(`At most ${MAX_CHILDREN_PER_ROOM} children per room.`);
    }
    if (errors.length > 0) byRoom[room.roomId] = errors;
  }
  if (adults < 1) general.push("At least one adult is required for the reservation.");
  return {
    general,
    byRoom,
    valid: general.length === 0 && Object.keys(byRoom).length === 0,
  };
}

/**
 * Whole-number field that keeps its own text, so it can be empty while typing and never shows
 * a leading zero ("03"). The parent only receives the parsed number (empty counts as 0).
 */
function AdultsField({ value, onChange }: { value: number; onChange: (adults: number) => void }) {
  const [text, setText] = useState(String(value));
  return (
    <Input
      label="Adults"
      inputMode="numeric"
      autoComplete="off"
      value={text}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 2);
        setText(digits);
        onChange(digits === "" ? 0 : Number.parseInt(digits, 10));
      }}
      onBlur={() => setText(String(value))}
    />
  );
}

interface BookingEditorProps {
  params: BookingParams;
  availability: AvailableRoomsResponse;
  hotel: HotelSummary;
  backToHotel: ReactNode;
}

function BookingEditor({ params, availability, hotel, backToHotel }: BookingEditorProps) {
  const router = useRouter();

  // Only the rooms from the link that are still free for the whole stay (the link order is kept).
  const rooms = useMemo(() => {
    const byId = new Map(availability.rooms.map((room) => [room.roomId.toLowerCase(), room]));
    return params.roomIds
      .map((id) => byId.get(id))
      .filter((room): room is AvailableRoom => room !== undefined);
  }, [availability.rooms, params.roomIds]);
  const unavailable = params.roomIds.length - rooms.length;

  const [guests, setGuests] = useState<Record<string, RoomGuests>>(() =>
    initialGuests(rooms, params.guests),
  );
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<{ status: number; messages: string[] } | null>(null);

  const validation = useMemo(() => validateGuests(rooms, guests), [rooms, guests]);
  const estimatedTotal = rooms.reduce((sum, room) => sum + room.totalPrice, 0);

  function change(roomId: string, update: (current: RoomGuests) => RoomGuests) {
    setGuests((all) => ({
      ...all,
      [roomId]: update(all[roomId] ?? { adults: 1, childrenAges: [] }),
    }));
  }

  async function handleSubmit() {
    setSubmitted(true);
    setServerError(null);
    if (!validation.valid) return;
    setSubmitting(true);
    try {
      const booking = await api.post<HotelBooking>("/hotel-bookings", {
        hotelId: params.hotelId,
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        rooms: rooms.map((room) => ({
          roomId: room.roomId,
          adults: guests[room.roomId].adults,
          childrenAges: guests[room.roomId].childrenAges,
        })),
      });
      // The details page shows the hold countdown and the link to payment.
      router.push(`/hotel-bookings/${booking._id}?held=1`);
    } catch (error) {
      setServerError({
        status: error instanceof ApiError ? error.status : 0,
        messages: getErrorMessages(error),
      });
      setSubmitting(false);
    }
  }

  if (rooms.length === 0) {
    return (
      <ErrorState
        title="These rooms are no longer available"
        message="None of the rooms you picked is free for the whole stay any more. Choose your rooms again."
        action={backToHotel}
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        {unavailable > 0 && (
          <Alert variant="warning" title="Some rooms are no longer available">
            {plural(unavailable, "room")} from your selection {unavailable === 1 ? "is" : "are"} no
            longer free for these dates and {unavailable === 1 ? "was" : "were"} removed. You can
            continue with the rooms below or go back and choose again.
          </Alert>
        )}

        {rooms.map((room) => {
          const current = guests[room.roomId] ?? { adults: 1, childrenAges: [] };
          const headcount = current.adults + current.childrenAges.length;
          const errors = submitted ? (validation.byRoom[room.roomId] ?? []) : [];
          return (
            <Card key={room.roomId}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>
                      Room {room.roomNumber} · {room.type}
                    </CardTitle>
                    <p className="text-sm text-slate-500">
                      {plural(room.beds, "bed")} · up to {plural(room.maxOccupancy, "guest")}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold text-ink">{formatCurrency(room.totalPrice)}</p>
                    <p className="text-slate-500">
                      {formatCurrency(room.pricePerNight)} x {plural(availability.nights, "night")}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <div className="space-y-4 px-5 py-4 sm:px-6">
                <AdultsField
                  value={current.adults}
                  onChange={(adults) => change(room.roomId, (c) => ({ ...c, adults }))}
                />

                {current.childrenAges.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {current.childrenAges.map((age, index) => (
                      <div key={index} className="flex items-end gap-2">
                        <Select
                          label={`Child ${index + 1} age`}
                          value={String(age)}
                          onChange={(event) => {
                            const value = Number.parseInt(event.target.value, 10);
                            change(room.roomId, (c) => ({
                              ...c,
                              childrenAges: c.childrenAges.map((a, i) => (i === index ? value : a)),
                            }));
                          }}
                        >
                          {AGE_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option === 0 ? "Under 1 year" : plural(option, "year")}
                            </option>
                          ))}
                        </Select>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove child ${index + 1}`}
                          onClick={() =>
                            change(room.roomId, (c) => ({
                              ...c,
                              childrenAges: c.childrenAges.filter((_, i) => i !== index),
                            }))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={
                      headcount >= room.maxOccupancy ||
                      current.childrenAges.length >= MAX_CHILDREN_PER_ROOM
                    }
                    onClick={() =>
                      change(room.roomId, (c) => ({
                        ...c,
                        childrenAges: [...c.childrenAges, DEFAULT_CHILD_AGE],
                      }))
                    }
                  >
                    Add a child (0-17)
                  </Button>
                  <p className="text-sm text-slate-500">
                    {headcount} of {room.maxOccupancy} guests
                    {current.childrenAges.length >= MAX_CHILDREN_PER_ROOM
                      ? ` · up to ${MAX_CHILDREN_PER_ROOM} children per room`
                      : ""}
                  </p>
                </div>

                {errors.map((message) => (
                  <p key={message} role="alert" className="text-sm text-red-600">
                    {message}
                  </p>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      <aside className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{hotel.name}</CardTitle>
            {hotel.address && <p className="text-sm text-slate-500">{hotel.address}</p>}
          </CardHeader>
          <div className="space-y-4 px-5 py-4 sm:px-6">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Check-in</dt>
                <dd className="text-right text-ink">
                  {formatStayDate(params.checkIn)}
                  {hotel.checkInTime ? ` from ${hotel.checkInTime}` : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Check-out</dt>
                <dd className="text-right text-ink">
                  {formatStayDate(params.checkOut)}
                  {hotel.checkOutTime ? ` by ${hotel.checkOutTime}` : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Length of stay</dt>
                <dd className="text-ink">{plural(availability.nights, "night")}</dd>
              </div>
            </dl>

            <ul className="space-y-1 border-t border-line pt-3 text-sm">
              {rooms.map((room) => (
                <li key={room.roomId} className="flex justify-between gap-2">
                  <span className="text-slate-600">Room {room.roomNumber}</span>
                  <span className="text-ink">{formatCurrency(room.totalPrice)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <span className="text-sm font-semibold text-ink">Total</span>
              <span className="text-lg font-semibold text-ink">{formatCurrency(estimatedTotal)}</span>
            </div>
            <p className="text-xs text-slate-500">
              The final price is confirmed by the server when you reserve.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cancellation policy</CardTitle>
          </CardHeader>
          <div className="px-5 py-4 sm:px-6">
            <CancellationPolicy tiers={hotel.cancellationTiers} />
          </div>
        </Card>

        {submitted && validation.general.length > 0 && (
          <Alert variant="error">
            {validation.general.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </Alert>
        )}

        {serverError && (
          <Alert
            variant="error"
            title={
              serverError.status === 409
                ? "These rooms are no longer available"
                : "We could not reserve the rooms"
            }
          >
            {serverError.messages.map((message) => (
              <p key={message}>{message}</p>
            ))}
            {serverError.status === 409 && <div className="mt-3">{backToHotel}</div>}
          </Alert>
        )}

        <Button fullWidth size="lg" loading={submitting} onClick={handleSubmit}>
          Reserve and hold for 10 minutes
        </Button>
        <p className="text-center text-xs text-slate-500">
          The rooms are held while you pay. If the payment is not completed in time, they are released.
        </p>
      </aside>
    </div>
  );
}
