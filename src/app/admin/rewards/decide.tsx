"use client";
import { ActionButton } from "@/components/client";
export function Decide({ id, status }: { id: string; status: string }) {
  const b = (decision: string, label: string, variant: "primary" | "secondary" | "danger" = "secondary") => <ActionButton key={decision} url={`/api/admin/redemptions/${id}`} body={{ decision }} size="sm" variant={variant} success={label}>{label}</ActionButton>;
  return <span className="flex gap-1 justify-end">{status === "PENDING" && b("APPROVE", "Approve", "primary")}{["PENDING", "APPROVED"].includes(status) && b("FULFIL", "Mark fulfilled")}{["PENDING", "APPROVED"].includes(status) && b("REJECT", "Reject & refund", "danger")}</span>;
}
