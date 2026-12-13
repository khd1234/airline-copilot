import { AuthError } from "@/lib/chat";
import type { components } from "@/lib/api-types";

// FlightDto is a Java record, so Spring serializes every field. openapi-typescript
// currently marks its fields optional because the OpenAPI schema doesn't mark them required.
export type Flight = Required<components["schemas"]["FlightDto"]>;

export type Booking = {
  pnr: string;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED";
  passenger: string | null;
  passengers: string[];
  flight_id: string;
  flight_no: string;
  origin: string;
  destination: string;
  departure: string;
  arrival: string;
  fare_type: string;
  total_price_inr: number;
  total_paid_inr: number;
  refunded_inr: number;
};

export type NewBooking = {
  flight_id: string;
  contact_email: string;
  passengers: { full_name: string }[];
};

export type Cancellation = {
  pnr: string;
  status: string;
  refund_inr: number;
  cancellation_fee_inr: number;
  explanation: string;
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (res.status === 401) throw new AuthError("Not logged in");
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.detail ?? `Request failed (${res.status})`);
  return data as T;
}

export const searchFlights = (origin: string, destination: string, date: string) =>
  request<Flight[]>(`/api/flights/search?origin=${origin}&destination=${destination}&date=${date}`);

export const getFlight = (id: string) => request<Flight>(`/api/flights/${id}`);

export const createBooking = (body: NewBooking, idempotencyKey: string) =>
  request<Booking>("/api/bookings", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(body),
  });

export const getBooking = (pnr: string) => request<Booking>(`/api/bookings/${pnr}`);

export const listBookings = () => request<Booking[]>("/api/bookings");

export const payBooking = (pnr: string, payment_token: string) =>
  request<Booking>(`/api/bookings/${pnr}/pay`, {
    method: "POST",
    body: JSON.stringify({ payment_token }),
  });

export const getCancellationQuote = (pnr: string) =>
  request<Cancellation>(`/api/bookings/${pnr}/cancellation-quote`);

export const cancelBooking = (pnr: string) =>
  request<Cancellation>(`/api/bookings/${pnr}/cancel`, { method: "POST", body: "{}" });