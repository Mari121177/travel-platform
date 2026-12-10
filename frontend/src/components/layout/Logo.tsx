import Link from "next/link";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";

export interface LogoProps {
  href?: string;
  compact?: boolean;
  variant?: "dark" | "light";
  className?: string;
}

// B1 logo mark: serif "T" with a dotted flight path and a small plane
function LogoMark() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" className="h-full w-full">
      <path
        fill="currentColor"
        d="M11 10 H33 V17.5 H31.4 Q30.8 13.6 26.6 13.3 H24.4 V31.2 Q24.6 33.2 27.4 33.5 V35 H16.6 V33.5 Q19.4 33.2 19.6 31.2 V13.3 H17.4 Q13.2 13.6 12.6 17.5 H11 Z"
      />
      <path
        d="M6 34 Q 21 41 37.5 12.5"
        fill="none"
        className="stroke-brand-300"
        strokeWidth="1.5"
        strokeDasharray="2.5 3"
        strokeLinecap="round"
      />
      <g transform="translate(38.5 10.5) rotate(-60) scale(0.2)" className="fill-brand-300">
        <path d="M32 0 C32 -3 28 -4 24 -4 L-26 -3.5 C-31 -3 -34 -1.2 -35 0 C-34 1.2 -31 3 -26 3.5 L24 4 C28 4 32 3 32 0Z" />
        <polygon points="6,-3 -8,-30 -14,-30 -6,-3" />
        <polygon points="6,3 -8,30 -14,30 -6,3" />
        <polygon points="-22,-2 -29,-12 -33,-12 -29,-2" />
        <polygon points="-22,2 -29,12 -33,12 -29,2" />
      </g>
    </svg>
  );
}

export function Logo({
  href = "/",
  compact = false,
  variant = "dark",
  className,
}: LogoProps) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5", className)}
    >
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl",
          variant === "dark"
            ? "bg-brand-600 text-white shadow-sm"
            : "bg-white/10 text-white ring-1 ring-white/20",
        )}
      >
        <LogoMark />
      </span>
      {!compact && (
        <span
          className={cn(
            "font-display text-xl font-bold tracking-normal",
            variant === "dark" ? "text-ink" : "text-white",
          )}
        >
          {siteConfig.name}
        </span>
      )}
    </Link>
  );
}
