export const AIRPORTS: Record<string, string> = {
  DEL: "Delhi",
  BOM: "Mumbai",
  BLR: "Bengaluru",
  HYD: "Hyderabad",
  MAA: "Chennai",
  CCU: "Kolkata",
};

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

// LocalDateTime has no timezone, so show the text as stored. No Date conversion.
export const timeOf = (iso: string) => iso.slice(11, 16);

export function dateOf(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  });
}

export function duration(dep: string, arr: string) {
  // Both strings are parsed the same way, so the difference is correct.
  const mins = Math.round((new Date(arr).getTime() - new Date(dep).getTime()) / 60000);
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

// Local date as YYYY-MM-DD. toISOString() would use UTC and be a day off in India mornings.
export function toYmd(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

// "Now" as local text, same shape as Spring's LocalDateTime ("2026-12-13T09:30"), for comparing.
export function nowLocal() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${toYmd(d)}T${p(d.getHours())}:${p(d.getMinutes())}`;
}