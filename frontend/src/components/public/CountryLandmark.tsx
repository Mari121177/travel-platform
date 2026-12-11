import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// One landmark drawing per country code, shown faintly on the destination cards.
// "small" landmarks are wide and low, so they get a shorter height.
const landmarks: Record<string, { viewBox: string; small?: boolean; shapes: ReactNode }> = {
  // Egypt: Pyramids of Giza
  EG: {
    viewBox: "0 140 250 120",
    small: true,
    shapes: (
      <>
        <polygon points="20,260 100,148 180,260" />
        <polygon points="140,260 192,190 244,260" />
      </>
    ),
  },
  // France: Eiffel Tower
  FR: {
    viewBox: "232 540 78 262",
    shapes: (
      <path
        fillRule="evenodd"
        d="M236 800 L254 758 L258 758 L264 700 L267 640 L269 590 L271 545 L273 590 L275 640 L278 700 L284 758 L288 758 L306 800 Z M259 800 Q271 772 283 800 Z"
      />
    ),
  },
  // Germany: Brandenburg Gate
  DE: {
    viewBox: "0 0 120 80",
    small: true,
    shapes: (
      <>
        <rect x="0" y="74" width="120" height="6" />
        <rect x="2" y="22" width="116" height="9" />
        <rect x="34" y="12" width="52" height="11" />
        <path d="M50 12 L54 4 L66 4 L70 12 Z" />
        <rect x="8" y="31" width="7" height="43" />
        <rect x="25" y="31" width="7" height="43" />
        <rect x="42" y="31" width="7" height="43" />
        <rect x="71" y="31" width="7" height="43" />
        <rect x="88" y="31" width="7" height="43" />
        <rect x="105" y="31" width="7" height="43" />
      </>
    ),
  },
  // Japan: Tokyo Tower
  JP: {
    viewBox: "552 636 46 166",
    shapes: (
      <path
        fillRule="evenodd"
        d="M556 800 L566 760 L568 760 L572 715 L574 680 L575 640 L577 680 L578 715 L582 760 L584 760 L594 800 Z M567 800 Q575 782 583 800 Z"
      />
    ),
  },
  // Saudi Arabia: Kingdom Centre (Riyadh)
  SA: {
    viewBox: "496 596 48 206",
    shapes: (
      <path
        fillRule="evenodd"
        d="M500 800 L500 650 Q520 598 540 650 L540 800 Z M511 652 Q520 628 529 652 L529 668 L511 668 Z"
      />
    ),
  },
  // United Arab Emirates: Burj Khalifa
  AE: {
    viewBox: "374 452 52 350",
    shapes: (
      <polygon points="378,800 378,720 386,720 386,650 393,650 393,560 397,560 399,455 401,455 403,560 407,560 407,650 414,650 414,720 422,720 422,800" />
    ),
  },
  // United Kingdom: London Eye
  GB: {
    viewBox: "8 0 84 100",
    shapes: (
      <>
        <path
          fillRule="evenodd"
          d="M14 42 A36 36 0 1 0 86 42 A36 36 0 1 0 14 42 Z M17 42 A33 33 0 1 0 83 42 A33 33 0 1 0 17 42 Z"
        />
          <rect x="49.4" y="8" width="1.2" height="68" transform="rotate(0.0 50 42)" />
          <rect x="49.4" y="8" width="1.2" height="68" transform="rotate(22.5 50 42)" />
          <rect x="49.4" y="8" width="1.2" height="68" transform="rotate(45.0 50 42)" />
          <rect x="49.4" y="8" width="1.2" height="68" transform="rotate(67.5 50 42)" />
          <rect x="49.4" y="8" width="1.2" height="68" transform="rotate(90.0 50 42)" />
          <rect x="49.4" y="8" width="1.2" height="68" transform="rotate(112.5 50 42)" />
          <rect x="49.4" y="8" width="1.2" height="68" transform="rotate(135.0 50 42)" />
          <rect x="49.4" y="8" width="1.2" height="68" transform="rotate(157.5 50 42)" />
          <circle cx="88.0" cy="42.0" r="2.4" />
          <circle cx="84.7" cy="57.5" r="2.4" />
          <circle cx="75.4" cy="70.2" r="2.4" />
          <circle cx="61.7" cy="78.1" r="2.4" />
          <circle cx="46.0" cy="79.8" r="2.4" />
          <circle cx="31.0" cy="74.9" r="2.4" />
          <circle cx="19.3" cy="64.3" r="2.4" />
          <circle cx="12.8" cy="49.9" r="2.4" />
          <circle cx="12.8" cy="34.1" r="2.4" />
          <circle cx="19.3" cy="19.7" r="2.4" />
          <circle cx="31.0" cy="9.1" r="2.4" />
          <circle cx="46.0" cy="4.2" r="2.4" />
          <circle cx="61.7" cy="5.9" r="2.4" />
          <circle cx="75.4" cy="13.8" r="2.4" />
          <circle cx="84.7" cy="26.5" r="2.4" />
        <circle cx="50" cy="42" r="4" />
        <polygon points="48,42 30,98 35,98 51,46" />
        <polygon points="52,42 70,98 65,98 49,46" />
        <rect x="24" y="97" width="52" height="3" />
      </>
    ),
  },
  // United States: Statue of Liberty
  US: {
    viewBox: "854 82 54 180",
    shapes: (
      <>
        <path d="M858 260 L864 204 L898 204 L904 260 Z M870 204 L873 140 L889 140 L892 204 Z M886 142 L886 102 L890 102 L890 142 Z M884 96 Q888 84 892 96 L890 102 L886 102 Z" />
        <circle cx="881" cy="132" r="7" />
        <path d="M874 128 L870 120 L877 125 Z M881 125 L881 115 L883 125 Z M888 128 L893 120 L886 125 Z" />
      </>
    ),
  },
};

// Shows the landmark for a country, or nothing if we don't have a drawing for it
export function CountryLandmark({ code, className }: { code: string; className?: string }) {
  const landmark = landmarks[code.toUpperCase()];
  if (!landmark) return null;

  return (
    <svg
      viewBox={landmark.viewBox}
      aria-hidden="true"
      focusable="false"
      className={cn(landmark.small ? "h-16" : "h-24", "w-auto", className)}
    >
      {landmark.shapes}
    </svg>
  );
}
