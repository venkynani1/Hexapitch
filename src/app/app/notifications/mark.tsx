"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { ActionButton } from "@/components/client";

export function MarkAll() { return <ActionButton url="/api/me/notifications" body={{ all: true }} variant="secondary" size="sm">Mark all as read</ActionButton>; }

/** Marks items read a moment after they're seen, so the unread dot is visible on arrival. */
export function MarkOnView({ ids, announcementId }: { ids?: string[]; announcementId?: string }) {
  const router = useRouter();
  React.useEffect(() => {
    const t = setTimeout(() => api("POST", "/api/me/notifications", { ids: ids ?? [], announcementId }).then(() => router.refresh()).catch(() => {}), 2500);
    return () => clearTimeout(t);
  }, [ids, announcementId, router]);
  return null;
}
