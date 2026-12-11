"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  React.useEffect(() => { const i = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000); return () => clearInterval(i); }, [router, seconds]);
  return null;
}
