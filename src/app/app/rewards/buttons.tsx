"use client";
import { ActionButton } from "@/components/client";

export function RedeemButton({ id, name, cost, disabled, label }: { id: string; name: string; cost: number; disabled: boolean; label: string }) {
  return <ActionButton url={`/api/rewards/${id}/redeem`} size="sm" disabled={disabled} confirm={`Spend ${cost} HexaCoins on ${name}?`} success={`Redeemed ${name}`}>{label}</ActionButton>;
}
export function CancelRedemption({ id }: { id: string }) {
  return <ActionButton url={`/api/redemptions/${id}/cancel`} size="sm" variant="ghost" confirm="Cancel this request and get your coins back?" success="Cancelled — coins refunded">Cancel</ActionButton>;
}
