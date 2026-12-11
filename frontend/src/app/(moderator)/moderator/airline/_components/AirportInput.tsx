"use client";

import { Input } from "@/components/ui/Input";
import type { AirportOption } from "../_lib/api";

export interface AirportInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: AirportOption[];
  error?: string | null;
  hint?: string;
  disabled?: boolean;
}

// A 3-letter IATA input. The airports of the reference list are suggested.
export function AirportInput({
  id,
  label,
  value,
  onChange,
  options,
  error,
  hint,
  disabled,
}: AirportInputProps) {
  const match = options.find((option) => option.iataCode === value.toUpperCase());
  const matchHint = match
    ? `${match.name}${match.timeZone ? ` · ${match.timeZone}` : ""}`
    : undefined;
  return (
    <div>
      <Input
        id={id}
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        maxLength={3}
        placeholder="CAI"
        autoComplete="off"
        list={`${id}-airports`}
        error={error}
        hint={matchHint ?? hint}
        disabled={disabled}
      />
      <datalist id={`${id}-airports`}>
        {options.map((option) => (
          <option key={option.iataCode} value={option.iataCode}>
            {option.name}
          </option>
        ))}
      </datalist>
    </div>
  );
}
