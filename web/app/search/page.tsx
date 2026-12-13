"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import AuthGate, { useSession } from "@/components/AuthGate";
import { AuthError } from "@/lib/chat";
import { searchFlights, type Flight } from "@/lib/api";
import { AIRPORTS, addDays, dateOf, duration, inr, timeOf, toYmd } from "@/lib/format";

type SortKey = "departure" | "price" | "duration";
type TimeBand = "ALL" | "MORNING" | "AFTERNOON" | "EVENING";

function SearchView() {
  const { expire } = useSession();
  const today = new Date();
  const [origin, setOrigin] = useState("DEL");
  const [destination, setDestination] = useState("BOM");
  const [date, setDate] = useState(toYmd(addDays(today, 1)));
  const [flights, setFlights] = useState<Flight[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("departure");
  const [fare, setFare] = useState<"ALL" | "SAVER" | "FLEX">("ALL");
  const [band, setBand] = useState<TimeBand>("ALL");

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

    const visible = useMemo(() => {
      if (!flights) return null;
      const hour = (f: Flight) => Number(f.departure.slice(11, 13));   // text slice: no timezone shift
      const inBand = (f: Flight) =>
        band === "ALL" ||
        (band === "MORNING" && hour(f) < 12) ||
        (band === "AFTERNOON" && hour(f) >= 12 && hour(f) < 17) ||
        (band === "EVENING" && hour(f) >= 17);
      const length = (f: Flight) => new Date(f.arrival).getTime() - new Date(f.departure).getTime();

      return flights
        .filter((f) => (fare === "ALL" || f.fare_type === fare) && inBand(f))   // filter makes a NEW array...
        .sort((a, b) =>                                                        // ...so sort can't change `flights`
          sort === "price" ? a.price_inr - b.price_inr
          : sort === "duration" ? length(a) - length(b)
          : a.departure.localeCompare(b.departure));                           // ISO text sorts correctly
    }, [flights, sort, fare, band]);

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

      {flights && flights.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-3 text-sm">
          <label>
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={`${select} ml-2`}>
              <option value="departure">Departure time</option>
              <option value="price">Price (low to high)</option>
              <option value="duration">Duration</option>
            </select>
          </label>
          <label>
            Fare
            <select value={fare} onChange={(e) => setFare(e.target.value as "ALL" | "SAVER" | "FLEX")} className={`${select} ml-2`}>
              <option value="ALL">All fares</option>
              <option value="SAVER">Saver</option>
              <option value="FLEX">Flex</option>
            </select>
          </label>
          <label>
            Departs
            <select value={band} onChange={(e) => setBand(e.target.value as TimeBand)} className={`${select} ml-2`}>
              <option value="ALL">Any time</option>
              <option value="MORNING">Morning (before 12:00)</option>
              <option value="AFTERNOON">Afternoon (12:00-17:00)</option>
              <option value="EVENING">Evening (after 17:00)</option>
            </select>
          </label>
        </div>
      )}

      {flights && flights.length === 0 && (
        <p className="text-sm text-gray-500">No flights found for that day. Try another date.</p>
      )}
      {flights && flights.length > 0 && visible?.length === 0 && (
        <p className="text-sm text-gray-500">No flights match these filters.</p>
      )}

      <ul className="space-y-3">
        {visible?.map((f) => (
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