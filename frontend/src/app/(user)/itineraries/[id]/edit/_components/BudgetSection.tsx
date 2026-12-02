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
  type BudgetEntry,
  type DayDetail,
} from "../../../_lib/detail";
import { validateAmount } from "../../../_lib/forms";
import { idOf } from "../../../_lib/types";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";

const CATEGORIES = [
  { value: "food", label: "Food" },
  { value: "accommodation", label: "Accommodation" },
  { value: "local_transport", label: "Local transport" },
  { value: "activities", label: "Activities" },
];

interface BudgetPayload {
  category: string;
  amount: number;
  currency: string;
}

interface FormProps {
  initial: BudgetEntry | null;
  currencies: string[];
  onSubmit: (payload: BudgetPayload) => Promise<void>;
  onClose: () => void;
}

function BudgetFormModal({
  initial,
  currencies,
  onSubmit,
  onClose,
}: FormProps) {
  const [category, setCategory] = useState(initial?.category ?? "");
  const [amount, setAmount] = useState(
    initial ? String(initial.amount) : "",
  );
  const [currency, setCurrency] = useState(initial?.currency ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverErrors, setServerErrors] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setServerErrors(null);

    const errors: Record<string, string> = {};
    if (!category) errors.category = "Choose a category.";
    const amountError = validateAmount(amount, true);
    if (amountError) errors.amount = amountError;
    if (!currency) errors.currency = "Choose a currency.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      await onSubmit({ category, amount: Number(amount), currency });
      onClose();
    } catch (error) {
      setServerErrors(getErrorMessages(error));
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => (saving ? undefined : onClose())}
      title={initial ? "Edit budget entry" : "Add budget entry"}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="budget-form" loading={saving}>
            {initial ? "Save entry" : "Add entry"}
          </Button>
        </>
      }
    >
      <form
        id="budget-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <Select
          label="Category"
          placeholder="Choose a category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          error={fieldErrors.category}
        >
          {CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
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
  currencies: string[];
  onChanged: () => Promise<void>;
}

export function BudgetSection({
  itineraryId,
  day,
  currencies,
  onChanged,
}: Props) {
  const entries = day.budgetEntries ?? [];
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetEntry | null>(null);
  const [toDelete, setToDelete] = useState<BudgetEntry | null>(null);

  async function submitEntry(payload: BudgetPayload) {
    if (editing) {
      await api.patch(`/budgets/${idOf(editing)}`, payload);
    } else {
      await api.post(
        `/itineraries/${itineraryId}/days/${day._id}/budgets`,
        payload,
      );
    }
    await onChanged();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-slate-700">Budget</h4>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Add entry
        </Button>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-slate-500">No budget entries yet.</p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry, index) => (
            <li
              key={idOf(entry) || index}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"
            >
              <span className="text-slate-600">
                {humanize(entry.category)}
              </span>
              <span className="font-medium text-ink">
                {formatMoney(entry.amount, entry.currency)}
              </span>
              <span className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(entry);
                    setFormOpen(true);
                  }}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-red-300 text-red-700 hover:bg-red-50"
                  onClick={() => setToDelete(entry)}
                >
                  Delete
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {formOpen && (
        <BudgetFormModal
          key={editing ? idOf(editing) : "new"}
          initial={editing}
          currencies={currencies}
          onSubmit={submitEntry}
          onClose={() => setFormOpen(false)}
        />
      )}

      <ConfirmDeleteModal
        open={toDelete !== null}
        title="Delete this budget entry?"
        description={
          toDelete
            ? `${humanize(toDelete.category)}: ${formatMoney(toDelete.amount, toDelete.currency)} will be removed from the budget.`
            : ""
        }
        confirmLabel="Delete entry"
        onConfirm={async () => {
          if (!toDelete) return;
          await api.delete(`/budgets/${idOf(toDelete)}`);
          await onChanged();
        }}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}