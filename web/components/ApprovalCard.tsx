"use client";

import { useState } from "react";
import type { PendingAction } from "@/lib/pending";

type Props = {
  action: PendingAction;
  onAuthExpired: () => void;
  onResolved: (text: string) => void;
};

type Phase = "idle" | "working" | "approved" | "rejected" | "failed";

export default function ApprovalCard({ action, onAuthExpired, onResolved }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState("tok_success");   // test cards only, for now
  const isBook = action.type === "BOOK";

  async function call(verb: "approve" | "reject") {
    setPhase("working");
    setError(null);
    try {
      const res = await fetch(`/api/pending/${action.id}/${verb}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(verb === "approve" && isBook ? { payment_token: card } : {}),
      });
      if (res.status === 401) return onAuthExpired();
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // 402 (declined) and 409 (stale, expired, already done) are final for this card.
        setPhase(res.status === 402 || res.status === 409 ? "failed" : "idle");
        setError(data.detail ?? `Request failed (${res.status})`);
        return;
      }
      if (verb === "reject") {
        setPhase("rejected");
        onResolved("Okay, I did not go ahead with that.");
        return;
      }
      setPhase("approved");
      // This text is built from Spring's response, not from the model.
      onResolved(
        isBook
          ? `Booking confirmed. Your PNR is ${data.result_pnr}.`
          : `Booking ${data.result_pnr} is cancelled. Refund: INR ${data.quoted_amount_inr}.`
      );
    } catch {
      setPhase("idle");
      setError("Could not reach the server. Please try again.");
    }
  }

  const finished = phase === "approved" || phase === "rejected" || phase === "failed";

  return (
    <div className="my-2 max-w-[85%] rounded-lg border border-amber-300 bg-amber-50 p-3 text-left text-sm text-gray-900">
      <div className="mb-1 font-semibold">
        {isBook ? "Approve this booking?" : "Approve this cancellation?"}
      </div>
      <p className="mb-2">{action.summary}</p>

      {isBook && !finished && (
        <label className="mb-2 block text-xs text-gray-600">
          Pay with (test cards){" "}
          <select
            value={card}
            onChange={(e) => setCard(e.target.value)}
            disabled={phase === "working"}
            className="ml-1 rounded border border-gray-300 bg-white px-1 py-0.5"
          >
            <option value="tok_success">Test card (succeeds)</option>
            <option value="tok_fail">Test card (declined)</option>
          </select>
        </label>
      )}

      {!finished && (
        <div className="flex gap-2">
          <button
            onClick={() => call("approve")}
            disabled={phase === "working"}
            className="rounded bg-green-600 px-3 py-1 text-white disabled:opacity-50"
          >
            {phase === "working" ? "Working..." : "Approve"}
          </button>
          <button
            onClick={() => call("reject")}
            disabled={phase === "working"}
            className="rounded border border-gray-400 px-3 py-1 disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      )}

      {phase === "approved" && <div className="text-green-700">Approved</div>}
      {phase === "rejected" && <div className="text-gray-600">Rejected</div>}
      {phase === "failed" && (
        <div className="text-gray-600">This proposal is closed. Ask me to prepare a new one.</div>
      )}
      {error && <div className="mt-1 text-red-600">{error}</div>}
    </div>
  );
}