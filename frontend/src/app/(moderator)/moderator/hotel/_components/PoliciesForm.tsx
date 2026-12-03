"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Plus, Trash } from "@/components/ui/icons";
import { getErrorMessages } from "@/lib/api/errors";
import { updateHotelPolicies, type Hotel } from "../_lib/api";

// One row of the refund table, kept as text while editing
interface TierRow {
  key: number; // React list key only
  daysBefore: string;
  refundPercent: string;
}

let nextKey = 1;
const newRow = (daysBefore = "", refundPercent = ""): TierRow => ({ key: nextKey++, daysBefore, refundPercent });

function rowsFromHotel(h: Hotel): TierRow[] {
  return [...h.cancellationTiers]
    .sort((a, b) => b.daysBefore - a.daysBefore)
    .map((t) => newRow(String(t.daysBefore), String(t.refundPercent)));
}

export function PoliciesForm({ hotel, onSaved }: { hotel: Hotel; onSaved: (h: Hotel) => void }) {
  const [checkInTime, setCheckInTime] = useState(hotel.checkInTime ?? "");
  const [checkOutTime, setCheckOutTime] = useState(hotel.checkOutTime ?? "");
  const [rows, setRows] = useState<TierRow[]>(() => rowsFromHotel(hotel));
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);

  function changeRow(key: number, field: "daysBefore" | "refundPercent", value: string) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
    setRowErrors((e) => ({ ...e, [key]: "" }));
    setSaved(false);
  }

  // Same rules as the backend: whole days >= 0, 0-100 %, each daysBefore once
  function validate(): boolean {
    const errs: Record<number, string> = {};
    const seen = new Set<number>();
    for (const r of rows) {
      const days = Number(r.daysBefore);
      const pct = Number(r.refundPercent);
      if (r.daysBefore === "" || !Number.isInteger(days) || days < 0) errs[r.key] = "Days must be a whole number (0 or more).";
      else if (r.refundPercent === "" || Number.isNaN(pct) || pct < 0 || pct > 100) errs[r.key] = "Refund must be between 0 and 100 %.";
      else if (seen.has(days)) errs[r.key] = "Each tier needs a different number of days.";
      seen.add(days);
    }
    setRowErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateHotelPolicies(hotel._id, {
        checkInTime: checkInTime || undefined,
        checkOutTime: checkOutTime || undefined,
        cancellationTiers: rows.map((r) => ({ daysBefore: Number(r.daysBefore), refundPercent: Number(r.refundPercent) })),
      });
      onSaved(updated);
      setRows(rowsFromHotel(updated)); // the backend stores them highest days first
      setSaved(true);
    } catch (err) {
      setSaveError(getErrorMessages(err));
    } finally {
      setSaving(false);
    }
  }

  // Are there edits that aren't saved yet?
  const tiersText = (list: { daysBefore: string | number; refundPercent: string | number }[]) =>
    JSON.stringify(list.map((t) => [String(t.daysBefore), String(t.refundPercent)]));
  const dirty =
    checkInTime !== (hotel.checkInTime ?? "") ||
    checkOutTime !== (hotel.checkOutTime ?? "") ||
    tiersText(rows) !== tiersText([...hotel.cancellationTiers].sort((a, b) => b.daysBefore - a.daysBefore));

  // Live preview in the same words guests see
  const preview = rows
    .filter((r) => r.daysBefore !== "" && r.refundPercent !== "")
    .map((r) => ({ days: Number(r.daysBefore), pct: Number(r.refundPercent) }))
    .sort((a, b) => b.days - a.days);

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate>
        <CardHeader>
          <CardTitle>Policies</CardTitle>
          <CardDescription>Check-in and check-out times, and how much guests get back when they cancel.</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {saved && (
            <Alert variant="success" onDismiss={() => setSaved(false)}>
              Your policies were saved.
            </Alert>
          )}
          {saveError && (
            <Alert variant="error" title="Couldn't save" onDismiss={() => setSaveError(null)}>
              {saveError.join(" ")}
            </Alert>
          )}

          {/* HTL-09: times as HH:mm (the time input gives exactly that) */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Check-in from"
              type="time"
              value={checkInTime}
              onChange={(e) => {
                setCheckInTime(e.target.value);
                setSaved(false);
              }}
            />
            <Input
              label="Check-out until"
              type="time"
              value={checkOutTime}
              onChange={(e) => {
                setCheckOutTime(e.target.value);
                setSaved(false);
              }}
            />
          </div>

          {/* HTL-10: cancellation tiers */}
          <div>
            <p className="field-label">Cancellation tiers</p>
            <p className="helper-text mb-3 mt-0">
              Example: 7 days → 100 % means guests who cancel at least 7 days before check-in get everything back.
            </p>

            {rows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line p-4 text-sm text-slate-500">
                No tiers: guests get no refund when they cancel.
              </p>
            ) : (
              <ul className="space-y-3">
                {rows.map((r) => (
                  <li key={r.key}>
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3 sm:max-w-md">
                      <Input
                        label="Days before check-in"
                        type="number"
                        min={0}
                        step={1}
                        value={r.daysBefore}
                        onChange={(e) => changeRow(r.key, "daysBefore", e.target.value)}
                      />
                      <Input
                        label="Refund %"
                        type="number"
                        min={0}
                        max={100}
                        value={r.refundPercent}
                        onChange={(e) => changeRow(r.key, "refundPercent", e.target.value)}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setRows((rs) => rs.filter((x) => x.key !== r.key));
                          setSaved(false);
                        }}
                        aria-label="Remove this tier"
                      >
                        <Trash className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                    {rowErrors[r.key] && <p className="error-text">{rowErrors[r.key]}</p>}
                  </li>
                ))}
              </ul>
            )}

            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setRows((rs) => [...rs, newRow()])}>
              <Plus className="h-4 w-4" /> Add tier
            </Button>
          </div>

          {preview.length > 0 && (
            <div className="rounded-xl bg-brand-50 p-4 text-sm">
              <p className="mb-1 font-semibold text-ink">Guests will see</p>
              <ul className="list-disc space-y-0.5 pl-5 text-slate-600">
                {preview.map((t, i) => (
                  <li key={i}>
                    Cancel at least {t.days} {t.days === 1 ? "day" : "days"} before check-in: {t.pct}% refund
                  </li>
                ))}
                {preview[preview.length - 1].days > 0 && <li>Later than that: no refund</li>}
              </ul>
            </div>
          )}
        </CardContent>

        <CardFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving || !dirty}
            onClick={() => {
              setCheckInTime(hotel.checkInTime ?? "");
              setCheckOutTime(hotel.checkOutTime ?? "");
              setRows(rowsFromHotel(hotel));
              setRowErrors({});
              setSaved(false);
            }}
          >
            Discard changes
          </Button>
          <Button type="submit" loading={saving}>
            Save policies
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}