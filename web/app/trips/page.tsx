"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AuthGate, { useSession } from "@/components/AuthGate";
import { ChevronRightIcon, PlaneIcon, TicketIcon } from "@/components/icons";
import StatusBadge from "@/components/StatusBadge";
import { Alert, btn, EmptyState, PageHeader, PageLoading } from "@/components/ui";
import { AuthError } from "@/lib/chat";
import { listBookings, type Booking } from "@/lib/api";
import { cityOf, dateShort, dateTile, inr, nowLocal, timeOf } from "@/lib/format";

function TripRow({ b }: { b: Booking }) {
  const tile = dateTile(b.departure);
  const dim = b.status === "CANCELLED";

  return (
    <li>
      <Link
        href={`/booking/${b.pnr}`}
        className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong hover:bg-surface-2/50"
      >
        <div
          className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-surface-2 ${
            dim ? "opacity-60" : ""
          }`}
          aria-hidden="true"
        >
          <span className="text-lg font-semibold leading-none tabular-nums">{tile.day}</span>
          <span className="mt-1 text-[11px] font-medium uppercase tracking-wide text-muted">{tile.month}</span>
        </div>

        <div className={`min-w-0 flex-1 ${dim ? "opacity-70" : ""}`}>
          <div className="flex items-center gap-2 font-semibold tracking-tight">
            <span>{cityOf(b.origin)}</span>
            <PlaneIcon className="h-3.5 w-3.5 shrink-0 rotate-45 text-accent-text" />
            <span>{cityOf(b.destination)}</span>
          </div>
          <div className="mt-1 truncate text-xs text-muted">
            {dateShort(b.departure)} · {timeOf(b.departure)} to {timeOf(b.arrival)} ·{" "}
            <span className="font-mono">{b.flight_no}</span> · {b.passengers.length}{" "}
            {b.passengers.length === 1 ? "passenger" : "passengers"}
          </div>
          <div className="mt-0.5 font-mono text-xs text-subtle">{b.pnr}</div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <StatusBadge status={b.status} />
          <span className="text-sm font-semibold tabular-nums">{inr(b.total_price_inr)}</span>
        </div>
        <ChevronRightIcon className="hidden h-4 w-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 sm:block" />
      </Link>
    </li>
  );
}

function TripsView() {
  const { expire } = useSession();
  const [trips, setTrips] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"upcoming" | "past" | null>(null);

  useEffect(() => {
    let cancelled = false;
    listBookings()
      .then((t) => !cancelled && setTrips(t))
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof AuthError) expire();
        else setError(e instanceof Error ? e.message : "Could not load trips");
      });
    return () => {
      cancelled = true;
    };
  }, [expire]);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!trips) return <PageLoading label="Loading trips..." />;

  const now = nowLocal();
  const isUpcoming = (b: Booking) => b.status !== "CANCELLED" && b.departure.slice(0, 16) >= now;
  const upcoming = trips.filter(isUpcoming).sort((a, b) => a.departure.localeCompare(b.departure));
  const rest = trips.filter((b) => !isUpcoming(b));   // server already returns newest first

  // Open on "Upcoming" unless there is nothing there but there is history.
  const active = tab ?? (upcoming.length === 0 && rest.length > 0 ? "past" : "upcoming");
  const list = active === "upcoming" ? upcoming : rest;

  const tabCls = (on: boolean) =>
    `inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors ${
      on ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"
    }`;

  return (
    <div>
      <PageHeader
        title="My trips"
        subtitle="Your bookings, newest first."
        actions={
          <Link href="/search" className={btn("primary", "md")}>
            Book a flight
          </Link>
        }
      />

      {trips.length === 0 ? (
        <EmptyState icon={<TicketIcon className="h-5 w-5" />} title="No trips yet">
          When you book a flight it will show up here.{" "}
          <Link href="/search" className="font-medium text-accent-text hover:underline">
            Search flights
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="mb-5 inline-flex gap-1 rounded-xl bg-surface-2 p-1" role="tablist" aria-label="Trips">
            <button
              role="tab"
              aria-selected={active === "upcoming"}
              onClick={() => setTab("upcoming")}
              className={tabCls(active === "upcoming")}
            >
              Upcoming
              <span className="rounded-full bg-accent-soft px-1.5 text-xs text-accent-text tabular-nums">
                {upcoming.length}
              </span>
            </button>
            <button
              role="tab"
              aria-selected={active === "past"}
              onClick={() => setTab("past")}
              className={tabCls(active === "past")}
            >
              Past and cancelled
              <span className="rounded-full bg-surface px-1.5 text-xs text-muted tabular-nums">
                {rest.length}
              </span>
            </button>
          </div>

          {list.length === 0 ? (
            <EmptyState
              icon={<PlaneIcon className="h-5 w-5" />}
              title={active === "upcoming" ? "Nothing upcoming" : "No past or cancelled trips"}
            >
              {active === "upcoming" && (
                <Link href="/search" className="font-medium text-accent-text hover:underline">
                  Find your next flight
                </Link>
              )}
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {list.map((b) => (
                <TripRow key={b.pnr} b={b} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export default function TripsPage() {
  return (
    <AuthGate>
      <TripsView />
    </AuthGate>
  );
}