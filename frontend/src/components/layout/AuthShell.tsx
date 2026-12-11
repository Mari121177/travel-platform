"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FullPageSpinner } from "@/components/ui/Spinner";
import { Sparkles } from "@/components/ui/icons";
import { useAuth } from "@/lib/auth/AuthProvider";
import { safeNextPath } from "@/lib/auth/redirect";
import { homePathForRole } from "@/lib/auth/roles";
import { Logo } from "./Logo";

// Decorative background: world landmarks, clouds and a plane in light purple
function SkylineBackground() {
  return (
    <svg
      viewBox="0 0 600 800"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {/* clouds */}
      <g fill="#ebe4f9" opacity="0.12">
        <ellipse cx="90" cy="270" rx="60" ry="18" />
        <ellipse cx="130" cy="258" rx="40" ry="22" />
        <ellipse cx="60" cy="262" rx="30" ry="16" />
        <ellipse cx="470" cy="360" rx="70" ry="20" />
        <ellipse cx="510" cy="346" rx="44" ry="24" />
        <ellipse cx="430" cy="352" rx="32" ry="16" />
        <ellipse cx="300" cy="560" rx="55" ry="15" />
        <ellipse cx="330" cy="550" rx="34" ry="18" />
      </g>

      {/* dotted flight route and the plane at its end */}
      <path
        d="M40 480 C 180 410, 330 450, 458 312"
        fill="none"
        stroke="#ac94f4"
        strokeWidth="2"
        strokeDasharray="4 8"
        opacity="0.55"
      />
      <g transform="translate(470 300) rotate(-47)" fill="#ac94f4">
        <path d="M32 0 C32 -3 28 -4 24 -4 L-26 -3.5 C-31 -3 -34 -1.2 -35 0 C-34 1.2 -31 3 -26 3.5 L24 4 C28 4 32 3 32 0Z" />
        <polygon points="6,-3 -8,-30 -14,-30 -6,-3" />
        <polygon points="6,3 -8,30 -14,30 -6,3" />
        <polygon points="-22,-2 -29,-12 -33,-12 -29,-2" />
        <polygon points="-22,2 -29,12 -33,12 -29,2" />
        <rect x="-6" y="-15.5" width="9" height="4" rx="2" />
        <rect x="-6" y="11.5" width="9" height="4" rx="2" />
      </g>

      {/* back row: small pyramid and Kingdom Centre (Riyadh) */}
      <g fill="#c8a4d4" opacity="0.22">
        <polygon points="120,800 175,725 230,800" />
        <path
          fillRule="evenodd"
          d="M500 800 L500 650 Q520 598 540 650 L540 800 Z M511 652 Q520 628 529 652 L529 668 L511 668 Z"
        />
      </g>

      {/* front row: Pyramids, Eiffel Tower, Big Ben, Burj Khalifa, Empire State, Tokyo Tower */}
      <g fill="#ac94f4" opacity="0.32">
        <polygon points="10,800 85,690 160,800" />
        <path
          fillRule="evenodd"
          d="M236 800 L254 758 L258 758 L264 700 L267 640 L269 590 L271 545 L273 590 L275 640 L278 700 L284 758 L288 758 L306 800 Z M259 800 Q271 772 283 800 Z"
        />
        <path d="M328 800 L328 640 L326 640 L341 598 L356 640 L354 640 L354 800 Z" />
        <polygon points="378,800 378,720 386,720 386,650 393,650 393,560 397,560 399,455 401,455 403,560 407,560 407,650 414,650 414,720 422,720 422,800" />
        <polygon points="440,800 440,700 447,700 447,662 453,662 453,632 457,632 457,610 459,602 460,572 461,602 463,610 463,632 467,632 467,662 473,662 473,700 480,700 480,800" />
        <path
          fillRule="evenodd"
          d="M556 800 L566 760 L568 760 L572 715 L574 680 L575 640 L577 680 L578 715 L582 760 L584 760 L594 800 Z M567 800 Q575 782 583 800 Z"
        />
        <rect x="0" y="796" width="600" height="4" />
      </g>
    </svg>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status !== "authenticated" || !user) return;

    if (user.mustChangePassword) {
      router.replace("/profile?password=required");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    const safeNext = safeNextPath(next, window.location.origin);

    router.replace(safeNext ?? homePathForRole(user.role));
  }, [status, user, router]);

  if (status === "loading") {
    return <FullPageSpinner label="Checking your session…" />;
  }

  if (status === "authenticated" && user) {
    return <FullPageSpinner label="Redirecting…" />;
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 p-10 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent-400/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-brand-300/20 blur-3xl" />
        <SkylineBackground />
        <div className="relative">
          <Logo variant="light" />
        </div>
        <div className="relative max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-50 ring-1 ring-white/20">
            <Sparkles className="h-3.5 w-3.5" />
            Plan less. Travel more.
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-tight text-white">
            Your whole trip, in one place.
          </h1>
          <p className="mt-4 text-brand-50/90">
            Search flights and hotels, build a day-by-day itinerary, keep your
            budget in check, and share the journey.
          </p>
        </div>
        <p className="relative text-xs text-brand-100/70">
          Software Project I · Winter 2026
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex justify-center lg:hidden">
            <Logo />
          </div>
          <div className="card-surface p-6 sm:p-8">{children}</div>
          <p className="mt-6 text-center text-xs text-slate-400">
            <Link href="/" className="transition hover:text-brand-700">
              ← Back to home
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
