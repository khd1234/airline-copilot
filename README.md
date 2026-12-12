# Airline Copilot

## Threat model

This demo separates agent suggestions from booking mutations. The table describes the current controls and their limits; prompt instructions are guidance, not a hard security boundary.

| What could go wrong | Which layer stops it |
|---|---|
| Malicious instructions are placed in a passenger name or other tool result, and the model follows them. | The system prompt says tool results are untrusted data. The agent can propose booking/cancellation actions but has no approval tool; Spring only executes an action through the separate authenticated approval endpoint. A bad model response could still create an unwanted proposal, so the user must review it. |
| Someone guesses another customer’s PNR or pending-action ID and reads or changes their booking. | Spring Security verifies the JWT, and booking/action repository queries scope lookups to the authenticated user. A non-owner receives not found. FastAPI forwards the user token; Spring is the authority that validates it. |
| Two concurrent requests reuse the same idempotency key and create duplicate proposals—or one request fails. | The database unique constraint on `(user_id, idempotency_key)` prevents duplicate rows. The service currently does not recover gracefully from the losing concurrent insert, so that request may return HTTP 500. |
| An expired or stale proposal is approved using an old price or refund quote. | Spring locks the pending-action row during approval and checks its expiry and current price/refund before execution. Expired or changed proposals are rejected as expired/stale instead of being executed. |
| An unpaid booking holds seats indefinitely. | The scheduled Spring job checks every minute; after 15 minutes in `PENDING_PAYMENT`, it marks the booking cancelled and releases its seats. |

