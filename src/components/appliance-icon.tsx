import type { ReactNode } from "react";

// Line icons for product placeholders and category tiles (ported from legacy/src/ui.js).
const ICONS: Record<string, ReactNode> = {
  fridge: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2" />
      <path d="M6 9.5h12M9 5.5v2M9 12.5v3" />
    </>
  ),
  wash: (
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="2" />
      <circle cx="12" cy="13.5" r="5" />
      <path d="M7 6h2M15 6h2" />
    </>
  ),
  cooker: (
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="2" />
      <path d="M4 8h16" />
      <rect x="7" y="11" width="10" height="7" rx="1" />
      <path d="M8 5.2h0M12 5.2h0M16 5.2h0" strokeLinecap="round" strokeWidth="2.4" />
    </>
  ),
  dish: (
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="2" />
      <path d="M4 7h16M8 4.8h3" />
      <path d="M8 17c1-2 2-3 4-3s3 1 4 3" />
    </>
  ),
  hob: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="8" cy="12" r="2.5" />
      <circle cx="16" cy="12" r="2.5" />
    </>
  ),
  hood: (
    <>
      <path d="M9 2.5h6v6l5 6H4l5-6z" />
      <path d="M4 14.5h16v3H4z" />
    </>
  ),
  oven: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 8h18" />
      <rect x="6" y="11" width="12" height="7" rx="1" />
    </>
  ),
  micro: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <rect x="5" y="8" width="10" height="8" rx="1" />
      <path d="M18 9v0M18 12v0M18 15v0" strokeLinecap="round" strokeWidth="2.2" />
    </>
  ),
  vac: (
    <>
      <circle cx="8" cy="17" r="4" />
      <path d="M11 14 19 3" />
      <path d="M17 3h4" />
    </>
  ),
  kettle: (
    <>
      <path d="M6 9h11l-1 11H7z" />
      <path d="M17 11h1.5a2 2 0 0 1 0 4H17" />
      <path d="M9 9V6a3 3 0 0 1 6 0" />
    </>
  ),
  heat: (
    <>
      <rect x="3" y="5" width="18" height="12" rx="2" />
      <path d="M7 8v6M10 8v6M13 8v6M16 8v6M6 17v3M18 17v3" />
    </>
  ),
  ac: (
    <>
      <rect x="2.5" y="5" width="19" height="8" rx="2" />
      <path d="M5.5 10h13" />
      <path d="M8 16c0 2-1 3-1 3M12 16v3M16 16c0 2 1 3 1 3" />
    </>
  ),
};

export function ApplianceIcon({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {ICONS[name] ?? ICONS.fridge}
    </svg>
  );
}
