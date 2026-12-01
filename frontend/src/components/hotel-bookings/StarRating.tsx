"use client";

import { cn } from "@/lib/utils";

function Star({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("h-6 w-6", className)}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
    >
      <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z" />
    </svg>
  );
}

/** Read-only stars, for example "4 out of 5". */
export function StarDisplay({ value, className }: { value: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${value} out of 5`}
      className={cn("inline-flex items-center gap-0.5 text-amber-500", className)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={n <= value} className="h-4 w-4" />
      ))}
    </span>
  );
}

export interface StarInputProps {
  value: number; // 0 = nothing chosen yet
  onChange: (value: number) => void;
  label: string;
  error?: string | null;
  disabled?: boolean;
}

export function StarInput({ value, onChange, label, error, disabled }: StarInputProps) {
  return (
    <fieldset className="space-y-1" disabled={disabled}>
      <legend className="field-label">{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
            onClick={() => onChange(n)}
            className="rounded p-1 text-amber-500 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60"
          >
            <Star filled={n <= value} />
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
