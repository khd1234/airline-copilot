"use client";

import { useState } from "react";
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
      <div className="mt-4">
        <button
          onClick={askQuote}
          disabled={phase === "loading"}
          className="rounded border border-red-300 px-3 py-2 text-sm text-red-700 disabled:opacity-50"
        >
          {phase === "loading" ? "Checking refund..." : "Cancel booking"}
        </button>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-4 text-gray-900">
      <div className="mb-1 font-semibold">Cancel this booking?</div>
      <p className="mb-2 text-sm">{quote?.explanation}</p>
      <div className="mb-3 text-sm">
        Refund <strong>{inr(quote?.refund_inr ?? 0)}</strong>
        {(quote?.cancellation_fee_inr ?? 0) > 0 && <> · Fee {inr(quote!.cancellation_fee_inr)}</>}
      </div>
      <div className="flex gap-2">
        <button
          onClick={confirm}
          disabled={phase === "cancelling"}
          className="rounded bg-red-600 px-3 py-2 text-sm text-white disabled:opacity-50"
        >
          {phase === "cancelling" ? "Cancelling..." : "Yes, cancel"}
        </button>
        <button
          onClick={() => setPhase("idle")}
          disabled={phase === "cancelling"}
          className="rounded border border-gray-400 px-3 py-2 text-sm disabled:opacity-50"
        >
          Keep booking
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}