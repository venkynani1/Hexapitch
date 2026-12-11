"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Button, Input } from "@/components/ui";
import { useAction } from "@/components/client";

export function JoinByCode() {
  const [code, setCode] = React.useState("");
  const { busy, run } = useAction();
  const router = useRouter();
  return (
    <form className="flex flex-col sm:flex-row sm:items-end gap-3" onSubmit={async (e) => {
      e.preventDefault();
      const r = await run(() => api<{ sessionId: string }>("POST", "/api/quiz/join", { code }), { refresh: false });
      if (r) router.push(`/app/quiz/${r.sessionId}`);
    }}>
      <div className="flex-1">
        <label htmlFor="code" className="text-sm font-medium">Have a quiz code?</label>
        <Input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="HEXA42" className="mt-1.5 h-12 font-mono text-xl tracking-[0.3em] uppercase" maxLength={10} autoComplete="off" />
      </div>
      <Button size="lg" disabled={busy || code.length < 4}>Join quiz</Button>
    </form>
  );
}
