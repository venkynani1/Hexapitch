"use client";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";
import { useAction } from "@/components/client";

export function HostButton({ quizId, disabled }: { quizId: string; disabled?: boolean }) {
  const router = useRouter();
  const { busy, run } = useAction();
  return <Button size="sm" variant="secondary" disabled={disabled || busy} onClick={async () => { const s = await run(() => api<{ id: string }>("POST", "/api/admin/quiz-sessions", { quizId }), { refresh: false }); if (s) router.push(`/admin/live/quiz/${s.id}`); }}>Host live</Button>;
}
