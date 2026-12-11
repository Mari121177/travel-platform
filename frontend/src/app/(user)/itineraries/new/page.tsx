"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { idOf, type Itinerary, type Visibility } from "../_lib/types";
import { useCountries } from "../_lib/useCountries";

interface FieldErrors {
  title?: string;
  countries?: string;
  startDate?: string;
}

export default function NewItineraryPage() {
  const router = useRouter();
  const {
    countries,
    loading: countriesLoading,
    error: countriesError,
  } = useCountries();

  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("private");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverErrors, setServerErrors] = useState<string[] | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nameOf = (code: string) =>
    countries.find((c) => c.code === code)?.name ?? code;

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!title.trim()) errors.title = "Title is required.";
    else if (title.trim().length > 100)
      errors.title = "Title must be 100 characters or fewer.";
    if (selected.length === 0)
      errors.countries = "Choose at least one country.";
    if (!startDate) errors.startDate = "Start date is required.";
    return errors;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setServerErrors(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const created = await api.post<Itinerary>("/itineraries", {
        title: title.trim(),
        countries: selected,
        startDate,
        visibility,
      });
      const id = idOf(created);
      router.push(id ? `/itineraries/${id}/edit` : "/itineraries");
    } catch (error) {
      setServerErrors(getErrorMessages(error));
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Create itinerary</h1>
        <p className="text-sm text-slate-500">
          Itineraries are private by default. You can add days, activities and
          budget after creating it.
        </p>
      </div>

      <Card>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <Input
              label="Title"
              value={title}
              maxLength={100}
              placeholder="Summer in Europe"
              onChange={(e) => setTitle(e.target.value)}
              error={fieldErrors.title}
            />

            <div>
              <Select
                label="Countries"
                placeholder={
                  countriesLoading ? "Loading countries..." : "Add a country"
                }
                value=""
                disabled={countriesLoading || !!countriesError}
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
              {countriesLoading && (
                <div className="mt-2">
                  <Spinner size="sm" />
                </div>
              )}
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
                        className="ml-1 rounded-full px-1 text-brand-700 hover:bg-brand-100"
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
              hint="Day 1 of your trip. Other days are dated from this."
              error={fieldErrors.startDate}
            />

            <Select
              label="Visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as Visibility)}
              hint="Private itineraries are only visible to you."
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

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Link
                href="/itineraries"
                className={buttonClasses("outline", "md")}
              >
                Cancel
              </Link>
              <Button type="submit" loading={submitting}>
                Create itinerary
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}