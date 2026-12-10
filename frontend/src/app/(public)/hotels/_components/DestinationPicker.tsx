"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/Input";

// One choice in the destination box: a city, or a whole country
export interface Destination {
  label: string; // "Cairo, Egypt" or "Egypt (all cities)"
  cityId: string;
  countryCode: string;
}

interface DestinationPickerProps {
  label: string;
  value: string; // the text in the box
  destinations: Destination[];
  onTextChange: (text: string) => void;
  onPick: (destination: Destination) => void;
  error?: string | null;
}

// Styled type-ahead, same look as the flights AirportPicker (replaces <datalist>)
export function DestinationPicker({
  label,
  value,
  destinations,
  onTextChange,
  onPick,
  error,
}: DestinationPickerProps) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // close the list when clicking elsewhere
  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // only the destinations that contain what was typed
  const query = value.trim().toLowerCase();
  const matches = query
    ? destinations.filter((d) => d.label.toLowerCase().includes(query))
    : destinations;

  function choose(destination: Destination) {
    onPick(destination);
    setOpen(false);
  }

  return (
    <div ref={boxRef} className="relative">
      <Input
        label={label}
        value={value}
        placeholder="City or country, e.g. Cairo"
        autoComplete="off"
        error={error}
        onFocus={(e) => {
          e.target.select();
          setOpen(true);
        }}
        onChange={(e) => {
          onTextChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-line bg-white shadow-lg">
          {matches.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">No destinations found</li>
          ) : (
            matches.map((d) => (
              <li key={d.label}>
                <button
                  type="button"
                  onClick={() => choose(d)}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-brand-50"
                >
                  <span className="font-medium">{d.label}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
