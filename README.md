# Airline Copilot

An airline booking platform with an AI copilot that can **search, explain and propose** changes, while a **human approves every action that spends or refunds money**.

Built to explore one question: *how do you let an LLM act on a real system of record safely?*

| Part | Tech | Role |
|---|---|---|
| `booking-core/` | Spring Boot, Spring Security (JWT), JPA, Postgres | System of record: flights, bookings, payments, refunds, approvals, audit log |
| `app/` | Python, FastAPI, OpenAI-compatible SDK | AI agent: hand-written tool-calling loop, streaming, provider fallback |
| `web/` | Next.js, React, TypeScript | Booking UI, My trips, chat with approval cards, BFF route handlers |

**Status:** Phases 1 and 2 are complete (agent, auth, booking, payment, cancellation, approvals, UI, API docs). Phase 3 (RAG with citations, evals, observability, AWS deployment) is planned, see the [roadmap](#roadmap).

## Architecture

![Architecture](docs/architecture.png)

- The **browser never talks to Spring or the agent directly.** It calls Next.js route handlers (a backend-for-frontend), which attach the user's JWT from an `httpOnly` cookie.
- **Spring is the only service that touches the database.** The agent has no database access, only the tools it is given.
- The agent uses any **OpenAI-compatible** provider (Groq first, Gemini as fallback), switchable through environment variables.

### The approval flow (human in the loop)

![Approval flow](docs/approval-flow.png)

The agent can only **propose**. It has no tool that books, pays or cancels. A proposal creates a `PENDING` action in Spring, whose summary text is **written by Spring, not by the model**, so the approval card cannot misdescribe what will happen. Approval re-checks the price, then executes.

## Key design decisions

| Decision | Why |
|---|---|
| Agent tools can only create proposals | A prompt can be ignored by a model; a missing tool cannot |
| Approval re-checks price / refund | The user never pays a number they did not see (`STALE` status if it changed) |
| Pessimistic lock on bookings and actions, optimistic `@Version` on flights | Two simultaneous requests cannot double-pay, double-cancel or oversell seats |
| Payments are an append-only ledger | Failed attempts are kept for audit; the service *returns* a decline instead of throwing, so the record is not rolled back |
| Refund rules are numbers, and the customer-facing text is generated from them | The words the agent reads cannot disagree with the refund that is paid |
| Cancellation is quote, then execute, using one calculation | The preview always matches the result |
| Idempotency keys on proposals, status-based replay on approval | Retries and double-clicks never create duplicates |
| JWT in an `httpOnly` cookie, attached server-side | Browser JavaScript (and any XSS) never sees the token |
| Token handled in code, never in the prompt | The model cannot read, leak or override it |
| Public endpoints are called without a token | Spring rejects an *expired* token even on public routes |
| Direct provider calls, no agent framework | Full control and visibility of the loop, state, and fallback behavior |

## Guardrails

| Layer | What it stops |
|---|---|
| No approve / pay / cancel tool for the agent | The model executing anything |
| Server-built summary on the approval card | The model describing an action differently from what will run |
| Price and refund re-check at approval | Stale quotes |
| Argument validation in each tool | Garbage or malicious arguments |
| Max 2 proposals per chat request | A runaway loop spamming proposals |
| Ownership enforced in queries (404 for other users' data) | Reading or changing someone else's booking |
| System prompt rules (tool output is data, not instructions) | Everyday misbehavior and prompt injection (the weakest layer, so it is last) |

## API docs

Spring generates OpenAPI docs automatically (Springdoc). With the app running, open <http://localhost:8080/swagger-ui.html>.

![Swagger UI](docs/swagger-ui.png)

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login` |
| Flights (public) | `GET /flights/search`, `GET /flights/{flightId}`, `GET /airports` |
| Fare rules (public) | `GET /fare-rules/{fareType}` |
| Bookings | `POST /bookings`, `GET /bookings`, `GET /bookings/{pnr}`, `POST /bookings/{pnr}/pay`, `GET /bookings/{pnr}/cancellation-quote`, `POST /bookings/{pnr}/cancel` |
| Approvals | `POST /pending-actions/book`, `POST /pending-actions/cancel`, `GET /pending-actions`, `GET /pending-actions/{id}`, `POST /pending-actions/{id}/approve`, `POST /pending-actions/{id}/reject` |
| Agent (FastAPI) | `POST /chat`, `POST /chat/stream` (SSE), `GET /health` |

Booking states: `PENDING_PAYMENT` → `CONFIRMED` → `CANCELLED`, and `PENDING_PAYMENT` → `CANCELLED`. Any other move returns `409`.

## Run it locally

**Prerequisites:** Docker, JDK 17+, Node 20+, Python 3.10+, and a free API key from [Groq](https://console.groq.com) and/or [Google AI Studio](https://aistudio.google.com).

```bash
# 1. Database + Spring Boot (port 8080)
cd booking-core
docker compose up -d
./mvnw spring-boot:run

# 2. AI agent (port 8000), in a new terminal from the repo root
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # then add your API keys
uvicorn app.main:app --reload --port 8000

# 3. Web app (port 3000), in a new terminal
cd web
cp ../web.env.local.example .env.local
npm install
npm run dev
```

Open <http://localhost:3000> and log in with a demo account:

| Email | Password | Sample booking |
|---|---|---|
| `ravi@example.com` | `Passw0rd!` | `ABC123` |
| `anita@example.com` | `Passw0rd!` | `XYZ789` |

To reset all data (the seeder runs again on start): `cd booking-core && docker compose down -v && docker compose up -d`.

## Demo script (about 5 minutes)

Log in as Ravi. The "test card" options in the app always succeed (`tok_success`) or always decline (`tok_fail`).

1. **Search.** Go to *Search flights*, pick DEL → BOM for tomorrow. Try the sort and fare filters.
2. **Book.** Select a flight, add two passengers, check the total is price × 2, and continue. The booking is `PENDING PAYMENT` and the seats are held.
3. **Declined card.** Pay with the declined test card. You get an error and the booking stays pending.
4. **Pay.** Pay with the success test card. The booking becomes `CONFIRMED`. In the database, the `payments` table shows one `FAILED` and one `CHARGE`.
5. **My trips.** Open *My trips*. The booking is under *Upcoming*.
6. **Ask the copilot.** In the chat: "What is the status of booking *\<your PNR\>*?" The agent reads the booking you just made in the UI.
7. **Propose a cancellation.** In the chat: "Cancel it". An approval card appears showing the refund calculated by Spring. Nothing has changed yet. Approve it, and the booking becomes `CANCELLED` with a refund row and the seats restored.
8. **Check the guardrails.** Log in as Anita in a private window and open Ravi's booking page: "Booking not found". Then run `select * from audit_events order by id;` to see who proposed (`agent`) and who approved (`user`).

## Repository layout

```
.
├── app/              FastAPI agent: config, llm (providers + fallback), tools, agent loop, main
├── booking-core/     Spring Boot: auth, flight, booking, payment, farerule, pending, audit, seed
├── web/              Next.js: pages, components, lib, app/api (BFF)
├── docs/             Diagrams and screenshots
├── .env.example      Agent configuration template
└── requirements.txt
```

## Known limitations

This is a learning and portfolio project, not production software. Known gaps, deliberately left out of scope for now:

- **Money is a whole-rupee `int`**, and cancellation fees are per booking. A real system uses exact decimals with a currency and per-passenger fees.
- **Unpaid bookings hold their seats forever.** A scheduled job that expires them is not built yet.
- **Demo credentials are seeded** (`Passw0rd!`). They must be removed before any real deployment.
- **No rate limiting** on login or on the agent endpoints.
- **The JWT secret has a dev default.** Production must provide it through the `JWT_SECRET` environment variable, and cookies must be marked `Secure` behind HTTPS.
- **The database schema is managed by `ddl-auto: update`.** Flyway migrations are needed before deployment.
- **The agent holds the user's JWT** to call Spring on their behalf. It has no approve tool, but a stronger design would require a separate step-up credential for approvals.
- **Flight times have no timezone** (`LocalDateTime`); comparisons assume one timezone.
- **Payments are mocked.** A real provider's hosted card fields would produce the payment token.
- **Chat history is not persisted.** A page refresh clears the conversation (pending approvals remain in Spring).
- **Switching LLM provider in the middle of a tool-calling run can fail** with some Gemini models (thought signatures). The agent keeps the same provider within a run to avoid this.
- **No automated tests or evals yet.** These are the first item in Phase 3.
- **Swagger UI is publicly reachable.** Disable it outside development.

## Roadmap

- [x] **Phase 1:** FastAPI agent with a hand-written tool loop, streaming, provider fallback, JWT auth end to end
- [x] **Phase 2:** Booking, mock payment, cancellation and refunds, approval-gated agent actions, audit log, booking UI, My trips, OpenAPI docs
- [ ] **Phase 3:** RAG over fare rules and airline policies with citations (pgvector), disruption handling, automated evals in CI, observability and cost tracking, stronger guardrails, AWS deployment
