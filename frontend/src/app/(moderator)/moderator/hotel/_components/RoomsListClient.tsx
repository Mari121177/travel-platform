"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Building } from "@/components/ui/icons";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";
import { formatCurrency } from "@/lib/utils";
import { formatNight, listRooms, todayIso, type Room } from "../_lib/api";

// "Open until 31 Jan 2027", or a warning when no future night is open
function openUntil(room: Room): string | null {
  const today = todayIso();
  const ends = room.availabilityRanges.map((r) => r.end).filter((end) => end >= today);
  if (ends.length === 0) return null;
  const last = ends.sort()[ends.length - 1];
  return formatNight(last);
}

// HTL-03, HTL-05, HTL-06: every room of the hotel, active and inactive
export function RoomsListClient() {
  const { user } = useAuth();
  const hotelId = user?.assignedProviderId ?? null;

  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [error, setError] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    if (!hotelId) return;
    setError(null);
    setRooms(null);
    try {
      setRooms(await listRooms(hotelId));
    } catch (err) {
      setError(getErrorMessages(err));
    }
  }, [hotelId]);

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

  if (error) {
    return <ErrorState title="Couldn't load your rooms" messages={error} onRetry={() => void load()} />;
  }

  if (!rooms) {
    return <TableSkeleton rows={4} columns={6} />;
  }

  if (rooms.length === 0) {
    return (
      <EmptyState
        icon={<Building className="h-6 w-6" />}
        title="No rooms yet"
        description="Add your first room, then open its dates so guests can book it."
        action={
          <Link href="/moderator/hotel/rooms/new" className={buttonClasses("primary")}>
            Add a room
          </Link>
        }
      />
    );
  }

  const active = rooms.filter((r) => r.isActive).length;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">
        {rooms.length} {rooms.length === 1 ? "room" : "rooms"}, {active} active. Inactive rooms are hidden from search
        and can&apos;t be booked.
      </p>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Room</th>
                <th scope="col" className="px-4 py-3 font-semibold">Beds</th>
                <th scope="col" className="px-4 py-3 font-semibold">Max guests</th>
                <th scope="col" className="px-4 py-3 font-semibold">Price / night</th>
                <th scope="col" className="px-4 py-3 font-semibold">Open dates</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rooms.map((room) => {
                const until = openUntil(room);
                return (
                  <tr key={room._id} className={room.isActive ? "" : "text-slate-500"}>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-ink">{room.roomNumber}</span>
                      <span className="block text-xs text-slate-500">{room.type}</span>
                    </td>
                    <td className="px-4 py-3">{room.beds}</td>
                    <td className="px-4 py-3">{room.maxOccupancy}</td>
                    <td className="px-4 py-3">{formatCurrency(room.pricePerNight)}</td>
                    <td className="px-4 py-3">
                      {until ? (
                        `Open until ${until}`
                      ) : (
                        <Badge variant="warning">No open dates</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={room.isActive ? "success" : "neutral"}>
                        {room.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/moderator/hotel/rooms/${room._id}`}
                        className={buttonClasses("outline", "sm")}
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}