import { Badge } from "@/components/ui";
import type { Booking } from "@/lib/api";

const CONFIG: Record<Booking["status"], { label: string; tone: "warning" | "success" | "neutral" }> = {
  PENDING_PAYMENT: { label: "Awaiting payment", tone: "warning" },
  CONFIRMED: { label: "Confirmed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export default function StatusBadge({ status }: { status: Booking["status"] }) {
  const { label, tone } = CONFIG[status];
  return (
    <Badge tone={tone} dot>
      {label}
    </Badge>
  );
}