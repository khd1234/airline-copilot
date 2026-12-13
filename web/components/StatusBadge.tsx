import type { Booking } from "@/lib/api";

const STYLES: Record<Booking["status"], string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-200 text-gray-700",
};

export default function StatusBadge({ status }: { status: Booking["status"] }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {status.replace("_", " ")}
    </span>
  );
}