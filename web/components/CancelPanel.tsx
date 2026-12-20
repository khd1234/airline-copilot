"use client";

import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import { AuthError } from "@/lib/chat";
import { cancelBooking, getCancellationQuote, type Cancellation } from "@/lib/api";
import { inr } from "@/lib/format";

type Props = {
  pnr: string;
  onCancelled: (result: Cancellation) => void;
  onAuthExpired: () => void;
};

export default function CancelPanel({ pnr, onCancelled, onAuthExpired }: Props) {
  const [phase, setPhase] = useState<"idle" | "loading" | "confirm" | "cancelling">("idle");
  const [quote, setQuote] = useState<Cancellation | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function askQuote() {
    setPhase("loading");
    setError(null);
    try {
      setQuote(await getCancellationQuote(pnr));
      setPhase("confirm");
    } catch (err) {
      if (err instanceof AuthError) return onAuthExpired();
      setError(err instanceof Error ? err.message : "Could not get a quote");
      setPhase("idle");
    }
  }

  async function confirm() {
    setPhase("cancelling");
    setError(null);
    try {
      onCancelled(await cancelBooking(pnr));   // show what the SERVER did, not the old quote
    } catch (err) {
      if (err instanceof AuthError) return onAuthExpired();
      setError(err instanceof Error ? err.message : "Cancellation failed");
      setPhase("idle");
    }
  }

  if (phase === "idle" || phase === "loading") {
    return (
      <div>
        <Button
          variant="danger-outline"
          onClick={askQuote}
          loading={phase === "loading"}
          className="w-full"
        >
          {phase === "loading" ? "Checking refund..." : "Cancel booking"}
        </Button>
        {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
      </div>
    );
  }

  const fee = quote?.cancellation_fee_inr ?? 0;
  const refund = quote?.refund_inr ?? 0;

  return (
    <div className="animate-rise rounded-2xl border border-danger-line bg-danger-soft p-4">
      <div className="text-sm font-semibold text-danger">Cancel this booking?</div>
      <p className="mt-1 text-sm leading-relaxed text-fg/80">{quote?.explanation}</p>

      <dl className="mt-3 space-y-1.5 rounded-xl bg-surface px-3.5 py-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Cancellation fee</dt>
          <dd className="tabular-nums">{inr(fee)}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-1.5 font-semibold">
          <dt>Refund</dt>
          <dd className="tabular-nums">{inr(refund)}</dd>
        </div>
      </dl>

      <div className="mt-3 flex gap-2">
        <Button variant="danger" onClick={confirm} loading={phase === "cancelling"} className="flex-1">
          {phase === "cancelling" ? "Cancelling..." : "Yes, cancel"}
        </Button>
        <Button variant="secondary" onClick={() => setPhase("idle")} disabled={phase === "cancelling"}>
          Keep booking
        </Button>
      </div>
      {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
    </div>
  );
}