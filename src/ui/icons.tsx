// Inline SVG icon set — no emoji, no icon-font dependency. Every icon inherits
// `currentColor` so it can be tinted by CSS. Species icons are simple, confident
// silhouettes; transport and season icons are crisp geometric marks.

import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function svg(size: number, rest: SVGProps<SVGSVGElement>, children: ReactNode) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {children}
    </svg>
  );
}

// ---- Transport / UI ----
export const PlayIcon = ({ size = 16, ...p }: IconProps) =>
  svg(size, p, <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />);

export const PauseIcon = ({ size = 16, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <rect x="6.5" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="14.1" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
    </>
  ));

export const StepIcon = ({ size = 16, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M7 5.5v13l9-6.5z" fill="currentColor" stroke="none" />
      <rect x="16.5" y="5.5" width="2.6" height="13" rx="1" fill="currentColor" stroke="none" />
    </>
  ));

export const ResetIcon = ({ size = 16, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M4 12a8 8 0 1 0 2.5-5.8" />
      <path d="M3.5 4.5v4h4" />
    </>
  ));

export const ExpandIcon = ({ size = 16, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </>
  ));

export const CloseIcon = ({ size = 16, ...p }: IconProps) =>
  svg(size, p, (
    <path d="M18 6 6 18M6 6l12 12" />
  ));

// Chevron pointing right; rotated 90° via CSS when a section is open.
export const ChevronIcon = ({ size = 12, ...p }: IconProps) =>
  svg(size, p, <path d="M9 6l6 6-6 6" strokeWidth={2} />);

// Chain link — "copy shareable link".
export const LinkIcon = ({ size = 14, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M9.5 14.5l5-5" />
      <path d="M8 11l-2 2a3.2 3.2 0 0 0 4.5 4.5l2-2" />
      <path d="M16 13l2-2a3.2 3.2 0 0 0-4.5-4.5l-2 2" />
    </>
  ));

// Compass / guided-tour marker.
export const TourIcon = ({ size = 14, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" fill="currentColor" stroke="none" />
    </>
  ));

// ---- Seasons ----
export const WinterIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M12 3v18M3.3 7.5l17.4 9M20.7 7.5l-17.4 9" />
    </>
  ));

export const SpringIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M12 21v-7" />
      <path d="M12 14c0-3 2.4-5.4 5.4-5.4C17.4 11.6 15 14 12 14z" />
      <path d="M12 14c0-3-2.4-5.4-5.4-5.4C6.6 11.6 9 14 12 14z" />
    </>
  ));

export const SummerIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1" />
    </>
  ));

export const FallIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M12 20c5-1 8-4.5 8-9 0-1.6-.5-3-1.3-4-2.7 0-5 .8-6.7 2.4C10.3 6.8 8 6 5.3 6 4.5 7 4 8.4 4 10c0 4.5 3 8 8 9z" />
      <path d="M12 20V9" />
    </>
  ));

// ---- Species silhouettes ----
const CanidIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <path
      d="M3 7l2.2 1.2L7 6l1 2.6 4.5.4 3.4-2.2-.6 2.6 2.7 1.2-2 1.6.2 4.4c0 .7-.5 1.2-1.2 1.2H7.4c-.7 0-1.3-.5-1.4-1.2L5 11.5 3.2 9.8z"
      fill="currentColor"
      stroke="none"
    />
  ));

const RodentIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path
        d="M14.5 9.5a4.5 4.5 0 1 0 0 6.3c1 .2 2 .2 3 0 1.5-.3 2.5-1.4 2.5-2.9 0-1.6-1.2-2.8-2.8-3-.9-.3-1.8-.4-2.7-.4z"
        fill="currentColor"
        stroke="none"
      />
      <circle cx="6.4" cy="9.3" r="2" fill="currentColor" stroke="none" />
      <path d="M19.5 13c1.6 0 2.8.8 3 2.4" />
    </>
  ));

const SquirrelIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <path
      d="M9 5.5c-2.3 0-4 1.7-4 4 0 1.6 1 3 2.4 3.6l-.4 3.4c0 .8.6 1.5 1.5 1.5h4c.8 0 1.5-.7 1.5-1.5 0-1-.7-1.7-1.6-1.8 1-1 1.6-2.4 1.6-3.9 0 2.6 1.6 3.7 3.2 3.7 1.3 0 2.3-1 2.3-2.6 0-3.4-2.7-6-6.2-6-1.4 0-2.7.4-3.8 1z"
      fill="currentColor"
      stroke="none"
    />
  ));

const RabbitIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M9 9.5C8 7 7.4 4.5 7.6 3c1.6.2 2.8 2.2 3.2 4.8" fill="currentColor" stroke="none" />
      <path d="M13.2 9.6c.4-2.7 1.6-4.7 3.2-5 .2 1.6-.4 4.2-1.6 6.6" fill="currentColor" stroke="none" />
      <path
        d="M12 9c-3 0-5.4 2.2-5.4 5 0 2.4 1.8 4.4 4.2 4.8.3 1 .5 1.6 1.2 1.6.6 0 .9-.6 1.2-1.6 2.4-.4 4.2-2.4 4.2-4.8 0-2.8-2.4-5-5.4-5z"
        fill="currentColor"
        stroke="none"
      />
    </>
  ));

const RaccoonIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path
        d="M8.5 8C6 8 4 10 4 12.6c0 2.3 1.6 4.2 3.8 4.6.3.9.5 1.4 1.2 1.4.5 0 .8-.4 1-1h4c.2.6.5 1 1 1 .7 0 .9-.5 1.2-1.4 2.2-.4 3.8-2.3 3.8-4.6C21 10 19 8 16.5 8c-1.3-1.5-2.7-2.2-4-2.2S9.8 6.5 8.5 8z"
        fill="currentColor"
        stroke="none"
      />
      <circle cx="9.6" cy="12.4" r="1" fill="var(--bg, #0c0f14)" stroke="none" />
      <circle cx="14.4" cy="12.4" r="1" fill="var(--bg, #0c0f14)" stroke="none" />
    </>
  ));

const SkunkIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path
        d="M5 16.5C5 13 7.5 10 11 10c2.8 0 5 1.8 5.6 4.3"
        strokeWidth="2.4"
      />
      <path d="M11 10c-.3-2.6.6-4.8 2-5.6.8 1.2 1.1 3 .8 5" fill="currentColor" stroke="none" />
      <path d="M16.5 14.3c1.6-.5 3-1.8 3.3-3.6 1 .6 1.6 1.8 1.4 3.2-.2 1.6-1.6 2.8-3.3 2.9" fill="currentColor" stroke="none" />
      <circle cx="5.2" cy="16.6" r="1.6" fill="currentColor" stroke="none" />
    </>
  ));

const RaptorIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <path
      d="M12 7c-.9 0-1.6.7-1.6 1.6 0 .3.1.6.2.8L2 11.5c2.6 1.2 5.6 1.4 8.2.6l-.6 6.4 2.4-2 2.4 2-.6-6.4c2.6.8 5.6.6 8.2-.6l-8.6-2.1c.1-.2.2-.5.2-.8C13.6 7.7 12.9 7 12 7z"
      fill="currentColor"
      stroke="none"
    />
  ));

const OwlIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path d="M6 6.5l2.4 2M18 6.5l-2.4 2" />
      <path
        d="M12 5.5c-3.6 0-6.2 2.8-6.2 6.6 0 4 2.7 6.9 6.2 6.9s6.2-2.9 6.2-6.9c0-3.8-2.6-6.6-6.2-6.6z"
        fill="currentColor"
        stroke="none"
      />
      <circle cx="9.4" cy="11.4" r="1.9" fill="var(--bg, #0c0f14)" stroke="none" />
      <circle cx="14.6" cy="11.4" r="1.9" fill="var(--bg, #0c0f14)" stroke="none" />
      <circle cx="9.4" cy="11.4" r="0.7" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="11.4" r="0.7" fill="currentColor" stroke="none" />
      <path d="M12 13.4l-1 1.4h2z" fill="var(--bg, #0c0f14)" stroke="none" />
    </>
  ));

const BirdIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path
        d="M14.5 6.2c-2.2 0-4 1.6-4.3 3.7L4 12l5.3.8c.4 1.9 1.7 3.2 3.5 3.6l-1.3 3.4h2.2l1-3.3c2-.4 3.5-2.2 3.5-4.4 0-3-2-5.9-3.7-5.9z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M16 4l5 2-5 1.6" stroke="currentColor" />
    </>
  ));

const LizardIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <path
      d="M4 6c2.4-.2 3.8 1 4.4 2.6.7-.4 1.5-.6 2.3-.6 1.7 0 3.1.9 3.8 2.3.6-.3 1.2-.5 1.9-.5 2 0 3.4 1.5 3.4 3.6 0 .6-.5 1-1 1-.6 0-1-.5-1-1 0-.9-.5-1.4-1.4-1.4-.8 0-1.4.4-1.7 1.1-.6 1.5-2 2.5-3.7 2.5-1.2 0-2.3-.5-3-1.4-.7 1.7-2.2 2.9-4 3.1-.6 0-1-.4-1-1 0-.5.4-.9.9-1 1.6-.2 2.7-1.4 2.7-3 0-1.7-1.3-3-3-3-.5 0-1 .2-1.4.4C2.9 9 2.4 7 4 6z"
      fill="currentColor"
      stroke="none"
    />
  ));

const SalamanderIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <path
      d="M3.5 8c1.8 0 2.8 1.1 3.3 2.4.6-.5 1.3-.8 2.1-.8 1.4 0 2.6.8 3.2 2 .5-.4 1.1-.6 1.8-.6 1.2 0 2.2.6 2.8 1.6.4-.3.9-.5 1.5-.5 1.5 0 2.5 1 2.5 2.5 0 .6-.5 1-1 1s-1-.4-1-1c0-.4-.2-.6-.6-.6-.5 0-.8.3-1 .8-.5 1.2-1.7 2-3.1 2-1 0-1.9-.4-2.5-1.1-.6 1.2-1.8 2-3.2 2-1 0-1.9-.4-2.5-1.1-.6.7-1.4 1.1-2.4 1.1-.6 0-1-.4-1-1s.4-1 1-1c.7 0 1.2-.5 1.2-1.2 0-1.3-1-2.3-2.3-2.3-.6 0-1-.4-1-1 0-2 1-3.5 2.5-3.5z"
      fill="currentColor"
      stroke="none"
    />
  ));

// Long-legged wading shorebird (sandpiper/willet) — probing bill, thin legs.
const WaderIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path
        d="M9 7.5c2.4 0 4.3 1.6 4.9 3.8l3.2 1.1-3 .8c-.2 1-.7 1.9-1.4 2.6"
        fill="none"
      />
      <path
        d="M9 7.5c-2 0-3.6 1.5-3.6 3.4 0 1.5 1 2.8 2.4 3.2l.2.1"
        fill="none"
      />
      <path d="M7.8 14.4l-1 4M10.2 14.6l1 3.8" />
      <path d="M5.6 8.2l-2.4-1.1" />
      <circle cx="7.7" cy="8.2" r="0.6" fill="currentColor" stroke="none" />
    </>
  ));

// Compact diving duck (bufflehead) on the water.
const DuckIcon = ({ size = 18, ...p }: IconProps) =>
  svg(size, p, (
    <>
      <path
        d="M6.5 11.5c0-2.6 2.1-4.6 4.7-4.6 1.4 0 2.6.6 3.5 1.5l2.4-1-.9 2.3c.3.6.5 1.2.5 1.9 0 2.6-2.2 4.4-5 4.4s-5.2-1.8-5.2-4.4z"
        fill="currentColor"
        stroke="none"
      />
      <circle cx="14.2" cy="9.4" r="0.7" fill="var(--bg, #0c0f14)" stroke="none" />
      <path d="M3 17.5c1.5.9 3 .9 4.5 0 1.5.9 3 .9 4.5 0 1.5.9 3 .9 4.5 0" />
    </>
  ));

const SPECIES_ICONS: Record<string, (p: IconProps) => JSX.Element> = {
  wader: WaderIcon,
  duck: DuckIcon,
  canid: CanidIcon,
  rodent: RodentIcon,
  squirrel: SquirrelIcon,
  rabbit: RabbitIcon,
  raccoon: RaccoonIcon,
  skunk: SkunkIcon,
  raptor: RaptorIcon,
  owl: OwlIcon,
  bird: BirdIcon,
  lizard: LizardIcon,
  salamander: SalamanderIcon,
};

export function SpeciesIcon({ icon, size = 18, ...rest }: { icon: string } & IconProps) {
  const Cmp = SPECIES_ICONS[icon] ?? RodentIcon;
  return <Cmp size={size} {...rest} />;
}

const SEASON_ICONS = {
  winter: WinterIcon,
  spring: SpringIcon,
  summer: SummerIcon,
  fall: FallIcon,
} as const;

export function SeasonIcon({ season, size = 18, ...rest }: { season: keyof typeof SEASON_ICONS } & IconProps) {
  const Cmp = SEASON_ICONS[season];
  return <Cmp size={size} {...rest} />;
}
