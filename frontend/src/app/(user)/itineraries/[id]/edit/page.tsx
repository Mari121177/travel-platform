"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { api } from "@/lib/api/client";
import {
  ApiError,
  getErrorMessage,
  getErrorMessages,
} from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { Textarea } from "@/components/ui/Textarea";
import type { DayDetail, ItineraryDetail } from "../../_lib/detail";
import { useCities } from "../../_lib/useCities";
import { useCountries } from "../../_lib/useCountries";
import { DayRow } from "./_components/DayRow";
import { DetailsForm } from "./_components/DetailsForm";

const MAX_DAYS = 60;

export default function EditItineraryPage() {
  const { id } = useParams<{ id: string }>();

  const [itinerary, setItinerary] = useState<ItineraryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[] | null>(null);

  const { countries, error: countriesError } = useCountries();
  const { cities, loading: citiesLoading, error: citiesError } = useCities();

  const [newCity, setNewCity] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [adding, setAdding] = useState(false);
  const [addErrors, setAddErrors] = useState<string[] | null>(null);

  const [toDelete, setToDelete] = useState<DayDetail | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItinerary(await api.get<ItineraryDetail>(`/itineraries/${id}`));
      setErrors(null);
    } catch (error) {
      setErrors(
        error instanceof ApiError && error.isNotFound
          ? ["This itinerary does not exist or you cannot edit it."]
          : getErrorMessages(error),
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const availableCities = useMemo(() => {
    const inTrip = cities.filter((c) =>
      itinerary?.countries.includes(c.countryCode),
    );
    return inTrip.length > 0 ? inTrip : cities;
  }, [cities, itinerary]);
    const currencies = useMemo(() => {
    const codes = Array.from(
      new Set(
        countries
          .map((c) => c.currency)
          .filter((code): code is string => !!code),
      ),
    ).sort();
    return codes.length > 0 ? codes : ["USD"];
  }, [countries]);

  async function addDay(event: FormEvent) {
    event.preventDefault();
    setAddErrors(null);
    if (!newCity) {
      setAddErrors(["Choose a city for the new day."]);
      return;
    }
    setAdding(true);
    try {
      await api.post(`/itineraries/${id}/days`, {
        cityId: newCity,
        ...(newNotes.trim() ? { notes: newNotes.trim() } : {}),
      });
      setNewNotes("");
      await load();
    } catch (error) {
      setAddErrors(getErrorMessages(error));
    } finally {
      setAdding(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/itineraries/${id}/days/${toDelete._id}`);
      setToDelete(null);
      await load();
    } catch (error) {
      setDeleteError(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    );
  }

  if (errors || !itinerary) {
    return (
      <ErrorState
        title="Could not load this itinerary"
        messages={errors ?? undefined}
        onRetry={() => {
          setLoading(true);
          void load();
        }}
        action={
          <Link href="/itineraries" className={buttonClasses("outline", "md")}>
            Back to my itineraries
          </Link>
        }
      />
    );
  }

  const days = itinerary.days ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-2">
        <Link
          href={`/itineraries/${id}`}
          className="text-sm font-medium text-brand-700 hover:underline"
        >
          ← Back to itinerary
        </Link>
        <h1 className="break-words text-2xl font-bold text-ink">
          Edit: {itinerary.title}
        </h1>
      </div>

      <DetailsForm
        itineraryId={id}
        itinerary={itinerary}
        countries={countries}
        countriesError={countriesError}
        onSaved={load}
      />

      <section aria-labelledby="days-heading" className="space-y-4">
        <h2 id="days-heading" className="text-lg font-semibold text-ink">
          Days ({days.length})
        </h2>

        {days.length === 0 ? (
          <EmptyState
            title="No days yet"
            description="Add your first day below. Each day needs a city."
          />
        ) : (
          <ol className="space-y-4">
            {days.map((day) => (
              <li key={day._id}>
                <DayRow
                  itineraryId={id}
                  day={day}
                  cities={availableCities}
                  allCities={cities}
                  currencies={currencies}
                  onSaved={load}
                  onRequestDelete={(d) => {
                    setDeleteError(null);
                    setToDelete(d);
                  }}
                />
              </li>
            ))}
          </ol>
        )}

        <Card>
          <CardContent>
            <form onSubmit={addDay} className="space-y-4" noValidate>
              <h3 className="text-base font-semibold text-ink">Add a day</h3>
              <Select
                label="City"
                placeholder={
                  citiesLoading ? "Loading cities..." : "Choose a city"
                }
                value={newCity}
                disabled={citiesLoading || !!citiesError}
                onChange={(e) => setNewCity(e.target.value)}
                error={citiesError}
              >
                {availableCities.map((c) => (
                  <option key={c.cityId} value={c.cityId}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Textarea
                label="Notes"
                optional
                rows={2}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
              />
              {addErrors && (
                <div role="alert" className="space-y-1 text-sm text-red-700">
                  {addErrors.map((message, index) => (
                    <p key={index}>{message}</p>
                  ))}
                </div>
              )}
              {days.length >= MAX_DAYS && (
                <p className="text-sm text-amber-700">
                  An itinerary can have at most {MAX_DAYS} days.
                </p>
              )}
              <div className="flex justify-end">
                <Button
                  type="submit"
                  loading={adding}
                  disabled={days.length >= MAX_DAYS}
                >
                  Add day
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </section>

      <Modal
        open={toDelete !== null}
        onClose={() => (deleting ? undefined : setToDelete(null))}
        title="Delete this day?"
        description={
          toDelete
            ? `Day ${toDelete.dayNumber} and its activities and budget entries will be removed. Later days are renumbered and re-dated.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-50"
              loading={deleting}
              onClick={() => void confirmDelete()}
            >
              Delete day
            </Button>
          </>
        }
      >
        {deleteError && (
          <p role="alert" className="text-sm text-red-700">
            {deleteError}
          </p>
        )}
      </Modal>
    </div>
  );
}