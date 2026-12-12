export type PendingAction = {
  id: string;
  type: "BOOK" | "CANCEL";
  summary: string;
  quoted_amount_inr: number;
  expires_at: string;
};