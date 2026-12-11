"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Plus, Trash } from "@/components/ui/icons";
import { getErrorMessages } from "@/lib/api/errors";
import {
  saveBaggagePolicy,
  saveCancellationPolicy,
  type Airline,
  type CancellationTier,
} from "../_lib/api";
import { WithAirline } from "./WithAirline";

export function PoliciesClient() {
  return (
    <WithAirline>
      {({ airline, airlineId, reload }) => (
        <div className="mx-auto max-w-3xl space-y-6">
          <BaggagePolicyForm airline={airline} airlineId={airlineId} reload={reload} />
          <CancellationPolicyForm airline={airline} airlineId={airlineId} reload={reload} />
        </div>
      )}
    </WithAirline>
  );
}

function ErrorList({ messages, title }: { messages: string[]; title: string }) {
  if (messages.length === 0) return null;
  return (
    <Alert variant="error" title={title}>
      <ul className="list-disc pl-4">
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </Alert>
  );
}

// ---------- FLT-08: extra baggage ----------

function BaggagePolicyForm({
  airline,
  airlineId,
  reload,
}: {
  airline: Airline;
  airlineId: string;
  reload: () => void;
}) {
  const [price, setPrice] = useState(
    airline.extraBagPrice !== undefined && airline.extraBagPrice !== null
      ? String(airline.extraBagPrice)
      : "",
  );
  const [maxBags, setMaxBags] = useState(String(airline.maxExtraBags ?? 0));
  const [errors, setErrors] = useState<{ price?: string; maxBags?: string }>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    setMessages([]);
    const nextErrors: { price?: string; maxBags?: string } = {};
    const priceNumber = Number(price);
    if (price.trim() === "" || !Number.isFinite(priceNumber) || priceNumber <= 0) {
      nextErrors.price = "The price per extra bag must be greater than 0";
    }
    if (!/^\d+$/.test(maxBags.trim()) || Number(maxBags) > 20) {
      nextErrors.maxBags = "Enter a whole number from 0 to 20";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await saveBaggagePolicy(airlineId, {
        extraBagPrice: priceNumber,
        maxExtraBags: Number(maxBags),
      });
      setSaved(true);
      reload();
    } catch (error) {
      setMessages(getErrorMessages(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <Card>
        <CardHeader>
          <CardTitle>Extra baggage</CardTitle>
          <CardDescription>
            Free bags and the weight limit are set per cabin on each flight. Here you
            set what an extra bag costs and how many extra bags one passenger may add.
            An extra bag can weigh as much as the cabin allows per free bag.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {saved && <Alert variant="success">Baggage policy saved.</Alert>}
          <ErrorList messages={messages} title="We could not save the baggage policy" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="extra-bag-price"
              label="Price per extra bag"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              error={errors.price}
            />
            <Input
              id="max-extra-bags"
              label="Max extra bags per passenger"
              type="number"
              min={0}
              max={20}
              step={1}
              inputMode="numeric"
              value={maxBags}
              onChange={(event) => setMaxBags(event.target.value)}
              hint="Use 0 to allow no extra bags"
              error={errors.maxBags}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save baggage policy
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

// ---------- FLT-09: cancellation tiers ----------

interface TierRow {
  key: number;
  days: string;
  percent: string;
}

let rowKey = 0;
const newRow = (days = "", percent = ""): TierRow => ({ key: ++rowKey, days, percent });

function toRows(tiers: CancellationTier[]): TierRow[] {
  return [...tiers]
    .sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture)
    .map((tier) => newRow(String(tier.daysBeforeDeparture), String(tier.refundPercent)));
}

// The tier with the highest threshold that does not exceed the days left applies.
function refundFor(tiers: CancellationTier[], daysLeft: number): number {
  const applicable = tiers
    .filter((tier) => tier.daysBeforeDeparture <= daysLeft)
    .sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture);
  return applicable[0]?.refundPercent ?? 0;
}

function CancellationPolicyForm({
  airline,
  airlineId,
  reload,
}: {
  airline: Airline;
  airlineId: string;
  reload: () => void;
}) {
  const [rows, setRows] = useState<TierRow[]>(() => toRows(airline.cancellationTiers));
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [checkDays, setCheckDays] = useState("");

  const updateRow = (key: number, patch: Partial<TierRow>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  function parseRows(): CancellationTier[] | null {
    const errors: Record<number, string> = {};
    const seen = new Set<number>();
    const tiers: CancellationTier[] = [];
    for (const row of rows) {
      const days = row.days.trim();
      const percent = row.percent.trim();
      if (!/^\d+$/.test(days)) {
        errors[row.key] = "Days must be a whole number, 0 or more";
        continue;
      }
      const percentNumber = Number(percent);
      if (percent === "" || !Number.isFinite(percentNumber) || percentNumber < 0 || percentNumber > 100) {
        errors[row.key] = "Refund must be between 0 and 100";
        continue;
      }
      const daysNumber = Number(days);
      if (seen.has(daysNumber)) {
        errors[row.key] = "Each number of days can only be used once";
        continue;
      }
      seen.add(daysNumber);
      tiers.push({ daysBeforeDeparture: daysNumber, refundPercent: percentNumber });
    }
    setRowErrors(errors);
    return Object.keys(errors).length > 0 ? null : tiers;
  }

  async function save(tiers: CancellationTier[]) {
    setSaving(true);
    setMessages([]);
    try {
      await saveCancellationPolicy(airlineId, tiers);
      setSaved(true);
      setRows(toRows(tiers));
      reload();
    } catch (error) {
      setMessages(getErrorMessages(error));
    } finally {
      setSaving(false);
      setConfirmEmpty(false);
    }
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    setMessages([]);
    const tiers = parseRows();
    if (!tiers) return;
    if (tiers.length === 0 && airline.cancellationTiers.length > 0) {
      setConfirmEmpty(true);
      return;
    }
    void save(tiers);
  }

  const previewTiers: CancellationTier[] = rows
    .filter((row) => /^\d+$/.test(row.days.trim()) && row.percent.trim() !== "" && Number.isFinite(Number(row.percent)))
    .map((row) => ({
      daysBeforeDeparture: Number(row.days),
      refundPercent: Number(row.percent),
    }));
  const daysToCheck = /^\d+$/.test(checkDays.trim()) ? Number(checkDays) : null;

  return (
    <form onSubmit={onSubmit} noValidate>
      <Card>
        <CardHeader>
          <CardTitle>Cancellation policy</CardTitle>
          <CardDescription>
            Choose how much of the price is refunded when a passenger cancels. The
            tier with the highest number of days that does not exceed the days left
            before departure applies. If no tier fits, nothing is refunded.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {saved && <Alert variant="success">Cancellation policy saved.</Alert>}
          <ErrorList messages={messages} title="We could not save the cancellation policy" />

          {rows.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              No tiers yet. Passengers who cancel will receive no refund.
            </p>
          ) : (
            <ul className="space-y-3">
              {rows.map((row) => (
                <li key={row.key} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="w-40">
                      <Input
                        id={`tier-days-${row.key}`}
                        label="Days before departure"
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        value={row.days}
                        onChange={(event) => updateRow(row.key, { days: event.target.value })}
                      />
                    </div>
                    <div className="w-40">
                      <Input
                        id={`tier-percent-${row.key}`}
                        label="Refund %"
                        type="number"
                        min={0}
                        max={100}
                        step="1"
                        inputMode="decimal"
                        value={row.percent}
                        onChange={(event) => updateRow(row.key, { percent: event.target.value })}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Remove this tier"
                      onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                    >
                      <Trash className="h-4 w-4" />
                      Remove
                    </Button>
                  </div>
                  {rowErrors[row.key] && <p className="error-text mt-2">{rowErrors[row.key]}</p>}
                </li>
              ))}
            </ul>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={rows.length >= 20}
            onClick={() => setRows((current) => [...current, newRow()])}
          >
            <Plus className="h-4 w-4" />
            Add tier
          </Button>

          {previewTiers.length > 0 && (
            <div className="rounded-xl bg-brand-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">What passengers see</p>
              <ul className="mt-2 space-y-1">
                {[...previewTiers]
                  .sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture)
                  .map((tier) => (
                    <li key={tier.daysBeforeDeparture}>
                      Cancel{" "}
                      {tier.daysBeforeDeparture === 0
                        ? "up to the day of departure"
                        : `${tier.daysBeforeDeparture}+ ${tier.daysBeforeDeparture === 1 ? "day" : "days"} before departure`}
                      : {tier.refundPercent}% refund
                    </li>
                  ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div className="w-44">
                  <Input
                    id="check-days"
                    label="Try it: days before departure"
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    value={checkDays}
                    onChange={(event) => setCheckDays(event.target.value)}
                  />
                </div>
                {daysToCheck !== null && (
                  <p className="pb-2 font-semibold text-brand-700">
                    {refundFor(previewTiers, daysToCheck)}% refund
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save cancellation policy
            </Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmEmpty}
        onClose={() => setConfirmEmpty(false)}
        onConfirm={() => void save([])}
        loading={saving}
        title="Remove all refund tiers?"
        description="Passengers who cancel will receive no refund. This replaces your current cancellation policy."
        confirmLabel="Remove all tiers"
      />
    </form>
  );
}
