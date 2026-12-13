"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import AuthGate, { useSession } from "@/components/AuthGate";
import { AuthError } from "@/lib/chat";
import { ApiError, createBooking, getFlight, type Flight } from "@/lib/api";
import { dateOf, duration, inr, timeOf } from "@/lib/format";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function BookView() {
  const { email, expire } = useSession();
  const router = useRouter();
  const { flightId } = useParams<{ flightId: string }>();

  const [flight, setFlight] = useState<Flight | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [names, setNames] = useState<string[]>([""]);
  const [contact, setContact] = useState(email);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getFlight(flightId)
      .then((f) => !cancelled && setFlight(f))
      .catch((e) => !cancelled && setLoadError(e instanceof Error ? e.message : "Could not load flight"));
    return () => {
      cancelled = true;
    };
  }, [flightId]);

  if (loadError) return <p className="text-red-600">{loadError}</p>;
  if (!flight) return <p className="text-sm text-gray-500">Loading flight...</p>;

  const maxPassengers = Math.min(6, flight.seats_left);
  const total = flight.price_inr * names.length;   // same rule Spring uses: price x passengers

  function setName(i: number, value: string) {
    setNames((prev) => prev.map((n, j) => (j === i ? value : n)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!flight) return;
    const cleaned = names.map((n) => n.trim());
    if (cleaned.some((n) => n.length < 2)) {
      setError("Enter each passenger's full name");
      return;
    }
    if (!EMAIL.test(contact)) {
      setError("Enter a valid contact email");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const key = idempotencyKey.current ?? crypto.randomUUID();
      idempotencyKey.current = key;
      const booking = await createBooking({
        flight_id: flight.flight_id,
        contact_email: contact,
        passengers: cleaned.map((full_name) => ({ full_name })),
      }, key);
      router.push(`/booking/${booking.pnr}`);   // stay "busy" until the page changes
    } catch (err) {
      if (err instanceof AuthError) return expire();
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Booking failed");
      setBusy(false);
    }
  }

  const input = "rounded border border-gray-300 bg-white px-3 py-2 text-gray-900";

  return (
    <main>
      <h1 className="mb-4 text-xl font-semibold">Passenger details</h1>

      <div className="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-3 text-gray-900">
        <div className="font-medium">
          {timeOf(flight.departure)} {flight.origin} → {timeOf(flight.arrival)} {flight.destination}
        </div>
        <div className="text-xs text-gray-600">
          {flight.flight_no} · {dateOf(flight.departure)} · {duration(flight.departure, flight.arrival)} · {flight.fare_type} fare
        </div>
      </div>

      <form onSubmit={submit} className="space-y-4">
        {names.map((n, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              value={n}
              onChange={(e) => setName(i, e.target.value)}
              placeholder={`Passenger ${i + 1} full name`}
              aria-label={`Passenger ${i + 1} full name`}
              maxLength={80}
              className={`${input} flex-1`}
            />
            {names.length > 1 && (
              <button
                type="button"
                onClick={() => setNames((prev) => prev.filter((_, j) => j !== i))}
                className="text-sm text-gray-500 underline"
              >
                Remove
              </button>
            )}
          </div>
        ))}

        {names.length < maxPassengers && (
          <button type="button" onClick={() => setNames((prev) => [...prev, ""])} className="text-sm text-blue-600 underline">
            + Add passenger
          </button>
        )}

        <label className="block text-sm">
          Contact email
          <input
            type="email"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            className={`${input} mt-1 block w-full`}
          />
        </label>

        <div className="flex items-center justify-between border-t border-gray-200 pt-3">
          <div className="text-lg font-semibold">
            Total {inr(total)}
            <span className="ml-2 text-xs font-normal text-gray-500">
              {names.length} × {inr(flight.price_inr)}
            </span>
          </div>
          <button disabled={busy} className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
            {busy ? "Creating booking..." : "Continue to payment"}
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </main>
  );
}

export default function BookPage() {
  return (
    <AuthGate>
      <BookView />
    </AuthGate>
  );
}