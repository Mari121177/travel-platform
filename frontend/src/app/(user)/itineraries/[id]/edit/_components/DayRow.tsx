"use client";

import { useState } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import type { DayDetail } from "../../../_lib/detail";
import { formatDate } from "../../../_lib/types";
import type { City } from "../../../_lib/useCities";
import { ActivitiesSection } from "./ActivitiesSection";
import { BudgetSection } from "./BudgetSection";
import { TransportSection } from "./TransportSection";

interface Props {
  itineraryId: string;
  day: DayDetail;
  dayCount: number;
  cities: City[];
  allCities: City[];
  currencies: string[];
  onSaved: () => Promise<void>;
  onMove: (day: DayDetail, position: number) => Promise<void>;
  onRequestDelete: (day: DayDetail) => void;
}

export function DayRow({
  itineraryId,
  day,
  dayCount,
  cities,
  allCities,
  currencies,
  onSaved,
  onMove,
  onRequestDelete,
}: Props) {
  const savedCity = day.cityId ?? "";
  const savedNotes = day.notes ?? "";
  const [cityId, setCityId] = useState(savedCity);
  const [notes, setNotes] = useState(savedNotes);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [moving, setMoving] = useState(false);
  const [errors, setErrors] = useState<string[] | null>(null);

  const dirty = cityId !== savedCity || notes !== savedNotes;
  const knownCity = cities.some((c) => c.cityId === savedCity);
  const dayNumber = day.dayNumber;

  async function save() {
    const body: { cityId?: string; notes?: string } = {};
    if (cityId !== savedCity) body.cityId = cityId;
    if (notes !== savedNotes) body.notes = notes;
    if (Object.keys(body).length === 0) return;

    setSaving(true);
    setSaved(false);
    setErrors(null);
    try {
      await api.patch(`/itineraries/${itineraryId}/days/${day._id}`, body);
      await onSaved();
      setSaved(true);
    } catch (error) {
      setErrors(getErrorMessages(error));
    } finally {
      setSaving(false);
    }
  }

  async function move(position: number) {
    setMoving(true);
    try {
      await onMove(day, position);
    } finally {
      setMoving(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Day {day.dayNumber}
            </h3>
            <p className="text-sm text-slate-500">{formatDate(day.date)}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
        variant="outline"
        size="sm"
        disabled={moving || dayNumber === undefined || dayNumber <= 1}
        onClick={() => {
            if (dayNumber !== undefined) void move(dayNumber - 1);
        }}
        aria-label={`Move day ${dayNumber ?? ""} up`}
        >
        Up
        </Button>
        <Button
        variant="outline"
        size="sm"
        disabled={moving || dayNumber === undefined || dayNumber >= dayCount}
        onClick={() => {
            if (dayNumber !== undefined) void move(dayNumber + 1);
        }}
        aria-label={`Move day ${dayNumber ?? ""} down`}
        >
        Down
        </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-red-300 text-red-700 hover:bg-red-50"
              disabled={moving}
              onClick={() => onRequestDelete(day)}
            >
              Delete day
            </Button>
          </div>
        </div>

        <Select
          label="City"
          value={cityId}
          onChange={(e) => {
            setCityId(e.target.value);
            setSaved(false);
          }}
        >
          {!knownCity && savedCity && (
            <option value={savedCity}>{day.cityName ?? savedCity}</option>
          )}
          {cities.map((c) => (
            <option key={c.cityId} value={c.cityId}>
              {c.name}
            </option>
          ))}
        </Select>

        <Textarea
          label="Notes"
          optional
          rows={2}
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            setSaved(false);
          }}
        />

        {errors && (
          <div role="alert" className="space-y-1 text-sm text-red-700">
            {errors.map((message, index) => (
              <p key={index}>{message}</p>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          {saved && !dirty && (
            <span role="status" className="text-sm text-emerald-700">
              Saved
            </span>
          )}
          <Button
            size="sm"
            disabled={!dirty}
            loading={saving}
            onClick={() => void save()}
          >
            Save day
          </Button>
        </div>

        <div className="space-y-6 border-t border-line pt-4">
          <ActivitiesSection
            itineraryId={itineraryId}
            day={day}
            currencies={currencies}
            onChanged={onSaved}
          />
          <BudgetSection
            itineraryId={itineraryId}
            day={day}
            currencies={currencies}
            onChanged={onSaved}
          />
          <TransportSection
            itineraryId={itineraryId}
            day={day}
            cities={allCities}
            currencies={currencies}
            onChanged={onSaved}
          />
        </div>
      </CardContent>
    </Card>
  );
}