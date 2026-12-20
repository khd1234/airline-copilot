import { CheckIcon } from "@/components/icons";

const STEPS = ["Search", "Passengers", "Payment", "Confirmed"];

/**
 * Booking progress. `current` is the index of the active step (0-3).
 * Pass STEPS.length (4) to show every step as done.
 */
export default function Stepper({ current }: { current: number }) {
  return (
    <ol className="mb-8 flex items-center" aria-label="Booking progress">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex flex-1 items-center last:flex-none">
            <div className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  done
                    ? "bg-accent text-white"
                    : active
                      ? "border-2 border-accent bg-surface text-accent-text"
                      : "border border-line-strong bg-surface text-subtle"
                }`}
              >
                {done ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span
                className={`hidden text-[13px] font-medium sm:inline ${
                  active ? "text-fg" : done ? "text-muted" : "text-subtle"
                }`}
              >
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <span
                className={`mx-3 h-px flex-1 ${done ? "bg-accent" : "bg-line-strong"}`}
                aria-hidden="true"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}