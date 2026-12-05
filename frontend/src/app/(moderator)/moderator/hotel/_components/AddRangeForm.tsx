"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { getErrorMessages } from "@/lib/api/errors";
import { addRoomRange, formatNight, todayIso, type RangeKind, type RoomAvailability } from "../_lib/api";

interface Props {
  hotelId: string;
  rooms: RoomAvailability[];
  onAdded: () => void; // reload the calendar (or the room's ranges)
}

type Errors = { roomId?: string; start?: string; end?: string };

// HTL-04 (open dates) and HTL-06 (block dates) for one room
export function AddRangeForm({ hotelId, rooms, onAdded }: Props) {
  const [roomId, setRoomId] = useState(rooms[0]?.roomId ?? "");
  const [kind, setKind] = useState<RangeKind>("available");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string[] | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function validate(): boolean {
    const e: Errors = {};
    if (!roomId) e.roomId = "Choose a room.";
    if (!start) e.start = "Choose the first night.";
    else if (start < todayIso()) e.start = "The first night can't be in the past.";
    if (!end) e.end = "Choose the last night.";
    else if (start && end < start) e.end = "The last night must be on or after the first night.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(null);
    if (!validate()) return;
    setSaving(true);
    setSaveError(null);
    try {
      await addRoomRange(hotelId, roomId, { kind, start, end });
      const room = rooms.find((r) => r.roomId === roomId)?.roomNumber ?? "";
      setSaved(
        `Room ${room}: ${formatNight(start)} – ${formatNight(end)} is now ${
          kind === "available" ? "open for booking" : "blocked"
        }.`,
      );
      setStart("");
      setEnd("");
      onAdded();
    } catch (err) {
      // e.g. 409: overlaps another range, or the nights already have reservations
      setSaveError(getErrorMessages(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate>
        <CardHeader>
          <CardTitle>Open or block dates</CardTitle>
          <CardDescription>
            Open dates make a room bookable. Blocked dates close it (for example for maintenance); nights that guests
            already reserved can&apos;t be blocked.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {saved && (
            <Alert variant="success" onDismiss={() => setSaved(null)}>
              {saved}
            </Alert>
          )}
          {saveError && (
            <Alert variant="error" title="Couldn't save these dates" onDismiss={() => setSaveError(null)}>
              {saveError.join(" ")}
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Select label="Room" value={roomId} onChange={(e) => setRoomId(e.target.value)} error={errors.roomId}>
              {rooms.map((r) => (
                <option key={r.roomId} value={r.roomId}>
                  {r.roomNumber} · {r.type}
                  {r.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </Select>
            <Select label="Type" value={kind} onChange={(e) => setKind(e.target.value as RangeKind)}>
              <option value="available">Open for booking</option>
              <option value="blocked">Block (closed)</option>
            </Select>
            <Input
              label="First night"
              type="date"
              min={todayIso()}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              error={errors.start}
            />
            <Input
              label="Last night"
              type="date"
              min={start || todayIso()}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              error={errors.end}
              hint="Included: the room is open or blocked on this night too."
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              {kind === "available" ? "Open these dates" : "Block these dates"}
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            To change or remove a range, open the room from the Rooms page.
          </p>
        </CardContent>
      </form>
    </Card>
  );
}