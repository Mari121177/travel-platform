"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { ApiError, getErrorMessage } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { Button } from "@/components/ui/Button";

type FavType = "hotel" | "itinerary";

async function isAlreadySaved(type: FavType, targetId: string) {
  for (let page = 1; page <= 10; page++) {
    const raw = await api.get<{
      items?: { type?: string; targetId?: string }[];
      totalPages?: number;
    }>("/favorites", { query: { page } });
    if (raw.items?.some((f) => f.type === type && f.targetId === targetId))
      return true;
    if (page >= (raw.totalPages ?? 1)) break;
  }
  return false;
}

export function FavouriteButton({
  type,
  targetId,
}: {
  type: FavType;
  targetId: string;
}) {
  const { status } = useAuth();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    isAlreadySaved(type, targetId)
      .then((v) => !cancelled && setSaved(v))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [status, type, targetId]);

  if (status === "guest") {
    return (
      <Link href="/login" className={buttonClasses("outline", "md")}>
        Log in to save
      </Link>
    );
  }
  if (status === "loading") return null;

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      if (saved) {
        await api.delete(`/favorites/${type}/${targetId}`);
        setSaved(false);
      } else {
        await api.post("/favorites", { type, targetId });
        setSaved(true);
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setSaved(true);
      else setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <Button
        variant={saved ? "secondary" : "outline"}
        loading={busy}
        onClick={() => void toggle()}
        aria-pressed={saved}
      >
        {saved ? "★ Saved" : "☆ Save to favourites"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}