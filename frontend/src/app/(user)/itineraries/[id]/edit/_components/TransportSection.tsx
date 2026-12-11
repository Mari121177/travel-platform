"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import {
  formatMoney,
  humanize,
  type DayDetail,
  type TransportCost,
} from "../../../_lib/detail";
import { validateAmount } from "../../../_lib/forms";
import { idOf } from "../../../_lib/types";
import type { City } from "../../../_lib/useCities";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";

const MODES = ["flight", "train", "bus", "car", "ferry", "other"];

interface TransportPayload {
  mode: string;
  fromCityId: string;
  toCityId: string;
  amount: number;
  currency: string;
}

interface FormProps {
  initial: TransportCost | null;
  cities: City[];
  currencies: string[];
  onSubmit: (payload: TransportPayload) => Promise<void>;
  onClose: () => void;
}

function TransportFormModal({
  initial,
  cities,
  currencies,
  onSubmit,
  onClose,
}: FormProps) {
  const [mode, setMode] = useState(initial?.mode ?? "");
  const [fromCityId, setFromCityId] = useState(initial?.fromCityId ?? "");
  const [toCityId, setToCityId] = useState(initial?.toCityId ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [currency, setCurrency] = useState(initial?.currency ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverErrors, setServerErrors] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setServerErrors(null);

    const errors: Record<string, string> = {};
    if (!mode) errors.mode = "Choose a transport mode.";
    if (!fromCityId) errors.fromCityId = "Choose the departure city.";
    if (!toCityId) errors.toCityId = "Choose the arrival city.";
    const amountError = validateAmount(amount, true);
    if (amountError) errors.amount = amountError;
    if (!currency) errors.currency = "Choose a currency.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      await onSubmit({
        mode,
        fromCityId,
        toCityId,
        amount: Number(amount),
        currency,
      });
      onClose();
    } catch (error) {
      setServerErrors(getErrorMessages(error));
      setSaving(false);
    }
  }

  const cityOptions = cities.map((c) => (
    <option key={c.cityId} value={c.cityId}>
      {c.name}
    </option>
  ));

  return (
    <Modal
      open
      onClose={() => (saving ? undefined : onClose())}
      title={initial ? "Edit transport" : "Add intercity transport"}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="transport-form" loading={saving}>
            {initial ? "Save transport" : "Add transport"}
          </Button>
        </>
      }
    >
      <form
        id="transport-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <Select
          label="Mode"
          placeholder="Choose a mode"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          error={fieldErrors.mode}
        >
          {MODES.map((item) => (
            <option key={item} value={item}>
              {humanize(item)}
            </option>
          ))}
        </Select>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="From"
            placeholder="Departure city"
            value={fromCityId}
            onChange={(e) => setFromCityId(e.target.value)}
            error={fieldErrors.fromCityId}
          >
            {cityOptions}
          </Select>
          <Select
            label="To"
            placeholder="Arrival city"
            value={toCityId}
            onChange={(e) => setToCityId(e.target.value)}
            error={fieldErrors.toCityId}
          >
            {cityOptions}
          </Select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Amount"
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={fieldErrors.amount}
          />
          <Select
            label="Currency"
            placeholder="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            error={fieldErrors.currency}
          >
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </Select>
        </div>
        {serverErrors && (
          <div role="alert" className="space-y-1 text-sm text-red-700">
            {serverErrors.map((message, index) => (
              <p key={index}>{message}</p>
            ))}
          </div>
        )}
      </form>
    </Modal>
  );
}

interface Props {
  itineraryId: string;
  day: DayDetail;
  cities: City[];
  currencies: string[];
  onChanged: () => Promise<void>;
}

export function TransportSection({
  itineraryId,
  day,
  cities,
  currencies,
  onChanged,
}: Props) {
  const costs = day.transportCosts ?? [];
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TransportCost | null>(null);
  const [toDelete, setToDelete] = useState<TransportCost | null>(null);

  const nameOf = (cityId?: string, fallback?: string) =>
    fallback ?? cities.find((c) => c.cityId === cityId)?.name ?? cityId ?? "";

  async function submitCost(payload: TransportPayload) {
    if (editing) {
      await api.patch(`/transport-costs/${idOf(editing)}`, payload);
    } else {
      await api.post(`/itineraries/${itineraryId}/transport-costs`, {
        ...payload,
        dayId: day._id,
      });
    }
    await onChanged();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-slate-700">
          Intercity transport
        </h4>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Add transport
        </Button>
      </div>

      {costs.length === 0 ? (
        <p className="text-sm text-slate-500">No transport costs yet.</p>
      ) : (
        <ul className="space-y-2">
          {costs.map((cost, index) => (
            <li
              key={idOf(cost) || index}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"
            >
              <span className="text-slate-600">
                {humanize(cost.mode)}:{" "}
                {nameOf(cost.fromCityId, cost.fromCityName)} →{" "}
                {nameOf(cost.toCityId, cost.toCityName)}
              </span>
              <span className="font-medium text-ink">
                {formatMoney(cost.amount, cost.currency)}
              </span>
              <span className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(cost);
                    setFormOpen(true);
                  }}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-red-300 text-red-700 hover:bg-red-50"
                  onClick={() => setToDelete(cost)}
                >
                  Delete
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {formOpen && (
        <TransportFormModal
          key={editing ? idOf(editing) : "new"}
          initial={editing}
          cities={cities}
          currencies={currencies}
          onSubmit={submitCost}
          onClose={() => setFormOpen(false)}
        />
      )}

      <ConfirmDeleteModal
        open={toDelete !== null}
        title="Delete this transport cost?"
        description={
          toDelete
            ? `${humanize(toDelete.mode)} costing ${formatMoney(toDelete.amount, toDelete.currency)} will be removed.`
            : ""
        }
        confirmLabel="Delete transport"
        onConfirm={async () => {
          if (!toDelete) return;
          await api.delete(`/transport-costs/${idOf(toDelete)}`);
          await onChanged();
        }}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}