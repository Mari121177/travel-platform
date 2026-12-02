"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { getErrorMessages } from "@/lib/api/errors";
import {
  formatNight,
  nightsIn,
  removeRoomRange,
  todayIso,
  updateRoomRange,
  type RangeKind,
  type Room,
  type StoredRange,
} from "../_lib/api";

interface Props {
  hotelId: string;
  room: Room;
  onChanged: (room: Room) => void; // the backend returns the room with its new ranges
}

const LABEL: Record<RangeKind, string> = { available: "Open for booking", blocked: "Blocked" };

// HTL-05, HTL-06: change or remove the open and blocked date ranges of one room
export function RoomRanges({ hotelId, room, onChanged }: Props) {
  const today = todayIso();

  // Editing one range at a time, in place
  const [editing, setEditing] = useState<string | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [editError, setEditError] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  // Removing asks to confirm first
  const [toRemove, setToRemove] = useState<{ kind: RangeKind; range: StoredRange } | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function startEdit(range: StoredRange) {
    setEditing(range._id);
    setStart(range.start);
    setEnd(range.end);
    setEditError(null);
    setNotice(null);
  }

  async function saveEdit(range: StoredRange) {
    if (!start || !end) return setEditError(["Choose both the first and the last night."]);
    if (end < start) return setEditError(["The last night must be on or after the first night."]);
    if (end < today) return setEditError(["These dates are in the past."]);
    setSaving(true);
    setEditError(null);
    try {
      onChanged(await updateRoomRange(hotelId, room._id, range._id, { start, end }));
      setEditing(null);
      setNotice(`Changed to ${formatNight(start)} – ${formatNight(end)}.`);
    } catch (err) {
      // 409: overlaps another range, or reserved nights would be closed or blocked
      setEditError(getErrorMessages(err));
    } finally {
      setSaving(false);
    }
  }

  async function confirmRemove() {
    if (!toRemove) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      onChanged(await removeRoomRange(hotelId, room._id, toRemove.range._id));
      setNotice(
        `Removed ${formatNight(toRemove.range.start)} – ${formatNight(toRemove.range.end)} (${LABEL[toRemove.kind].toLowerCase()}).`,
      );
      setToRemove(null);
    } catch (err) {
      // 409: an open range with Confirmed reservations must stay
      setRemoveError(getErrorMessages(err));
    } finally {
      setRemoving(false);
    }
  }

  function renderList(kind: RangeKind, ranges: StoredRange[]) {
    const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-ink">
          {LABEL[kind]} <span className="font-normal text-slate-500">({sorted.length})</span>
        </h3>
        {sorted.length === 0 ? (
          <p className="text-sm text-slate-500">
            {kind === "available" ? "No open dates: guests can't book this room yet." : "No blocked dates."}
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {sorted.map((range) => {
              const past = range.end < today;
              const isEditing = editing === range._id;
              return (
                <li key={range._id} className="space-y-3 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">
                        {formatNight(range.start)} – {formatNight(range.end)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {nightsIn(range.start, range.end)} nights {past && <Badge variant="neutral">Past</Badge>}
                      </p>
                    </div>
                    {!isEditing && (
                      <div className="flex gap-2">
                        {/* The backend doesn't allow moving a range that is entirely in the past */}
                        {!past && (
                          <Button size="sm" variant="outline" onClick={() => startEdit(range)}>
                            Change dates
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setRemoveError(null);
                            setNotice(null);
                            setToRemove({ kind, range });
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    )}
                  </div>

                  {isEditing && (
                    <div className="space-y-3">
                      {editError && <Alert variant="error">{editError.join(" ")}</Alert>}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input
                          label="First night"
                          type="date"
                          value={start}
                          onChange={(e) => setStart(e.target.value)}
                        />
                        <Input
                          label="Last night"
                          type="date"
                          min={start || today}
                          value={end}
                          onChange={(e) => setEnd(e.target.value)}
                          hint="Included."
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditing(null)} disabled={saving}>
                          Cancel
                        </Button>
                        <Button size="sm" loading={saving} onClick={() => void saveEdit(range)}>
                          Save dates
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Date ranges</CardTitle>
        <CardDescription>
          Change or remove the dates this room is open or blocked. Nights that guests already reserved are protected.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {notice && (
          <Alert variant="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {renderList("available", room.availabilityRanges)}
        {renderList("blocked", room.blockedRanges)}
      </CardContent>

      <ConfirmDialog
        open={toRemove !== null}
        onClose={() => setToRemove(null)}
        onConfirm={() => void confirmRemove()}
        loading={removing}
        title="Remove these dates?"
        confirmLabel="Remove"
        description={
          toRemove &&
          (toRemove.kind === "available"
            ? `${formatNight(toRemove.range.start)} – ${formatNight(toRemove.range.end)} will no longer be open for booking.`
            : `${formatNight(toRemove.range.start)} – ${formatNight(toRemove.range.end)} will be unblocked and can be booked again if they are open.`)
        }
      >
        {removeError && <Alert variant="error">{removeError.join(" ")}</Alert>}
      </ConfirmDialog>
    </Card>
  );
}