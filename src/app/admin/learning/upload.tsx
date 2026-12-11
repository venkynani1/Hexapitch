"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Card } from "@/components/ui";
import { useToast } from "@/components/client";

export function ResourceUpload() {
  const toast = useToast();
  const [id, setId] = React.useState<string | null>(null);
  return (
    <Card className="p-4 flex flex-wrap items-center gap-3 text-sm">
      <span className="font-medium">Upload a document (PDF, PPTX, DOCX, image)</span>
      <input type="file" accept=".pdf,.pptx,.docx,.png,.jpg,.jpeg" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        const fd = new FormData(); fd.append("file", f); fd.append("purpose", "RESOURCE");
        try { const r = await api<{ id: string }>("POST", "/api/files", fd); setId(r.id); toast("Uploaded — paste the file ID into a resource"); } catch (err) { toast((err as Error).message, "err"); }
      }} />
      {id && <code className="rounded bg-surface2 px-2 py-1 font-mono">{id}</code>}
    </Card>
  );
}
