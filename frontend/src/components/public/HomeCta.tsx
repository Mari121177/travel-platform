"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth/AuthProvider";
import { homePathForRole } from "@/lib/auth/roles";

// The homepage "boarding pass" banner changes with who is looking at it:
// guests are invited to sign up, signed-in users get shortcuts instead.

const primary =
  "inline-flex items-center justify-center rounded-xl bg-white px-5 py-3 text-base font-semibold text-brand-800 transition hover:bg-brand-50";
const secondary =
  "inline-flex items-center justify-center rounded-xl border border-accent-300 bg-accent-300/10 px-5 py-3 text-base font-semibold text-white transition hover:bg-accent-300/20";

export function HomeCtaText() {
  const { user, status } = useAuth();
  if (status === "authenticated" && user) {
    const firstName = user.name.split(" ")[0];
    return (
      <p className="mt-2 text-sm text-brand-50/90">
        Welcome back, {firstName}. Pick up where you left off.
      </p>
    );
  }
  return (
    <p className="mt-2 text-sm text-brand-50/90">
      Create a free account and keep every booking and itinerary together.
    </p>
  );
}

export function HomeCtaActions() {
  const { user, status } = useAuth();

  // Same-size placeholders while the session loads, so the buttons don't jump
  if (status === "loading") {
    return (
      <>
        <span aria-hidden="true" className="h-12 rounded-xl bg-white/10" />
        <span aria-hidden="true" className="h-12 rounded-xl bg-white/5" />
      </>
    );
  }

  if (status === "authenticated" && user) {
    if (user.role !== "user") {
      // Admins and moderators: back to their own dashboard
      return (
        <>
          <Link href={homePathForRole(user.role)} className={primary}>
            Go to dashboard
          </Link>
          <Link href="/hotels" className={secondary}>
            Browse hotels
          </Link>
        </>
      );
    }
    return (
      <>
        <Link href="/itineraries/new" className={primary}>
          Plan an itinerary
        </Link>
        <Link href="/flights" className={secondary}>
          Search flights
        </Link>
      </>
    );
  }

  return (
    <>
      <Link href="/register" className={primary}>
        Create account
      </Link>
      <Link href="/login" className={secondary}>
        Log in
      </Link>
    </>
  );
}
