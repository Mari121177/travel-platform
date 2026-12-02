"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { ItineraryDetail } from "../../../_lib/detail";
import type { Visibility } from "../../../_lib/types";
import type { Country } from "../../../_lib/useCountries";

interface Props {
  itineraryId: string;
  itinerary: ItineraryDetail;
  countries: Country[];
  countriesError: string | null;
  onSaved: () => Promise<void>;
}

interface FieldErrors {
  title?: string;
  countries?: string;
  startDate?: string;
}

export function DetailsForm({
  itineraryId,
  itinerary,
  countries,
  countriesError,
  onSaved,
}: Props) {
  const [title, setTitle] = useState(itinerary.title);
  const [selected, setSelected] = useState<string[]>(itinerary.countries);
  const [startDate, setStartDate] = useState(itinerary.startDate.slice(0, 10));
  const [visibility, setVisibility] = useState<Visibility>(
    itinerary.visibility,
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverErrors, setServerErrors] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const nameOf = (code: string) =>
    countries.find((c) => c.code === code)?.name ?? code;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setServerErrors(null);
    setSaved(false);

    const errors: FieldErrors = {};
    if (!title.trim()) errors.title = "Title is required.";
    else if (title.trim().length > 100)
      errors.title = "Title must be 100 characters or fewer.";
    if (selected.length === 0)
      errors.countries = "Choose at least one country.";
    if (!startDate) errors.startDate = "Start date is required.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      await api.patch(`/itineraries/${itineraryId}`, {
        title: title.trim(),
        countries: selected,
        startDate,
        visibility,
      });
      await onSaved();
      setSaved(true);
    } catch (error) {
      setServerErrors(getErrorMessages(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <h2 className="text-lg font-semibold text-ink">Trip details</h2>

          <Input
            label="Title"
            value={title}
            maxLength={100}
            onChange={(e) => setTitle(e.target.value)}
            error={fieldErrors.title}
          />

          <div>
            <Select
              label="Countries"
              placeholder="Add a country"
              value=""
              disabled={!!countriesError}
              onChange={(e) => {
                const code = e.target.value;
                if (code && !selected.includes(code)) {
                  setSelected([...selected, code]);
                }
              }}
              error={fieldErrors.countries ?? countriesError}
            >
              {countries
                .filter((c) => !selected.includes(c.code))
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
            </Select>
            {selected.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {selected.map((code) => (
                  <li
                    key={code}
                    className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700 ring-1 ring-inset ring-brand-200"
                  >
                    {nameOf(code)}
                    <button
                      type="button"
                      aria-label={`Remove ${nameOf(code)}`}
                      className="ml-1 rounded-full px-1 hover:bg-brand-100"
                      onClick={() =>
                        setSelected(selected.filter((c) => c !== code))
                      }
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Input
            label="Start date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            hint="Changing this re-dates every day of the trip."
            error={fieldErrors.startDate}
          />

          <Select
            label="Visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as Visibility)}
          >
            <option value="private">Private</option>
            <option value="public">Public</option>
          </Select>

          {serverErrors && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {serverErrors.map((message, index) => (
                <p key={index}>{message}</p>
              ))}
            </div>
          )}
          {saved && (
            <p role="status" className="text-sm text-emerald-700">
              Trip details saved.
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save details
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}