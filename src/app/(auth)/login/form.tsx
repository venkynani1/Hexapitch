"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Card, Field, Input } from "@/components/ui";

const DEMO = [
  { role: "CANDIDATE", label: "Candidate" },
  { role: "SUPER_ADMIN", label: "Super Admin" },
  { role: "ENGAGEMENT_ADMIN", label: "Engagement Admin" },
  { role: "EVENT_HOST", label: "Event Host" },
  { role: "EVALUATOR", label: "Evaluator" },
];

export function LoginForm({ demo }: { demo: boolean }) {
  const params = useSearchParams();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const go = (r: { redirect: string }) => {
    const next = params.get("next");
    window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : r.redirect;
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { go(await api<{ redirect: string }>("POST", "/api/auth/login", { email, password })); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <Card className="p-6 md:p-8">
      <h1 className="text-2xl font-bold">Sign in to HexaVerse</h1>
      <p className="text-sm text-muted mt-1">Use the email your Segue invitation was sent to.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="Email"><Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
        <Button className="w-full" size="lg" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Sign in</Button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <Link href="/forgot-password" className="text-brand-400 hover:underline">Forgot password?</Link>
        <span className="text-muted">No public sign-up</span>
      </div>
      {demo && (
        <div className="mt-8 border-t border-line pt-5">
          <p className="text-sm font-medium">Demo environment</p>
          <p className="text-xs text-muted mb-3">Sign in as a fictional demo account. Demo sign-in is disabled outside demo mode.</p>
          <div className="flex flex-wrap gap-2">
            {DEMO.map((d) => (
              <Button key={d.role} variant="secondary" size="sm" disabled={busy} onClick={async () => {
                setBusy(true);
                try { go(await api<{ redirect: string }>("POST", "/api/auth/demo", { role: d.role })); } catch (err) { setError((err as Error).message); setBusy(false); }
              }}>{d.label}</Button>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
