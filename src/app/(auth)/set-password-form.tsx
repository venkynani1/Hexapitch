"use client";
import * as React from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Card, Field, Input } from "@/components/ui";

export function SetPasswordForm({ token, name, email, mode, consentText }: { token?: string; name: string; email: string; mode: "activate" | "reset" | "change"; consentText?: string }) {
  const [pw, setPw] = React.useState("");
  const [pw2, setPw2] = React.useState("");
  const [current, setCurrent] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const checks = [
    { ok: pw.length >= 10, t: "10+ characters" },
    { ok: /[A-Z]/.test(pw) && /[a-z]/.test(pw), t: "Upper and lower case" },
    { ok: /\d/.test(pw), t: "A number" },
    { ok: pw.length > 0 && pw === pw2, t: "Passwords match" },
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const url = mode === "activate" ? "/api/auth/activate" : mode === "reset" ? "/api/auth/reset" : "/api/auth/change-password";
      const r = await api<{ redirect: string }>("POST", url, { token, password: pw, currentPassword: current || undefined, consent });
      window.location.href = r.redirect;
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <Card className="p-6 md:p-8">
      <h1 className="text-2xl font-bold">{mode === "activate" ? `Welcome, ${name}` : mode === "reset" ? "Choose a new password" : "Set a new password"}</h1>
      <p className="text-sm text-muted mt-1">{mode === "activate" ? "Create a password to activate your HexaVerse account." : `For ${email}`}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="Email"><Input value={email} disabled /></Field>
        {mode === "change" && <Field label="Current password" hint="The temporary password from your email"><Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></Field>}
        <Field label="New password"><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></Field>
        <Field label="Confirm password"><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></Field>
        <ul className="grid grid-cols-2 gap-1.5 text-xs">
          {checks.map((c) => <li key={c.t} className={c.ok ? "text-emerald-500" : "text-muted"}>{c.ok ? "✓" : "○"} {c.t}</li>)}
        </ul>
        {consentText && (
          <label className="flex gap-3 text-xs text-muted leading-relaxed rounded-xl border border-line p-3">
            <input type="checkbox" className="mt-0.5 accent-brand-500" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
            <span>{consentText}</span>
          </label>
        )}
        {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
        <Button className="w-full" size="lg" disabled={busy || !checks.every((c) => c.ok) || (!!consentText && !consent)}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}{mode === "activate" ? "Activate account" : "Save password"}
        </Button>
      </form>
    </Card>
  );
}
