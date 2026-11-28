"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Building } from "@/components/ui/icons";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { formatCurrency } from "@/lib/utils";
import { createRoom, type CreatedRoom, type RoomInput } from "../_lib/api";
import { RoomForm, type RoomFieldErrors } from "./RoomForm";

export function NewRoomClient() {
  const router = useRouter();
  const { user } = useAuth();
  const hotelId = user?.assignedProviderId ?? null;

  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string[] | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RoomFieldErrors>({});
  const [created, setCreated] = useState<CreatedRoom | null>(null);
  const [formKey, setFormKey] = useState(0); // a new key gives an empty form for "Add another"

  if (!hotelId) {
    return (
      <EmptyState
        icon={<Building className="h-6 w-6" />}
        title="No hotel assigned"
        description="Your account isn't linked to a hotel yet. Ask an administrator to assign one."
      />
    );
  }

  async function onSubmit(input: RoomInput) {
    if (!hotelId) return;
    setSaving(true);
    setServerError(null);
    setFieldErrors({});
    try {
      setCreated(await createRoom(hotelId, input));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Duplicate room number: show it under the field it belongs to
        setFieldErrors({ roomNumber: err.messages[0] });
      } else {
        setServerError(getErrorMessages(err));
      }
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    return (
      <Card>
        <CardContent className="space-y-4 py-6">
          <Alert variant="success" title={`Room ${created.roomNumber} was added`}>
            {created.type} · {created.beds} {created.beds === 1 ? "bed" : "beds"} · up to {created.maxOccupancy}{" "}
            {created.maxOccupancy === 1 ? "guest" : "guests"} · {formatCurrency(created.pricePerNight)} / night
          </Alert>
          <p className="text-sm text-slate-600">
            The room isn&apos;t bookable yet. Open dates for it so it shows up in search.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/moderator/hotel/availability" className={buttonClasses("primary")}>
              Open dates for this room
            </Link>
            <button
              type="button"
              className={buttonClasses("outline")}
              onClick={() => {
                setCreated(null);
                setFormKey((k) => k + 1);
              }}
            >
              Add another room
            </button>
            <button type="button" className={buttonClasses("ghost")} onClick={() => router.push("/moderator/hotel")}>
              Back to dashboard
            </button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Room details</CardTitle>
      </CardHeader>
      <CardContent>
        <RoomForm
          key={formKey}
          submitLabel="Add room"
          saving={saving}
          serverError={serverError}
          fieldErrors={fieldErrors}
          onSubmit={onSubmit}
          onCancel={() => router.push("/moderator/hotel")}
        />
      </CardContent>
    </Card>
  );
}