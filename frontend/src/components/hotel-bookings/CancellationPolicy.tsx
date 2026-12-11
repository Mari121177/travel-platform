import { describeTiers } from "@/lib/hotel-bookings/format";
import type { CancellationTier } from "@/lib/hotel-bookings/types";

export function CancellationPolicy({ tiers }: { tiers: CancellationTier[] | undefined }) {
  return (
    <ul className="space-y-1.5 text-sm text-slate-600">
      {describeTiers(tiers).map((line) => (
        <li key={line} className="flex gap-2">
          <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}
