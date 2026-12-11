"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Card, Field, Input } from "@/components/ui";

export default function Forgot() {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <Card className="p-6 md:p-8">
      <h1 className="text-2xl font-bold">Reset your password</h1>
      {sent ? (
        <p className="text-muted mt-3">If an active account exists for {email}, a reset link is on its way. It expires in 72 hours.</p>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={async (e) => { e.preventDefault(); try { await api("POST", "/api/auth/forgot", { email }); setSent(true); } catch (err) { setError((err as Error).message); } }}>
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {error && <p className="text-sm text-rose-500">{error}</p>}
          <Button className="w-full" size="lg">Send reset link</Button>
        </form>
      )}
      <a href="/login" className="inline-block mt-5 text-sm text-brand-400 hover:underline">Back to sign in</a>
    </Card>
  );
}
