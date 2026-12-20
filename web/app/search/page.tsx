"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AuthGate, { useSession } from "@/components/AuthGate";
import { PlaneIcon, SearchIcon, SwapIcon } from "@/components/icons";
import RouteLine from "@/components/RouteLine";
import { Alert, Badge, btn, Button, Card, Chip, EmptyState, Field, inputCls, PageHeader, Select } from "@/components/ui";
import { AuthError } from "@/lib/chat";
import { searchFlights, type Flight } from "@/lib/api";
import { AIRPORTS, addDays, cityOf, dateShort, inr, toYmd } from "@/lib/format";

type SortKey = "departure" | "price" | "duration";
type FareFilter = "ALL" | "SAVER" | "FLEX";
type TimeBand = "ALL" | "MORNING" | "AFTERNOON" | "EVENING";

const BANDS: { value: TimeBand; label: string }[] = [
  { value: "ALL", label: "Any time" },
  { value: "MORNING", label: "Morning" },
  { value: "AFTERNOON", label: "Afternoon" },
  { value: "EVENING", label: "Evening" },
];

const FARES: { value: FareFilter; label: string }[] = [
  { value: "ALL", label: "All fares" },
  { value: "SAVER", label: "Saver" },
  { value: "FLEX", label: "Flex" },
];

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

function FlightCard({ f }: { f: Flight }) {
  const low = f.seats_left > 0 && f.seats_left <= 5;
  const soldOut = f.seats_left <= 0;

  return (
    <li>
      <Card className="p-4 transition-colors hover:border-line-strong sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
          <div className="md:w-40 md:shrink-0">
            <div className="text-sm font-semibold">{f.airline ?? "Airline"}</div>
            <div className="mt-1 flex items-center gap-2 text-xs text-muted">
              <span className="font-mono">{f.flight_no}</span>
              <Badge tone={f.fare_type === "FLEX" ? "accent" : "neutral"}>{titleCase(f.fare_type)}</Badge>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <RouteLine
              origin={f.origin}
              destination={f.destination}
              departure={f.departure}
              arrival={f.arrival}
            />
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-line pt-4 md:w-44 md:shrink-0 md:flex-col md:items-end md:justify-center md:gap-2.5 md:border-t-0 md:pt-0">
            <div className="md:text-right">
              <div className="text-xl font-semibold tabular-nums tracking-tight">{inr(f.price_inr)}</div>
              <div className={`text-xs ${low ? "font-medium text-warning" : "text-muted"}`}>
                {soldOut ? "Sold out" : low ? `Only ${f.seats_left} seats left` : "per passenger"}
              </div>
            </div>
            {soldOut ? (
              <span className={btn("secondary", "md", "pointer-events-none opacity-50")}>Sold out</span>
            ) : (
              <Link href={`/book/${f.flight_id}`} className={btn("primary", "md")}>
                Select
              </Link>
            )}
          </div>
        </div>
      </Card>
    </li>
  );
}

function ResultSkeleton() {
  return (
    <ul className="space-y-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <li key={i}>
          <Card className="flex items-center gap-6 p-5">
            <div className="w-40 space-y-2">
              <div className="skeleton h-4 w-24 rounded" />
              <div className="skeleton h-3 w-16 rounded" />
            </div>
            <div className="skeleton h-10 flex-1 rounded-lg" />
            <div className="skeleton h-10 w-28 rounded-lg" />
          </Card>
        </li>
      ))}
    </ul>
  );
}

function SearchView() {
  const { expire } = useSession();

  // Dates are computed once, in the browser's local timezone.
  const [today] = useState(() => new Date());
  const [origin, setOrigin] = useState("DEL");
  const [destination, setDestination] = useState("BOM");
  const [date, setDate] = useState(() => toYmd(addDays(new Date(), 1)));

  const [flights, setFlights] = useState<Flight[] | null>(null);
  const [searched, setSearched] = useState<{ origin: string; destination: string; date: string } | null>(null);
  const [loading, setLoading] = useState(true);   // the first search runs on load
  const [error, setError] = useState<string | null>(null);

  const [sort, setSort] = useState<SortKey>("departure");
  const [fare, setFare] = useState<FareFilter>("ALL");
  const [band, setBand] = useState<TimeBand>("ALL");

  // Run a first search (Delhi to Mumbai, tomorrow) so the page is never empty.
  useEffect(() => {
    let cancelled = false;
    const day = toYmd(addDays(new Date(), 1));
    searchFlights("DEL", "BOM", day)
      .then((f) => {
        if (cancelled) return;
        setFlights(f);
        setSearched({ origin: "DEL", destination: "BOM", date: day });
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof AuthError) expire();
        else setError(e instanceof Error ? e.message : "Search failed");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [expire]);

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
      setSearched({ origin, destination, date });
    } catch (err) {
      if (err instanceof AuthError) return expire();
      setFlights(null);
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  function swap() {
    setOrigin(destination);
    setDestination(origin);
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

  const filtersActive = fare !== "ALL" || band !== "ALL";

  return (
    <div>
      <PageHeader title="Search flights" subtitle="Non-stop domestic flights for the next 30 days." />

      <Card className="mb-8 p-4 sm:p-5">
        <form
          onSubmit={search}
          className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_11rem_auto]"
        >
          <Field label="From">
            <Select value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {Object.entries(AIRPORTS).map(([code, city]) => (
                <option key={code} value={code}>{city} ({code})</option>
              ))}
            </Select>
          </Field>

          <button
            type="button"
            onClick={swap}
            aria-label="Swap origin and destination"
            className="hidden h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-fg lg:flex"
          >
            <SwapIcon className="h-4 w-4" />
          </button>

          <Field label="To">
            <Select value={destination} onChange={(e) => setDestination(e.target.value)}>
              {Object.entries(AIRPORTS).map(([code, city]) => (
                <option key={code} value={code}>{city} ({code})</option>
              ))}
            </Select>
          </Field>

          <Field label="Date">
            <input
              type="date"
              value={date}
              min={toYmd(today)}
              max={toYmd(addDays(today, 30))}
              onChange={(e) => setDate(e.target.value)}
              className={inputCls}
              required
            />
          </Field>

          <Button type="submit" size="md" loading={loading} className="w-full sm:col-span-2 lg:col-span-1">
            {!loading && <SearchIcon className="h-4 w-4" />}
            {loading ? "Searching..." : "Search"}
          </Button>
        </form>
      </Card>

      {error && <Alert tone="danger" className="mb-6">{error}</Alert>}

      {/* Results header and filters */}
      {flights && flights.length > 0 && searched && (
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight">
                {cityOf(searched.origin)} to {cityOf(searched.destination)}
              </h2>
              <p className="text-sm text-muted">
                {dateShort(`${searched.date}T00:00`)} ·{" "}
                {visible?.length === flights.length
                  ? `${flights.length} flights`
                  : `${visible?.length ?? 0} of ${flights.length} flights`}
              </p>
            </div>
            <div className="w-full sm:w-52">
              <Select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="Sort flights"
              >
                <option value="departure">Sort: Departure time</option>
                <option value="price">Sort: Lowest price</option>
                <option value="duration">Sort: Shortest</option>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fare type">
              {FARES.map((o) => (
                <Chip key={o.value} active={fare === o.value} onClick={() => setFare(o.value)}>
                  {o.label}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Departure time">
              {BANDS.map((o) => (
                <Chip key={o.value} active={band === o.value} onClick={() => setBand(o.value)}>
                  {o.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      )}

      {loading && !flights ? (
        <ResultSkeleton />
      ) : flights && flights.length === 0 ? (
        <EmptyState icon={<PlaneIcon className="h-5 w-5" />} title="No flights found">
          Nothing is scheduled for that route on that day. Try another date or route.
        </EmptyState>
      ) : flights && visible?.length === 0 ? (
        <EmptyState icon={<SearchIcon className="h-5 w-5" />} title="No flights match these filters">
          <button
            onClick={() => {
              setFare("ALL");
              setBand("ALL");
            }}
            className="font-medium text-accent-text hover:underline"
          >
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <ul className={`space-y-3 transition-opacity ${loading ? "opacity-50" : ""}`}>
          {visible?.map((f) => <FlightCard key={f.flight_id} f={f} />)}
        </ul>
      )}

      {filtersActive && visible && visible.length > 0 && (
        <p className="mt-4 text-center text-xs text-subtle">Filters are applied in your browser.</p>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <AuthGate>
      <SearchView />
    </AuthGate>
  );
}