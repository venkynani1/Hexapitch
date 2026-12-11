"use client";
import { ActionButton } from "@/components/client";
export function DemoReset({ disabled }: { disabled: boolean }) {
  return <ActionButton url="/api/admin/demo-reset" variant="danger" disabled={disabled} confirm="Reset ALL data to the demo state? You'll be signed out." success="Demo data restored" onDone={() => { window.location.href = "/login"; }}>Reset demo data</ActionButton>;
}
