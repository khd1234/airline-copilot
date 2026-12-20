"use client";

import { useState } from "react";
import { CheckCircleIcon, ShieldCheckIcon } from "@/components/icons";
import { Alert, Badge, Button, Field, Select } from "@/components/ui";
import { inr } from "@/lib/format";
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
  const working = phase === "working";

  return (
    <div className="animate-rise my-1 w-full max-w-md overflow-hidden rounded-2xl border border-accent/30 bg-surface text-left shadow-card">
      <div className="flex items-center gap-2 border-b border-accent/20 bg-accent-soft px-4 py-2.5">
        <ShieldCheckIcon className="h-4 w-4 text-accent-text" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-text">
          Approval required
        </span>
        <span className="ml-auto">
          {phase === "approved" && <Badge tone="success" dot>Approved</Badge>}
          {phase === "rejected" && <Badge tone="neutral" dot>Rejected</Badge>}
          {phase === "failed" && <Badge tone="danger" dot>Closed</Badge>}
        </span>
      </div>

      <div className="space-y-3.5 p-4">
        <div>
          <h4 className="text-[15px] font-semibold tracking-tight">
            {isBook ? "Book this flight?" : "Cancel this booking?"}
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-muted">{action.summary}</p>
        </div>

        <div className="flex items-baseline justify-between rounded-xl bg-surface-2 px-3.5 py-2.5">
          <span className="text-xs font-medium text-muted">{isBook ? "Total to pay" : "Refund"}</span>
          <span className="text-lg font-semibold tabular-nums tracking-tight">
            {inr(action.quoted_amount_inr)}
          </span>
        </div>

        {isBook && !finished && (
          <Field label="Payment method (test cards)">
            <Select value={card} onChange={(e) => setCard(e.target.value)} disabled={working}>
              <option value="tok_success">Test card (succeeds)</option>
              <option value="tok_fail">Test card (declined)</option>
            </Select>
          </Field>
        )}

        {!finished && (
          <>
            <div className="flex gap-2">
              <Button onClick={() => call("approve")} loading={working} className="flex-1">
                {working ? "Working..." : "Approve"}
              </Button>
              <Button variant="secondary" onClick={() => call("reject")} disabled={working}>
                Reject
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-subtle">
              The assistant can&apos;t do this on its own. Nothing happens until you approve.
            </p>
          </>
        )}

        {phase === "approved" && (
          <Alert tone="success">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircleIcon className="h-4 w-4" /> Done. Check the confirmation below.
            </span>
          </Alert>
        )}
        {phase === "failed" && (
          <p className="text-xs text-muted">This proposal is closed. Ask me to prepare a new one.</p>
        )}
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </div>
  );
}