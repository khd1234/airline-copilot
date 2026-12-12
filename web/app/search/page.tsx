"use client";

import Link from "next/link";
import { useState } from "react";
import AuthGate, { useSession } from "@/components/AuthGate";
import { AuthError } from "@/lib/chat";
import { searchFlights, type Flight } from "@/lib/api";
import { AIRPORTS, addDays, dateOf, duration, inr, timeOf, toYmd } from "@/lib/format";

function SearchView() {
  const { expire } = useSession();
  const today = new Date();
  const [origin, setOrigin] = useState("DEL");
  const [destination, setDestination] = useState("BOM");
  const [date, setDate] = useState(toYmd(addDays(today, 1)));
  const [flights, setFlights] = useState<Flight[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (origin === destination) {
      setError("Choose two different airports");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setFlights(await searchFlights(origin, destination, date));
    } catch (err) {
      if (err instanceof AuthError) return expire();
      setFlights(null);
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  const select = "rounded border border-gray-300 bg-white px-2 py-2 text-gray-900";

  return (
    <main>
      <h1 className="mb-4 text-xl font-semibold">Search flights</h1>

      <form onSubmit={search} className="mb-6 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          From
          <select value={origin} onChange={(e) => setOrigin(e.target.value)} className={`${select} ml-2`}>
            {Object.entries(AIRPORTS).map(([code, city]) => (
              <option key={code} value={code}>{city} ({code})</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          To
          <select value={destination} onChange={(e) => setDestination(e.target.value)} className={`${select} ml-2`}>
            {Object.entries(AIRPORTS).map(([code, city]) => (
              <option key={code} value={code}>{city} ({code})</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Date
          <input
            type="date"
            value={date}
            min={toYmd(today)}
            max={toYmd(addDays(today, 30))}
            onChange={(e) => setDate(e.target.value)}
            className={`${select} ml-2`}
          />
        </label>
        <button disabled={loading} className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {flights && flights.length === 0 && (
        <p className="text-sm text-gray-500">No flights found for that day. Try another date.</p>
      )}

      <ul className="space-y-3">
        {flights?.map((f) => (
          <li key={f.flight_id} className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
            <div>
              <div className="font-medium">
                {timeOf(f.departure)} {f.origin} → {timeOf(f.arrival)} {f.destination}
              </div>
              <div className="text-xs text-gray-500">
                {f.flight_no} · {dateOf(f.departure)} · {duration(f.departure, f.arrival)} · {f.fare_type}
                {f.seats_left <= 5 && f.seats_left > 0 && (
                  <span className="ml-2 text-amber-600">Only {f.seats_left} left</span>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="font-semibold">{inr(f.price_inr)}</div>
              {f.seats_left > 0 ? (
                <Link href={`/book/${f.flight_id}`} className="text-sm text-blue-600 hover:underline">
                  Select
                </Link>
              ) : (
                <span className="text-sm text-gray-400">Sold out</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default function SearchPage() {
  return (
    <AuthGate>
      <SearchView />
    </AuthGate>
  );
}