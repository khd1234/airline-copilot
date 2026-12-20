import type { ReactNode } from "react";

type IconProps = { className?: string };

// Small stroke icon set (24x24 grid, 2px stroke). Inline so there are no extra dependencies.
function makeIcon(children: ReactNode) {
  return function Icon({ className = "h-4 w-4" }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        {children}
      </svg>
    );
  };
}

export const PlaneIcon = makeIcon(
  <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
);
export const ArrowRightIcon = makeIcon(<path d="M5 12h14M12 5l7 7-7 7" />);
export const ArrowUpIcon = makeIcon(<path d="M12 19V5M5 12l7-7 7 7" />);
export const SwapIcon = makeIcon(<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4" />);
export const CheckIcon = makeIcon(<path d="M20 6 9 17l-5-5" />);
export const XIcon = makeIcon(<path d="M18 6 6 18M6 6l12 12" />);
export const PlusIcon = makeIcon(<path d="M12 5v14M5 12h14" />);
export const ChevronRightIcon = makeIcon(<path d="m9 18 6-6-6-6" />);
export const ChevronDownIcon = makeIcon(<path d="m6 9 6 6 6-6" />);
export const LogOutIcon = makeIcon(
  <>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5M21 12H9" />
  </>
);
export const ShieldCheckIcon = makeIcon(
  <>
    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    <path d="m9 12 2 2 4-4" />
  </>
);
export const SparklesIcon = makeIcon(
  <>
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
    <path d="M19 15v4M17 17h4" />
  </>
);
export const AlertIcon = makeIcon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v4M12 16h.01" />
  </>
);
export const InfoIcon = makeIcon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4M12 8h.01" />
  </>
);
export const CheckCircleIcon = makeIcon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="m8.5 12.5 2.5 2.5 4.5-5" />
  </>
);
export const ClockIcon = makeIcon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>
);
export const SearchIcon = makeIcon(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>
);
export const TicketIcon = makeIcon(
  <path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1zM13 5v14" />
);
export const UserIcon = makeIcon(
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </>
);

/** The product mark: a plane on an accent tile. */
export function LogoMark({ className = "h-8 w-8" }: IconProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg bg-accent text-white shadow-sm ${className}`}
      aria-hidden="true"
    >
      <PlaneIcon className="h-[55%] w-[55%] rotate-45" />
    </span>
  );
}