"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { Building } from "@/components/ui/icons";
import { getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { getMyHotel, type Hotel } from "../_lib/api";
import { PoliciesForm } from "./PoliciesForm";
import { ProfileForm } from "./ProfileForm";

// Loads the moderator's own hotel, then shows the two forms
export function HotelProfileClient() {
  const { user } = useAuth();
  const hotelId = user?.assignedProviderId ?? null; // GEN-13: the hotel this account manages

  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string[] | null>(null);

  const load = useCallback(() => {
    if (!hotelId) return;
    setLoading(true);
    setError(null);
    getMyHotel(hotelId)
      .then(setHotel)
      .catch((err) => setError(getErrorMessages(err)))
      .finally(() => setLoading(false));
  }, [hotelId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!hotelId) {
    return (
      <EmptyState
        icon={<Building className="h-6 w-6" />}
        title="No hotel assigned"
        description="Your account isn't linked to a hotel yet. Ask an administrator to assign one."
      />
    );
  }
  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }
  if (error || !hotel) {
    return <ErrorState title="Couldn't load your hotel" messages={error ?? undefined} onRetry={load} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Link href={`/hotels/${hotel._id}`} className={buttonClasses("outline", "sm")}>
          View public page
        </Link>
      </div>
      {/* Each form saves on its own and hands back the updated hotel */}
      <ProfileForm hotel={hotel} onSaved={setHotel} />
      <PoliciesForm hotel={hotel} onSaved={setHotel} />
    </div>
  );
}