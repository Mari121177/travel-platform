"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Building } from "@/components/ui/icons";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { deleteRoom, listRooms, updateRoom, type Room, type RoomInput } from "../_lib/api";
import { AddRangeForm } from "./AddRangeForm";
import { RoomForm } from "./RoomForm";
import { RoomRanges } from "./RoomRanges";

const BACK = (
  <Link href="/moderator/hotel/rooms" className={buttonClasses("outline", "sm")}>
    All rooms
  </Link>
);

// HTL-05 (edit), HTL-06 (dates, deactivate, delete) for one room
export function EditRoomClient() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const hotelId = user?.assignedProviderId ?? null;

  const [room, setRoom] = useState<Room | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string[] | null>(null);

  // Details form
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);

  // Deactivate / reactivate
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string[] | null>(null);

  // Delete
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string[] | null>(null);
  const [mustDeactivate, setMustDeactivate] = useState(false);

  // There is no "get one room" endpoint, so load the list and pick this room
  const load = useCallback(async () => {
    if (!hotelId) return;
    setLoadError(null);
    try {
      const found = (await listRooms(hotelId)).find((r) => r._id === id);
      setRoom(found ?? null);
      setNotFound(!found);
    } catch (err) {
      setLoadError(getErrorMessages(err));
    }
  }, [hotelId, id]);

  useEffect(() => {
    void load();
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

  if (loadError) {
    return <ErrorState title="Couldn't load this room" messages={loadError} onRetry={() => void load()} />;
  }

  if (notFound) {
    return (
      <EmptyState
        icon={<Building className="h-6 w-6" />}
        title="Room not found"
        description="It may have been deleted, or it belongs to another hotel."
        action={BACK}
      />
    );
  }

  if (!room) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  const current = room; // a non-null copy for the functions below

  async function saveDetails(input: RoomInput) {
    if (!hotelId) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      // Only the fields the backend allows to change (HTL-05); bookings keep their old price
      const updated = await updateRoom(hotelId, current._id, {
        beds: input.beds,
        maxOccupancy: input.maxOccupancy,
        pricePerNight: input.pricePerNight,
      });
      setRoom(updated);
      setSaved(true);
    } catch (err) {
      setSaveError(getErrorMessages(err));
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus() {
    if (!hotelId) return;
    setStatusBusy(true);
    setStatusError(null);
    try {
      setRoom(await updateRoom(hotelId, current._id, { isActive: !current.isActive }));
      setConfirmStatus(false);
      setMustDeactivate(false);
    } catch (err) {
      // 409: upcoming Confirmed or Pending Payment reservations
      setStatusError(getErrorMessages(err));
    } finally {
      setStatusBusy(false);
    }
  }

  async function removeRoom() {
    if (!hotelId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteRoom(hotelId, current._id);
      router.push("/moderator/hotel/rooms");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Rooms that were ever reserved can't be deleted (HTL-06): offer to deactivate instead
        setConfirmDelete(false);
        setMustDeactivate(true);
      } else {
        setDeleteError(getErrorMessages(err));
      }
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Rooms"
        title={`Room ${room.roomNumber}`}
        description={`${room.type} · ${room.beds} ${room.beds === 1 ? "bed" : "beds"} · up to ${room.maxOccupancy} ${room.maxOccupancy === 1 ? "guest" : "guests"}`}
        actions={BACK}
      />

      {!room.isActive && (
        <Alert variant="warning" title="This room is inactive">
          It&apos;s hidden from search and can&apos;t be booked. Reactivate it below when it&apos;s ready.
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Room details</CardTitle>
          <CardDescription>
            Price changes apply to new bookings only; existing reservations keep the price they were booked at.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {saved && (
            <Alert variant="success" onDismiss={() => setSaved(false)}>
              Room {room.roomNumber} saved.
            </Alert>
          )}
          <RoomForm
            key={room._id}
            initial={room}
            lockIdentity
            submitLabel="Save changes"
            saving={saving}
            serverError={saveError}
            onSubmit={(input) => void saveDetails(input)}
          />
        </CardContent>
      </Card>

      <RoomRanges hotelId={hotelId} room={room} onChanged={setRoom} />

      {/* Reuses the Availability form, limited to this room; reload the ranges after adding */}
      <AddRangeForm
        key={`add-${room._id}`}
        hotelId={hotelId}
        rooms={[{ roomId: room._id, roomNumber: room.roomNumber, type: room.type, isActive: room.isActive, nights: [] }]}
        onAdded={() => void load()}
      />

      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
          <CardDescription>
            An inactive room is hidden from search and can&apos;t be booked, but keeps its history and dates.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {mustDeactivate && (
            <Alert variant="warning" title="This room can't be deleted">
              It has reservations, so it has to stay in the system. Deactivate it instead to stop new bookings.
            </Alert>
          )}
          {statusError && !confirmStatus && (
            <Alert variant="error" onDismiss={() => setStatusError(null)}>
              {statusError.join(" ")}
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge variant={room.isActive ? "success" : "neutral"}>{room.isActive ? "Active" : "Inactive"}</Badge>
            <Button
              variant={room.isActive ? "outline" : "primary"}
              onClick={() => {
                setStatusError(null);
                setConfirmStatus(true);
              }}
            >
              {room.isActive ? "Deactivate room" : "Reactivate room"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Delete room</CardTitle>
          <CardDescription>
            Only rooms that were never reserved can be deleted. This can&apos;t be undone.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-end">
          <Button
            variant="danger"
            onClick={() => {
              setDeleteError(null);
              setConfirmDelete(true);
            }}
          >
            Delete room
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmStatus}
        onClose={() => setConfirmStatus(false)}
        onConfirm={() => void changeStatus()}
        loading={statusBusy}
        variant={room.isActive ? "danger" : "primary"}
        title={room.isActive ? `Deactivate room ${room.roomNumber}?` : `Reactivate room ${room.roomNumber}?`}
        confirmLabel={room.isActive ? "Deactivate" : "Reactivate"}
        description={
          room.isActive
            ? "Guests won't be able to find or book it. Rooms with upcoming reservations can't be deactivated."
            : "It will appear in search again on the nights it's open."
        }
      >
        {statusError && <Alert variant="error">{statusError.join(" ")}</Alert>}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void removeRoom()}
        loading={deleting}
        title={`Delete room ${room.roomNumber}?`}
        confirmLabel="Delete"
        description="The room and all its dates will be removed for good."
      >
        {deleteError && <Alert variant="error">{deleteError.join(" ")}</Alert>}
      </ConfirmDialog>
    </div>
  );
}