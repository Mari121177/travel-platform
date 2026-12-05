"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatCurrency } from "@/lib/utils";
import type { RoomInput } from "../_lib/api";

// Common room types offered as suggestions (any text up to 50 characters is allowed)
const ROOM_TYPES = ["Single", "Double", "Twin", "Triple", "Family", "Suite"];

interface FormState {
  roomNumber: string;
  type: string;
  beds: string;
  maxOccupancy: string;
  pricePerNight: string;
}

export type RoomFieldErrors = Partial<Record<keyof FormState, string>>;

interface Props {
  initial?: Partial<RoomInput>;
  submitLabel: string;
  saving: boolean;
  serverError: string[] | null;
  fieldErrors?: RoomFieldErrors; // errors that come back from the server (e.g. duplicate number)
  onSubmit: (input: RoomInput) => void;
  onCancel?: () => void;
  lockIdentity?: boolean; // edit mode: room number and type can't be changed (backend rule)
}

const toText = (n?: number) => (n === undefined ? "" : String(n));

// Same rules as the backend's CreateRoomDto (UX only; the backend checks again)
function validate(f: FormState): RoomFieldErrors {
  const e: RoomFieldErrors = {};
  if (!f.roomNumber.trim()) e.roomNumber = "Enter a room number, e.g. 102.";
  else if (f.roomNumber.trim().length > 20) e.roomNumber = "Keep it under 20 characters.";
  if (!f.type.trim()) e.type = "Enter the room type, e.g. Double.";
  else if (f.type.trim().length > 50) e.type = "Keep it under 50 characters.";
  const beds = Number(f.beds);
  if (!Number.isInteger(beds) || beds < 1) e.beds = "At least 1 bed (whole number).";
  const occ = Number(f.maxOccupancy);
  if (!Number.isInteger(occ) || occ < 1) e.maxOccupancy = "At least 1 guest (whole number).";
  const price = Number(f.pricePerNight);
  if (f.pricePerNight === "" || Number.isNaN(price) || price <= 0) e.pricePerNight = "Enter a price above 0.";
  return e;
}

// Reusable room form: used by "Add a room" and by the room's edit page
export function RoomForm({
  initial,
  submitLabel,
  saving,
  serverError,
  fieldErrors,
  onSubmit,
  onCancel,
  lockIdentity = false,
}: Props) {
  const [form, setForm] = useState<FormState>({
    roomNumber: initial?.roomNumber ?? "",
    type: initial?.type ?? "",
    beds: toText(initial?.beds),
    maxOccupancy: toText(initial?.maxOccupancy),
    pricePerNight: toText(initial?.pricePerNight),
  });
  const [errors, setErrors] = useState<RoomFieldErrors>({});

  function update(key: keyof FormState, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    onSubmit({
      roomNumber: form.roomNumber.trim(),
      type: form.type.trim(),
      beds: Number(form.beds),
      maxOccupancy: Number(form.maxOccupancy),
      pricePerNight: Number(form.pricePerNight),
    });
  }

  const all = { ...errors, ...fieldErrors };
  const price = Number(form.pricePerNight);

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {serverError && (
        <Alert variant="error" title="Couldn't save the room">
          {serverError.join(" ")}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Room number"
          placeholder="e.g. 102"
          value={form.roomNumber}
          onChange={(e) => update("roomNumber", e.target.value)}
          error={all.roomNumber}
          hint={lockIdentity ? "Can't be changed after the room is created." : "Must be unique in your hotel."}
          disabled={lockIdentity}
        />
        <Input
          label="Room type"
          placeholder="e.g. Double"
          list="room-types"
          autoComplete="off"
          value={form.type}
          onChange={(e) => update("type", e.target.value)}
          error={all.type}
          hint={lockIdentity ? "Can't be changed after the room is created." : undefined}
          disabled={lockIdentity}
        />
        <datalist id="room-types">
          {ROOM_TYPES.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <Input
          label="Beds"
          type="number"
          min={1}
          step={1}
          value={form.beds}
          onChange={(e) => update("beds", e.target.value)}
          error={all.beds}
        />
        <Input
          label="Max guests"
          type="number"
          min={1}
          step={1}
          value={form.maxOccupancy}
          onChange={(e) => update("maxOccupancy", e.target.value)}
          error={all.maxOccupancy}
          hint="Used by search to check that the rooms fit all guests."
        />
        <Input
          label="Price per night"
          type="number"
          min={0.01}
          step="0.01"
          value={form.pricePerNight}
          onChange={(e) => update("pricePerNight", e.target.value)}
          error={all.pricePerNight}
          hint={price > 0 ? `Guests see ${formatCurrency(price)} / night.` : undefined}
        />
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}