"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatCountdown, holdRemainingMs } from "../_lib/format";
import type { BookingType } from "../_lib/types";

const URGENT_MS = 2 * 60 * 1000;

export interface HoldTimerProps {
  type: BookingType;
  holdExpiresAt: string | null;
  /** Called once when the countdown reaches 0. */
  onExpire: () => void;
}

/** FLT-22 / HTL-18: the 10-minute hold, counted down every second. */
export function HoldTimer({ type, holdExpiresAt, onExpire }: HoldTimerProps) {
  const [now, setNow] = useState(() => Date.now());
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = holdRemainingMs(holdExpiresAt, now);

  useEffect(() => {
    if (remaining <= 0 && !expiredRef.current) {
      expiredRef.current = true;
      onExpireRef.current();
    }
  }, [remaining]);

  const urgent = remaining < URGENT_MS;
  const what = type === "flight" ? "Your seats are" : "Your rooms are";

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border px-4 py-3 text-sm",
        urgent
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : "border-brand-100 bg-brand-50 text-brand-800",
      )}
    >
      <Clock className="h-5 w-5 shrink-0" />
      <p>
        {what} held for{" "}
        <span
          className="font-semibold tabular-nums"
          aria-label={`${formatCountdown(remaining)} minutes`}
        >
          {formatCountdown(remaining)}
        </span>
        . Complete the payment before the time runs out.
      </p>
    </div>
  );
}
