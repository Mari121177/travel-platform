"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export interface HoldCountdownProps {
  holdExpiresAt: string;
  /** Called once when the countdown reaches zero. */
  onExpired?: () => void;
}

export function HoldCountdown({ holdExpiresAt, onExpired }: HoldCountdownProps) {
  const target = useMemo(() => new Date(holdExpiresAt).getTime(), [holdExpiresAt]);
  const [now, setNow] = useState(() => Date.now());
  const expiredRef = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const remaining = Math.max(0, target - now);

  useEffect(() => {
    if (remaining === 0 && !expiredRef.current) {
      expiredRef.current = true;
      onExpired?.();
    }
  }, [remaining, onExpired]);

  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return (
    <span className="font-mono font-semibold tabular-nums" role="timer" aria-live="off">
      {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
    </span>
  );
}
