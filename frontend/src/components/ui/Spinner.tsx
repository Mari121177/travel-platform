import { cn } from "@/lib/utils";
import { Globe, Plane } from "./icons";

export interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
}

const sizeClasses: Record<"sm" | "md", string> = {
  sm: "h-4 w-4 border-2",
  md: "h-5 w-5 border-2",
};

// Sizes for the plane-around-the-globe loader
const planeLoaderSizes = {
  lg: { box: "h-12 w-12", globe: "h-7 w-7", plane: "h-4 w-4", orbit: "inset-2" },
  xl: { box: "h-16 w-16", globe: "h-9 w-9", plane: "h-5 w-5", orbit: "inset-2.5" },
} as const;

// A small plane flying in circles around a globe
function PlaneLoader({
  size,
  className,
  label,
}: {
  size: keyof typeof planeLoaderSizes;
  className?: string;
  label: string;
}) {
  const s = planeLoaderSizes[size];
  return (
    <span
      role="status"
      aria-label={label}
      className={cn("relative inline-flex items-center justify-center", s.box, className)}
    >
      {/* faint dotted flight path */}
      <span
        aria-hidden="true"
        className={cn("absolute rounded-full border border-dashed border-current opacity-30", s.orbit)}
      />
      <Globe className={cn(s.globe, "opacity-90")} />
      {/* this layer rotates, carrying the plane around the globe */}
      <span
        aria-hidden="true"
        className="absolute inset-0 motion-safe:animate-spin [animation-duration:1.6s]"
      >
        <span className="absolute left-1/2 top-0 -translate-x-1/2">
          <Plane className={cn(s.plane, "rotate-45 fill-current")} />
        </span>
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Spinner({ size = "md", className, label = "Loading" }: SpinnerProps) {
  // Big loaders get the plane; small ones (inside buttons and text) keep the simple ring
  if (size === "lg") {
    return <PlaneLoader size="lg" className={className} label={label} />;
  }

  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "inline-block animate-spin rounded-full border-current border-r-transparent",
        sizeClasses[size],
        className,
      )}
    >
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function FullPageSpinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center px-4">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <PlaneLoader size="xl" className="text-brand-600" label={label} />
        <p className="text-sm font-medium">{label}</p>
      </div>
    </div>
  );
}
