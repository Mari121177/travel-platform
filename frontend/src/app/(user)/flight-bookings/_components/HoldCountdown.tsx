"use client";

import { useEffect, useState } from "react";

export function HoldCountdown({
  expiresAt,
  onExpire,
}: {
  expiresAt: string;
  onExpire?: () => void;
}) {
  const target = new Date(expiresAt).getTime();
  const [remaining, setRemaining] = useState(() => target - Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      const left = target - Date.now();
      setRemaining(left);
      if (left <= 0) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [target, onExpire]);

  if (remaining <= 0) {
    return <span className="font-semibold text-red-600">Hold expired</span>;
  }
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return (
    <span className="font-semibold text-amber-700">
      {minutes}:{String(seconds).padStart(2, "0")} left to pay
    </span>
  );
}