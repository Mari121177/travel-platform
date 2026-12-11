"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { ApiError, getErrorMessage } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { Button } from "@/components/ui/Button";
import { Heart } from "@/components/ui/icons";

type FavType = "hotel" | "itinerary";

async function isAlreadySaved(type: FavType, targetId: string) {
  // Check every page: favourites are returned newest first, 10 per page.
  let page = 1;
  let totalPages = 1;
  do {
    const raw = await api.get<{
      items?: { type?: string; targetId?: string }[];
      totalPages?: number;
    }>("/favorites", { query: { page } });
    if (raw.items?.some((f) => f.type === type && f.targetId === targetId))
      return true;
    totalPages = raw.totalPages ?? 1;
    page += 1;
  } while (page <= totalPages);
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
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    setChecking(true);
    isAlreadySaved(type, targetId)
      .then((v) => {
        if (!cancelled) setSaved(v);
      })
      .catch(() => undefined) // a duplicate save is handled by the 409 below
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, type, targetId]);

  if (status === "guest") {
    return (
      <Link href="/login" className={buttonClasses("outline", "md")}>
        <Heart className="h-4 w-4" />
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
        await api.delete(
          `/favorites/${type}/${encodeURIComponent(targetId)}`,
        );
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
        disabled={checking}
        onClick={() => void toggle()}
        aria-pressed={saved}
        aria-label={saved ? "Remove from favourites" : "Save to favourites"}
      >
        {/* Filled heart = saved */}
        <Heart
          className="h-4 w-4"
          fill={saved ? "currentColor" : "none"}
        />
        {saved ? "Saved" : "Save"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}