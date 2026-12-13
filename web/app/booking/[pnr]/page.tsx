"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import CancelPanel from "@/components/CancelPanel";
import AuthGate, { useSession } from "@/components/AuthGate";
import { AuthError } from "@/lib/chat";
import { ApiError, getBooking, payBooking, type Booking, type Cancellation } from "@/lib/api";
import { dateOf, duration, inr, timeOf } from "@/lib/format";


const BADGE: Record<Booking["status"], string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-200 text-gray-700",
};

function BookingView() {
  const { expire } = useSession();
  const { pnr } = useParams<{ pnr: string }>();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [card, setCard] = useState("tok_success");
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getBooking(pnr)
      .then((b) => !cancelled && setBooking(b))
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof AuthError) expire();
        else setLoadError(e instanceof Error ? e.message : "Could not load booking");
      });
    return () => {
      cancelled = true;
    };
  }, [pnr, expire]);

  async function pay() {
    setPaying(true);
    setPayError(null);
    try {
      setBooking(await payBooking(pnr, card));
    } catch (err) {
      if (err instanceof AuthError) return expire();
      setPayError(err instanceof Error ? err.message : "Payment failed");
      // 409 means the booking changed under us (already paid, say): reload the truth.
      if (err instanceof ApiError && err.status === 409) {
        getBooking(pnr).then(setBooking).catch(() => {});
      }
    } finally {
      setPaying(false);
    }
  }

  async function afterCancel(result: Cancellation) {
    setNote(`Booking cancelled. Refund: ${inr(result.refund_inr)}. ${result.explanation}`);
    setBooking(await getBooking(pnr));   // reload so the status badge and totals are fresh
  }

  if (loadError) return <p className="text-red-600">{loadError}</p>;
  if (!booking) return <p className="text-sm text-gray-500">Loading booking...</p>;

  return (
    <main>
      {booking.status === "CONFIRMED" && (
        <div className="mb-4 rounded-lg bg-green-50 p-3 text-green-900">
          You&apos;re booked! Your reference is <strong>{booking.pnr}</strong>.
        </div>
      )}

      <div className="rounded-lg border border-gray-200 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-lg font-semibold">Booking {booking.pnr}</h1>
          <span className={`rounded px-2 py-0.5 text-xs font-medium ${BADGE[booking.status]}`}>
            {booking.status.replace("_", " ")}
          </span>
        </div>

        <div className="font-medium">
          {timeOf(booking.departure)} {booking.origin} → {timeOf(booking.arrival)} {booking.destination}
        </div>
        <div className="mb-3 text-xs text-gray-500">
          {booking.flight_no} · {dateOf(booking.departure)} · {duration(booking.departure, booking.arrival)} · {booking.fare_type} fare
        </div>

        <div className="mb-3 text-sm">
          <div className="text-gray-500">Passengers</div>
          <ul>{booking.passengers.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>

        <div className="flex justify-between border-t border-gray-200 pt-3 text-sm">
          <span>Total</span>
          <span className="font-semibold">{inr(booking.total_price_inr)}</span>
        </div>
        {booking.status !== "PENDING_PAYMENT" && (
          <div className="flex justify-between text-sm">
            <span>Paid</span>
            <span>{inr(booking.total_paid_inr)}</span>
          </div>
        )}
        {booking.status === "CANCELLED" && (
          <div className="flex justify-between text-sm">
            <span>Refunded</span>
            <span>{inr(booking.refunded_inr)}</span>
          </div>
        )}
      </div>

      {booking.status === "PENDING_PAYMENT" && (
        <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-gray-900">
          <div className="mb-1 font-semibold">Pay {inr(booking.total_price_inr)} to confirm</div>
          <p className="mb-3 text-xs text-gray-600">
            Your seats are held for now. This is a demo: pick a test card.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={card}
              onChange={(e) => setCard(e.target.value)}
              disabled={paying}
              className="rounded border border-gray-300 bg-white px-2 py-2"
            >
              <option value="tok_success">Test card (succeeds)</option>
              <option value="tok_fail">Test card (declined)</option>
            </select>
            <button onClick={pay} disabled={paying} className="rounded bg-green-600 px-4 py-2 text-white disabled:opacity-50">
              {paying ? "Processing..." : "Pay now"}
            </button>
          </div>
          {payError && <p className="mt-2 text-sm text-red-600">{payError} You can try again.</p>}
        </div>
      )}

      {note && <div className="mt-4 rounded-lg bg-gray-100 p-3 text-sm text-gray-900">{note}</div>}

      {booking.status !== "CANCELLED" && (
        <CancelPanel pnr={booking.pnr} onCancelled={afterCancel} onAuthExpired={expire} />
      )}

      <div className="mt-6 text-sm">
        <Link href="/search" className="text-blue-600 hover:underline">Search more flights</Link>
      </div>
    </main>
  );
}

export default function BookingPage() {
  return (
    <AuthGate>
      <BookingView />
    </AuthGate>
  );
}