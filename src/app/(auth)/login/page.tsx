import { Suspense } from "react";
import { env } from "@/lib/env";
import { LoginForm } from "./form";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <Suspense><LoginForm demo={env.demoMode} /></Suspense>;
}
