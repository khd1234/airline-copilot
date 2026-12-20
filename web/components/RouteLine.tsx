import { PlaneIcon } from "@/components/icons";
import { cityOf, duration, timeOf } from "@/lib/format";

type Props = {
  origin: string;
  destination: string;
  departure: string;
  arrival: string;
  /** "lg" shows city names and bigger times (booking page); "md" is for lists. */
  size?: "md" | "lg";
};

/** Departure time and airport, a line with the duration, arrival time and airport. */
export default function RouteLine({ origin, destination, departure, arrival, size = "md" }: Props) {
  const big = size === "lg";
  const timeCls = big ? "text-3xl" : "text-xl";

  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <div className="min-w-[3.25rem]">
        <div className={`${timeCls} font-semibold leading-none tracking-tight tabular-nums`}>
          {timeOf(departure)}
        </div>
        <div className="mt-1.5 text-xs font-medium text-muted">
          {origin}
          {big && <span className="font-normal"> · {cityOf(origin)}</span>}
        </div>
      </div>

      <div className="flex min-w-[4.5rem] flex-1 flex-col items-center gap-1">
        <span className="text-[11px] font-medium text-muted tabular-nums">
          {duration(departure, arrival)}
        </span>
        <div className="flex w-full items-center gap-1.5">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full border border-subtle" />
          <span className="h-px flex-1 bg-line-strong" />
          <PlaneIcon className="h-3.5 w-3.5 shrink-0 rotate-45 text-accent-text" />
          <span className="h-px flex-1 bg-line-strong" />
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-subtle" />
        </div>
        <span className="text-[11px] text-subtle">Non-stop</span>
      </div>

      <div className="min-w-[3.25rem] text-right">
        <div className={`${timeCls} font-semibold leading-none tracking-tight tabular-nums`}>
          {timeOf(arrival)}
        </div>
        <div className="mt-1.5 text-xs font-medium text-muted">
          {big && <span className="font-normal">{cityOf(destination)} · </span>}
          {destination}
        </div>
      </div>
    </div>
  );
}