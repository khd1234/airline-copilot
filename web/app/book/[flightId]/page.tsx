"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import AuthGate, { useSession } from "@/components/AuthGate";
import CancelPanel from "@/components/CancelPanel";
import { CheckCircleIcon, ShieldCheckIcon } from "@/components/icons";
import RouteLine from "@/components/RouteLine";
import StatusBadge from "@/components/StatusBadge";
import Stepper from "@/components/Stepper";
import { Alert, Badge, btn, Button, Card, Field, PageLoading, Select } from "@/components/ui";
import { AuthError } from "@/lib/chat";
import { ApiError, getBooking, payBooking, type Booking, type Cancellation } from "@/lib/api";
import { dateOf, inr } from "@/lib/format";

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

  if (loadError) {
    return (
      <div className="space-y-4">
        <Alert tone="danger">{loadError}</Alert>
        <Link href="/trips" className={btn("secondary", "md")}>Back to My trips</Link>
      </div>
    );
  }
  if (!booking) return <PageLoading label="Loading booking..." />;

  const pending = booking.status === "PENDING_PAYMENT";
  const confirmed = booking.status === "CONFIRMED";
  const cancelled = booking.status === "CANCELLED";

  return (
    <div>
      {!cancelled && <Stepper current={pending ? 2 : 4} />}

      {confirmed && (
        <div className="animate-rise mb-6 flex items-start gap-3 rounded-2xl border border-success-line bg-success-soft p-4">
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <div>
            <div className="text-sm font-semibold text-success">You&apos;re booked</div>
            <p className="mt-0.5 text-sm text-fg/80">
              Your booking reference is <strong className="font-mono">{booking.pnr}</strong>. Keep it handy
              for check-in.
            </p>
          </div>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-muted">Booking reference</div>
          <h1 className="mt-1 font-mono text-3xl font-semibold tracking-wider">{booking.pnr}</h1>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_21rem]">
        {/* Left: itinerary */}
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-2/60 px-5 py-3">
              <div className="text-sm">
                <span className="font-mono font-semibold">{booking.flight_no}</span>
                <span className="text-muted"> · {dateOf(booking.departure)}</span>
              </div>
              <Badge tone={booking.fare_type === "FLEX" ? "accent" : "neutral"}>
                {booking.fare_type.charAt(0) + booking.fare_type.slice(1).toLowerCase()} fare
              </Badge>
            </div>
            <div className="px-5 py-6 sm:px-6">
              <RouteLine
                size="lg"
                origin={booking.origin}
                destination={booking.destination}
                departure={booking.departure}
                arrival={booking.arrival}
              />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">
              Passengers <span className="font-normal text-muted">({booking.passengers.length})</span>
            </h2>
            <ul className="divide-y divide-line">
              {booking.passengers.map((p, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-muted">
                    {p.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-sm">{p}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {/* Right: payment, totals, actions */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          {pending && (
            <Card className="border-accent/30 p-5">
              <h2 className="text-sm font-semibold">Pay {inr(booking.total_price_inr)} to confirm</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Your seats are held for now. This is a demo: pick a test card.
              </p>
              <div className="mt-4 space-y-3">
                <Field label="Payment method (test cards)">
                  <Select value={card} onChange={(e) => setCard(e.target.value)} disabled={paying}>
                    <option value="tok_success">Test card (succeeds)</option>
                    <option value="tok_fail">Test card (declined)</option>
                  </Select>
                </Field>
                <Button onClick={pay} loading={paying} size="lg" className="w-full">
                  {paying ? "Processing..." : `Pay ${inr(booking.total_price_inr)}`}
                </Button>
                {payError && <Alert tone="danger">{payError} You can try again.</Alert>}
                <p className="flex items-center justify-center gap-1.5 text-xs text-subtle">
                  <ShieldCheckIcon className="h-3.5 w-3.5" /> Test payments only. No real money moves.
                </p>
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Payment summary</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Total</dt>
                <dd className="tabular-nums">{inr(booking.total_price_inr)}</dd>
              </div>
              {!pending && (
                <div className="flex justify-between">
                  <dt className="text-muted">Paid</dt>
                  <dd className="tabular-nums">{inr(booking.total_paid_inr)}</dd>
                </div>
              )}
              {cancelled && (
                <div className="flex justify-between border-t border-line pt-2 font-semibold">
                  <dt>Refunded</dt>
                  <dd className="tabular-nums">{inr(booking.refunded_inr)}</dd>
                </div>
              )}
            </dl>
          </Card>

          {note && <Alert tone="info">{note}</Alert>}

          {!cancelled && (
            <CancelPanel pnr={booking.pnr} onCancelled={afterCancel} onAuthExpired={expire} />
          )}

          <div className="flex gap-2">
            <Link href="/trips" className={btn("secondary", "md", "flex-1")}>My trips</Link>
            <Link href="/search" className={btn("ghost", "md", "flex-1")}>Search more</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <AuthGate>
      <BookingView />
    </AuthGate>
  );
}