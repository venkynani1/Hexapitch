"use client";
import * as React from "react";
import { Button } from "@/components/ui";
export function SecretReveal({ secret }: { secret: string }) {
  const [show, setShow] = React.useState(false);
  return <div><p className="text-muted">Webhook signing secret</p><div className="flex items-center gap-2"><code className="font-mono break-all">{show ? secret : "•".repeat(28)}</code><Button size="sm" variant="ghost" onClick={() => setShow(!show)}>{show ? "Hide" : "Reveal"}</Button></div></div>;
}
