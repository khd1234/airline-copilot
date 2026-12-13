"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AuthGate, { useSession } from "@/components/AuthGate";
import StatusBadge from "@/components/StatusBadge";
import { AuthError } from "@/lib/chat";
import { listBookings, type Booking } from "@/lib/api";
import { dateOf, inr, nowLocal, timeOf } from "@/lib/format";

function TripRow({ b }: { b: Booking }) {
  return (
    <li>
      <Link
        href={`/booking/${b.pnr}`}
        className="flex items-center justify-between rounded-lg border border-gray-200 p-3 hover:bg-gray-50"
      >
        <div>
          <div className="font-medium">
            {timeOf(b.departure)} {b.origin} → {timeOf(b.arrival)} {b.destination}
          </div>
          <div className="text-xs text-gray-500">
            {b.flight_no} · {dateOf(b.departure)} · {b.passengers.length} passenger(s) · {b.pnr}
          </div>
        </div>
        <div className="text-right">
          <StatusBadge status={b.status} />
          <div className="mt-1 text-sm">{inr(b.total_price_inr)}</div>
        </div>
      </Link>
    </li>
  );
}

function TripsView() {
  const { expire } = useSession();
  const [trips, setTrips] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  if (error) return <p className="text-red-600">{error}</p>;
  if (!trips) return <p className="text-sm text-gray-500">Loading trips...</p>;

  if (trips.length === 0) {
    return (
      <p className="text-sm text-gray-500">
        No trips yet. <Link href="/search" className="text-blue-600 underline">Search flights</Link>
      </p>
    );
  }

  const now = nowLocal();
  const isUpcoming = (b: Booking) => b.status !== "CANCELLED" && b.departure.slice(0, 16) >= now;
  const upcoming = trips.filter(isUpcoming).sort((a, b) => a.departure.localeCompare(b.departure));
  const rest = trips.filter((b) => !isUpcoming(b));   // server already returns newest first

  return (
    <main>
      <h1 className="mb-4 text-xl font-semibold">My trips</h1>

      <h2 className="mb-2 text-sm font-medium text-gray-500">Upcoming</h2>
      {upcoming.length === 0 ? (
        <p className="mb-6 text-sm text-gray-500">Nothing upcoming.</p>
      ) : (
        <ul className="mb-6 space-y-2">{upcoming.map((b) => <TripRow key={b.pnr} b={b} />)}</ul>
      )}

      {rest.length > 0 && (
        <>
          <h2 className="mb-2 text-sm font-medium text-gray-500">Past and cancelled</h2>
          <ul className="space-y-2">{rest.map((b) => <TripRow key={b.pnr} b={b} />)}</ul>
        </>
      )}
    </main>
  );
}

export default function TripsPage() {
  return (
    <AuthGate>
      <TripsView />
    </AuthGate>
  );
}