"use client";

import { useState } from "react";
import { Compass } from "@/components/ui/icons";

/**
 * An image with a branded fallback. Missing upload files (for example images
 * uploaded on another teammate's machine) otherwise show the browser's
 * broken-image icon.
 */
export function SafeImage({
  src,
  alt,
  className,
  fallbackClassName,
  loading = "lazy",
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  loading?: "lazy" | "eager";
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={
          fallbackClassName ??
          `${className ?? ""} flex items-center justify-center bg-gradient-to-br from-brand-100 via-brand-50 to-slate-100`
        }
        role="img"
        aria-label={alt || "Image unavailable"}
      >
        <Compass className="h-8 w-8 text-brand-400" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={loading}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
