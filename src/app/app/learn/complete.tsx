"use client";
import { Check } from "lucide-react";
import { ActionButton } from "@/components/client";

export function CompleteButton({ id, done }: { id: string; done: boolean }) {
  if (done) return <span className="inline-flex items-center gap-1 text-sm text-emerald-400"><Check className="h-4 w-4" />Done</span>;
  return <ActionButton url={`/api/learning/${id}/complete`} variant="secondary" size="sm" success="Nice — XP added">Mark done</ActionButton>;
}
