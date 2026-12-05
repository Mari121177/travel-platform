"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { CabinClass } from "../_lib/api";
import type { CabinDraft, CabinErrors } from "../_lib/cabins";

export interface CabinFieldsProps {
  idPrefix: string;
  value: CabinDraft;
  onChange: (next: CabinDraft) => void;
  errors?: CabinErrors;
  classOptions: CabinClass[];
}

// FLT-04: the fields of one cabin category
export function CabinFields({
  idPrefix,
  value,
  onChange,
  errors = {},
  classOptions,
}: CabinFieldsProps) {
  const set = (patch: Partial<CabinDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <Select
        id={`${idPrefix}-class`}
        label="Cabin"
        value={value.cabinClass}
        onChange={(event) => set({ cabinClass: event.target.value as CabinClass })}
      >
        {classOptions.map((cabinClass) => (
          <option key={cabinClass} value={cabinClass}>
            {cabinClass}
          </option>
        ))}
      </Select>
      <Input
        id={`${idPrefix}-seats`}
        label="Seats"
        type="number"
        min={1}
        step={1}
        inputMode="numeric"
        value={value.totalSeats}
        onChange={(event) => set({ totalSeats: event.target.value })}
        error={errors.totalSeats}
      />
      <Input
        id={`${idPrefix}-price`}
        label="Price per person"
        type="number"
        min={0}
        step="0.01"
        inputMode="decimal"
        value={value.price}
        onChange={(event) => set({ price: event.target.value })}
        error={errors.price}
      />
      <Input
        id={`${idPrefix}-bags`}
        label="Free bags"
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        value={value.freeBags}
        onChange={(event) => set({ freeBags: event.target.value })}
        error={errors.freeBags}
      />
      <Input
        id={`${idPrefix}-weight`}
        label="Max kg per bag"
        type="number"
        min={0}
        step="0.5"
        inputMode="decimal"
        value={value.maxBagWeightKg}
        onChange={(event) => set({ maxBagWeightKg: event.target.value })}
        error={errors.maxBagWeightKg}
      />
    </div>
  );
}
