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

export function HomeCta() {
  const { status } = useAuth();
  // The banner only makes sense for visitors who do not have an account yet.
  if (status !== "guest") return null;

  return (
    <section className="container-page py-14 sm:py-16">
      <div className="relative grid overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 text-white shadow-card sm:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="p-8 sm:p-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent-300">
            Boarding pass · Tripelle
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            Ready to plan your next trip?
          </h2>
          <HomeCtaText />
          <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-accent-300">From</p>
              <p className="text-sm font-black uppercase tracking-wide">Anywhere</p>
            </div>
            <svg width="70" height="16" viewBox="0 0 70 16" aria-hidden="true" className="mb-1 fill-brand-300">
              <path d="M2 8 H54" className="stroke-brand-300" strokeWidth="1.5" strokeDasharray="3 4" />
              <g transform="translate(62 8) scale(0.22)">
                <path d="M32 0 C32 -3 28 -4 24 -4 L-26 -3.5 C-31 -3 -34 -1.2 -35 0 C-34 1.2 -31 3 -26 3.5 L24 4 C28 4 32 3 32 0Z" />
                <polygon points="6,-3 -8,-30 -14,-30 -6,-3" />
                <polygon points="6,3 -8,30 -14,30 -6,3" />
                <polygon points="-22,-2 -29,-12 -33,-12 -29,-2" />
                <polygon points="-22,2 -29,12 -33,12 -29,2" />
              </g>
            </svg>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-accent-300">To</p>
              <p className="text-sm font-black uppercase tracking-wide">Everywhere</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-accent-300">Seat</p>
              <p className="text-sm font-black uppercase tracking-wide">Yours</p>
            </div>
          </div>
        </div>

        <div className="relative flex flex-col justify-center gap-3 border-t-2 border-dashed border-accent-300/50 bg-white/5 p-6 sm:border-l-2 sm:border-t-0 sm:p-8">
          <span aria-hidden="true" className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-canvas" />
          <span aria-hidden="true" className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-canvas sm:-bottom-3 sm:-left-3 sm:right-auto sm:top-auto" />
          <p className="text-center text-[10px] font-bold uppercase tracking-[0.14em] text-accent-300">
            Admit one traveller
          </p>
          <HomeCtaActions />
        </div>
      </div>
    </section>
  );
}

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
