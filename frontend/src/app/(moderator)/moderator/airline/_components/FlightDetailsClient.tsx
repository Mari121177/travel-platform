"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Plane, Plus } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { Textarea } from "@/components/ui/Textarea";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { formatCurrency } from "@/lib/utils";
import { cancelFlight, createCabin, getFlight, updateCabin, type ManagedCabin, type ManagedFlight } from "../_lib/api";
import { emptyCabin, toCabinInput, unusedClasses, validateCabin, type CabinDraft, type CabinErrors } from "../_lib/cabins";
import { formatLocal, routeLabel, STATUS_VARIANT } from "../_lib/format";
import { useAsync } from "../_lib/useAsync";
import { CabinFields } from "./CabinFields";
import { WithAirline } from "./WithAirline";

export function FlightDetailsClient({ flightId }: { flightId: string }) {
  return (
    <WithAirline>
      {({ airlineId }) => <FlightDetails airlineId={airlineId} flightId={flightId} />}
    </WithAirline>
  );
}

function FlightDetails({ airlineId, flightId }: { airlineId: string; flightId: string }) {
  const query = useAsync(() => getFlight(airlineId, flightId), [airlineId, flightId]);
  const flight = query.data;
  const [notice, setNotice] = useState<{ variant: "success" | "error"; lines: string[] } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedCabin | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  if (query.loading && !flight) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!flight) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <EmptyState
          icon={<Plane className="h-6 w-6" />}
          title="Flight not found"
          description="This flight does not exist or belongs to another airline."
          action={
            <Link href="/moderator/airline/flights" className={buttonClasses("primary", "md")}>
              Back to flights
            </Link>
          }
        />
      );
    }
    return (
      <ErrorState
        title="We could not load this flight"
        messages={getErrorMessages(query.error)}
        onRetry={query.reload}
      />
    );
  }

  const scheduled = flight.status === "Scheduled";
  const canAddCabin = scheduled && unusedClasses(flight.cabins.map((cabin) => cabin.cabinClass)).length > 0;

  async function confirmCancel(current: ManagedFlight) {
    setCancelling(true);
    try {
      const result = await cancelFlight(current._id, reason);
      setNotice({
        variant: "success",
        lines: [
          `Flight ${current.flightNumber} was cancelled. ${result.bookings?.cancelled ?? 0} confirmed booking(s) were cancelled with a full refund and ${result.bookings?.expired ?? 0} pending hold(s) were released.`,
        ],
      });
      query.reload();
    } catch (error) {
      setNotice({ variant: "error", lines: getErrorMessages(error) });
    } finally {
      setCancelling(false);
      setCancelOpen(false);
      setReason("");
    }
  }

  return (
    <div className="space-y-6">
      {notice && (
        <Alert variant={notice.variant} onDismiss={() => setNotice(null)}>
          {notice.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Alert>
      )}
      {flight.status === "Cancelled" && (
        <Alert variant="warning" title="This flight was cancelled">
          {flight.cancelReason ? `Reason: ${flight.cancelReason}` : "No reason was given."}
        </Alert>
      )}
      {flight.status === "Departed" && (
        <Alert variant="info" title="This flight has departed">
          It is read-only. Flights that have departed cannot be edited or cancelled.
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold text-slate-900">{flight.flightNumber}</h2>
                <Badge variant={STATUS_VARIANT[flight.status]}>{flight.status}</Badge>
              </div>
              <p className="mt-1 text-slate-600">{routeLabel(flight)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/moderator/airline/flights/${flight._id}/bookings`} className={buttonClasses("outline", "md")}>
                Bookings and passengers
              </Link>
              {scheduled && (
                <>
                  <Link href={`/moderator/airline/flights/${flight._id}/edit`} className={buttonClasses("outline", "md")}>
                    Edit schedule
                  </Link>
                  <Button variant="danger" onClick={() => setCancelOpen(true)}>
                    Cancel flight
                  </Button>
                </>
              )}
            </div>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Departure</dt>
              <dd className="mt-1 text-base font-semibold text-slate-900">
                {flight.departureAirport} · {formatLocal(flight.departureLocal)}
              </dd>
              <dd className="text-xs text-slate-500">{flight.departureTimeZone ?? ""}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Arrival</dt>
              <dd className="mt-1 text-base font-semibold text-slate-900">
                {flight.arrivalAirport} · {formatLocal(flight.arrivalLocal)}
              </dd>
              <dd className="text-xs text-slate-500">{flight.arrivalTimeZone ?? ""}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Cabins</CardTitle>
              <CardDescription>
                You can change the price and the number of seats. Seats cannot go below
                the seats already booked or held.
              </CardDescription>
            </div>
            {canAddCabin && (
              <Button variant="outline" size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4" />
                Add cabin
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {flight.cabins.length === 0 ? (
            <EmptyState
              title="No cabins yet"
              description="Passengers cannot book this flight until it has at least one cabin."
              action={
                scheduled ? (
                  <Button onClick={() => setAddOpen(true)}>Add cabin</Button>
                ) : undefined
              }
            />
          ) : (
            <Table>
              <THead>
                <Tr>
                  <Th>Cabin</Th>
                  <Th>Seats</Th>
                  <Th>Booked</Th>
                  <Th>Held</Th>
                  <Th>Available</Th>
                  <Th>Price</Th>
                  <Th>Free bags</Th>
                  <Th>Max kg / bag</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </Tr>
              </THead>
              <TBody>
                {flight.cabins.map((cabin) => (
                  <Tr key={cabin._id}>
                    <Td className="font-semibold text-slate-900">{cabin.cabinClass}</Td>
                    <Td>{cabin.totalSeats}</Td>
                    <Td>{cabin.bookedSeats}</Td>
                    <Td>{cabin.heldSeats}</Td>
                    <Td>{cabin.availableSeats}</Td>
                    <Td>{formatCurrency(cabin.price)}</Td>
                    <Td>{cabin.freeBags}</Td>
                    <Td>{cabin.maxBagWeightKg}</Td>
                    <Td>
                      {scheduled && (
                        <div className="flex justify-end">
                          <Button variant="outline" size="sm" onClick={() => setEditing(cabin)}>
                            Edit
                          </Button>
                        </div>
                      )}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {addOpen && (
        <AddCabinModal
          flightId={flight._id}
          usedClasses={flight.cabins.map((cabin) => cabin.cabinClass)}
          onClose={() => setAddOpen(false)}
          onAdded={() => {
            setAddOpen(false);
            setNotice({ variant: "success", lines: ["Cabin added."] });
            query.reload();
          }}
        />
      )}
      {editing && (
        <EditCabinModal
          flightId={flight._id}
          cabin={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice({ variant: "success", lines: ["Cabin updated."] });
            query.reload();
          }}
        />
      )}

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => {
          setCancelOpen(false);
          setReason("");
        }}
        onConfirm={() => void confirmCancel(flight)}
        loading={cancelling}
        title={`Cancel flight ${flight.flightNumber}?`}
        description="All confirmed bookings on this flight will be cancelled with a full refund, pending seat holds will be released and passengers will be notified. This cannot be undone."
        confirmLabel="Cancel flight"
      >
        <Textarea
          id="cancel-reason"
          label="Reason (optional)"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          rows={3}
        />
      </ConfirmDialog>
    </div>
  );
}

function AddCabinModal({
  flightId,
  usedClasses,
  onClose,
  onAdded,
}: {
  flightId: string;
  usedClasses: ManagedCabin["cabinClass"][];
  onClose: () => void;
  onAdded: () => void;
}) {
  const free = unusedClasses(usedClasses);
  const [draft, setDraft] = useState<CabinDraft>(emptyCabin(free[0]));
  const [errors, setErrors] = useState<CabinErrors>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function onSave() {
    const found = validateCabin(draft);
    setErrors(found);
    setMessages([]);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await createCabin(flightId, toCabinInput(draft));
      onAdded();
    } catch (error) {
      setMessages(getErrorMessages(error));
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title="Add a cabin"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void onSave()} loading={saving}>
            Add cabin
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {messages.length > 0 && (
          <Alert variant="error">
            {messages.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </Alert>
        )}
        <CabinFields idPrefix="add-cabin" value={draft} onChange={setDraft} errors={errors} classOptions={free} />
      </div>
    </Modal>
  );
}

function EditCabinModal({
  flightId,
  cabin,
  onClose,
  onSaved,
}: {
  flightId: string;
  cabin: ManagedCabin;
  onClose: () => void;
  onSaved: () => void;
}) {
  const taken = cabin.bookedSeats + cabin.heldSeats;
  const [price, setPrice] = useState(String(cabin.price));
  const [seats, setSeats] = useState(String(cabin.totalSeats));
  const [errors, setErrors] = useState<{ price?: string; seats?: string }>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function onSave() {
    const found: { price?: string; seats?: string } = {};
    const priceNumber = Number(price);
    if (price.trim() === "" || !Number.isFinite(priceNumber) || priceNumber <= 0) {
      found.price = "Price must be greater than 0";
    }
    if (!/^\d+$/.test(seats.trim()) || Number(seats) < 1) {
      found.seats = "Enter a whole number of seats, at least 1";
    } else if (Number(seats) < taken) {
      found.seats = `Seats cannot be below the ${taken} already booked or held`;
    }
    setErrors(found);
    setMessages([]);
    if (Object.keys(found).length > 0) return;

    const body: { price?: number; totalSeats?: number } = {};
    if (priceNumber !== cabin.price) body.price = priceNumber;
    if (Number(seats) !== cabin.totalSeats) body.totalSeats = Number(seats);
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await updateCabin(flightId, cabin._id, body);
      onSaved();
    } catch (error) {
      setMessages(getErrorMessages(error));
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${cabin.cabinClass} cabin`}
      description="Only the price and the number of seats can be changed. Existing bookings keep the price they were made at."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void onSave()} loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {messages.length > 0 && (
          <Alert variant="error">
            {messages.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="edit-cabin-price"
            label="Price per person"
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            error={errors.price}
          />
          <Input
            id="edit-cabin-seats"
            label="Seats"
            type="number"
            min={Math.max(1, taken)}
            step={1}
            inputMode="numeric"
            value={seats}
            onChange={(event) => setSeats(event.target.value)}
            hint={taken > 0 ? `${taken} seat(s) already booked or held` : undefined}
            error={errors.seats}
          />
        </div>
        <p className="helper-text">
          Free bags: {cabin.freeBags} · Max {cabin.maxBagWeightKg} kg per bag (cannot be changed).
        </p>
      </div>
    </Modal>
  );
}
