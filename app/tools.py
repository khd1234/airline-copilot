import json
import re
import hashlib
import uuid
import httpx
from dataclasses import dataclass, field
from .config import BOOKING_API_URL, RAG_MIN_SCORE, RAG_TOP_K


IATA = re.compile(r"^[A-Za-z]{3}$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PNR = re.compile(r"^[A-Za-z0-9]{6}$")
MAX_PROPOSALS_PER_RUN = 2
PROPOSAL_TOOLS = {"propose_booking", "propose_cancel"}
FLIGHT_ID = re.compile(r"^[A-Za-z0-9]{2,8}-[A-Z]{3}-[A-Z]{3}-\d{4}-\d{2}-\d{2}$")
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@dataclass(frozen=True)
class ToolContext:
    """Server-side info for a tool call. The model never sees or controls this."""

    token: str | None = None
    run_id: str = field(default_factory=lambda: uuid.uuid4().hex)   # one per chat request
    proposals: list = field(default_factory=list)                   # proposals made this run    

def _get(path: str, params: dict | None = None, token: str | None = None):
    """Call the booking API. Errors become {"error": ...} so the model can explain."""
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    try:
        r = httpx.get(f"{BOOKING_API_URL}{path}", params=params, headers=headers, timeout=10)
    except httpx.HTTPError:
        return {"error": "Booking service is unreachable"}
    if r.status_code == 200:
        return r.json()
    try:
        detail = r.json().get("detail", "")
    except ValueError:
        detail = ""
    return {"error": detail or f"Booking service error {r.status_code}", "status": r.status_code}

def _post(path: str, body: dict, token: str, extra_headers: dict | None = None):
    """POST to the booking API. Errors become {"error": ...} so the model can explain."""
    headers = {"Authorization": f"Bearer {token}", **(extra_headers or {})}
    try:
        r = httpx.post(f"{BOOKING_API_URL}{path}", json=body, headers=headers, timeout=10)
    except httpx.HTTPError:
        return {"error": "Booking service is unreachable"}
    if r.status_code in (200, 201):
        return r.json()
    try:
        detail = r.json().get("detail", "")
    except ValueError:
        detail = ""
    return {"error": detail or f"Booking service error {r.status_code}", "status": r.status_code}


# Every tool now takes ctx first. Only the tools that need the user's identity use it.

def search_flights(ctx: ToolContext, origin: str, destination: str, date: str):
    if not (IATA.match(origin) and IATA.match(destination)):
        return {"error": "origin and destination must be 3-letter airport codes"}
    if not DATE.match(date):
        return {"error": "date must be YYYY-MM-DD"}
    # Public endpoint: deliberately no token.
    data = _get("/flights/search", {"origin": origin, "destination": destination, "date": date})
    if isinstance(data, dict) and "error" in data:
        return data
    return {"count": len(data), "flights": data}


def get_booking(ctx: ToolContext, pnr: str):
    if not PNR.match(pnr):
        return {"error": "pnr must be 6 letters or digits"}
    return _get(f"/bookings/{pnr}", token=ctx.token)   # the user's token

def list_my_bookings(ctx: ToolContext):
    data = _get("/bookings", token=ctx.token)
    if isinstance(data, dict) and "error" in data:
        return data
    return {"count": len(data), "bookings": data}


def get_fare_rules(ctx: ToolContext, fare_type: str):
    if not re.match(r"^[A-Za-z]{3,10}$", fare_type):
        return {"error": "invalid fare type"}
    return _get(f"/fare-rules/{fare_type}")

def search_policies(ctx: ToolContext, query: str):
    """Search the airline's policy documents (refunds, baggage, changes, delays)."""
    if not isinstance(query, str) or not 3 <= len(query.strip()) <= 300:
        return {"error": "query must be a short question or phrase"}

    # Imported here so the agent still starts if the RAG database is down.
    from .rag.search import search

    try:
        hits = search(query.strip(), k=RAG_TOP_K)
    except Exception:
        return {"error": "Policy search is unavailable right now"}

    good = [h for h in hits if h.score >= RAG_MIN_SCORE]
    if not good:
        return {
            "results": [],
            "note": "No relevant policy text found. Tell the user you don't have that information.",
        }
    return {
        "results": [
            {"source": h.source, "section": h.section, "text": h.content, "score": round(h.score, 3)}
            for h in good
        ]
    }

def list_airports(ctx: ToolContext):
    return _get("/airports")

def _idempotency_key(ctx: ToolContext, tool: str, payload: dict) -> str:
    raw = json.dumps([ctx.run_id, tool, payload], sort_keys=True)
    return hashlib.sha256(raw.encode()).hexdigest()

def _proposal_result(data: dict):
    if "error" in data:
        return data
    return {
        "pending_action_id": data["id"],
        "type": data["type"],
        "status": "AWAITING_HUMAN_APPROVAL",
        "summary": data["summary"],                       # written by Spring, not by us
        "quoted_amount_inr": data["quoted_amount_inr"],
        "expires_at": data["expires_at"],
        "note": "Nothing has been booked or cancelled. The user must press Approve on the card.",
    }

def _guard_proposal(ctx: ToolContext):
    if not ctx.token:
        return {"error": "Not logged in", "status": 401}
    if len(ctx.proposals) >= MAX_PROPOSALS_PER_RUN:
        return {"error": "Too many proposals in one request. Ask the user what to do next."}
    return None


def propose_booking(ctx: ToolContext, flight_id: str, passenger_names: list, contact_email: str):
    if (blocked := _guard_proposal(ctx)):
        return blocked
    assert ctx.token is not None
    if not isinstance(flight_id, str) or not FLIGHT_ID.match(flight_id):
        return {"error": "flight_id must be copied exactly from search results"}
    if (not isinstance(passenger_names, list) or not 1 <= len(passenger_names) <= 9
            or not all(isinstance(n, str) and 2 <= len(n.strip()) <= 80 for n in passenger_names)):
        return {"error": "passenger_names must be 1 to 9 full names"}
    if not isinstance(contact_email, str) or not EMAIL.match(contact_email):
        return {"error": "contact_email must be a valid email address"}

    body = {
        "flight_id": flight_id,
        "contact_email": contact_email,
        "passengers": [{"full_name": n.strip()} for n in passenger_names],
    }
    key = _idempotency_key(ctx, "propose_booking", body)
    data = _post("/pending-actions/book", body, ctx.token,
                 {"Idempotency-Key": key, "X-Source": "agent"})
    result = _proposal_result(data)
    if "error" not in result:
        ctx.proposals.append(result["pending_action_id"])
    return result


def propose_cancel(ctx: ToolContext, pnr: str):
    if (blocked := _guard_proposal(ctx)):
        return blocked
    assert ctx.token is not None
    if not isinstance(pnr, str) or not PNR.match(pnr):
        return {"error": "pnr must be 6 letters or digits"}

    body = {"pnr": pnr.upper()}
    key = _idempotency_key(ctx, "propose_cancel", body)
    data = _post("/pending-actions/cancel", body, ctx.token,
                 {"Idempotency-Key": key, "X-Source": "agent"})
    result = _proposal_result(data)
    if "error" not in result:
        ctx.proposals.append(result["pending_action_id"])
    return result

def run_tool(name: str, raw_arguments: str, ctx: ToolContext):
    """Run a tool the model asked for. Never raises: errors go back to the model."""
    fn = REGISTRY.get(name)
    if not fn:
        return {"error": f"unknown tool '{name}'"}
    try:
        args = json.loads(raw_arguments or "{}")
    except json.JSONDecodeError:
        return {"error": "arguments were not valid JSON"}
    if not isinstance(args, dict):
        return {"error": "arguments must be a JSON object"}
    try:
        return fn(ctx, **args)   # ctx comes from the server; args come from the model
    except TypeError as e:
        return {"error": f"bad arguments: {e}"}


# ---- what the model sees ----

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_flights",
            "description": "Search available flights between two airports on a given date.",
            "parameters": {
                "type": "object",
                "properties": {
                    "origin": {"type": "string", "description": "IATA code, e.g. DEL"},
                    "destination": {"type": "string", "description": "IATA code, e.g. BOM"},
                    "date": {"type": "string", "description": "Travel date, YYYY-MM-DD"},
                    "max_price": {"type": "integer", "description": "Optional maximum price in INR"},
                },
                "required": ["origin", "destination", "date"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_booking",
            "description": "Look up an existing booking by its 6-character PNR.",
            "parameters": {
                "type": "object",
                "properties": {"pnr": {"type": "string", "description": "e.g. ABC123"}},
                "required": ["pnr"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_fare_rules",
            "description": "Get change, cancellation and baggage rules for a fare type (SAVER or FLEX).",
            "parameters": {
                "type": "object",
                "properties": {"fare_type": {"type": "string", "description": "SAVER or FLEX"}},
                "required": ["fare_type"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_airports",
            "description": "List all airports the airline serves.",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_my_bookings",
            "description": "List all bookings for the current user.",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
       {
        "type": "function",
        "function": {
            "name": "propose_booking",
            "description": (
                "Prepare a flight booking for the user to approve. This does NOT book anything: "
                "it creates an approval card the user must confirm. Only call it when you have a "
                "flight_id from search results, every passenger's full name, and a contact email."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "flight_id": {"type": "string", "description": "Exact flight_id from search_flights"},
                    "passenger_names": {"type": "array", "items": {"type": "string"},
                                        "description": "Full name of each passenger"},
                    "contact_email": {"type": "string"},
                },
                "required": ["flight_id", "passenger_names", "contact_email"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "propose_cancel",
            "description": (
                "Prepare a booking cancellation for the user to approve. This does NOT cancel "
                "anything: it creates an approval card showing the refund. Look the booking up "
                "first. If the user explicitly asked to cancel this same PNR, that is confirmation "
                "to prepare the proposal; do not ask them to confirm the PNR again."
            ),
            "parameters": {
                "type": "object",
                "properties": {"pnr": {"type": "string", "description": "6-character booking reference"}},
                "required": ["pnr"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_policies",
            "description": (
                "Search the airline's written policies: cancellation and refund rules, baggage "
                "allowance, date changes, delays, no-shows, name corrections. Use this for ANY "
                "question about rules or policies. Pass the user's question as the query."
            ),
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string", "description": "The policy question, in plain words"}},
                "required": ["query"],
            },
        },
    },
]

REGISTRY = {
    "search_flights": search_flights,
    "get_booking": get_booking,
    "list_my_bookings": list_my_bookings,
    "get_fare_rules": get_fare_rules,
    "list_airports": list_airports,
    "propose_booking": propose_booking,
    "propose_cancel": propose_cancel,
    "search_policies": search_policies, 
}
