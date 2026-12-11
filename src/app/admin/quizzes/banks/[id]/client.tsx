"use client";
import * as React from "react";
import { Download, Upload } from "lucide-react";
import { api } from "@/lib/client";
import { ModalButton, ActionButton, useAction } from "@/components/client";
import { QuestionEditor } from "@/components/admin/question-editor";
import { useRouter } from "next/navigation";

export function BankTools({ bankId }: { bankId: string }) {
  const router = useRouter();
  const { busy, run } = useAction();
  return (
    <div className="flex flex-wrap gap-2">
      <ModalButton label="Add question" title="New question" wide>{(close) => <QuestionEditor bankId={bankId} onDone={() => { close(); router.refresh(); }} />}</ModalButton>
      <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface2 px-4 text-sm font-semibold"><Upload className="h-4 w-4" />{busy ? "Importing…" : "Upload Excel"}
        <input type="file" accept=".xlsx" className="sr-only" onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          const fd = new FormData(); fd.append("file", f);
          const r = await run(() => api<{ row: number; ok: boolean; error?: string }[]>("POST", `/api/admin/banks/${bankId}/import`, fd));
          if (r) { const bad = r.filter((x) => !x.ok); alert(`${r.length - bad.length} questions imported.${bad.length ? `\n\nSkipped:\n${bad.map((b) => `Row ${b.row}: ${b.error}`).join("\n")}` : ""}`); }
          e.target.value = "";
        }} />
      </label>
      <a href="/api/admin/questions/template" className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold hover:bg-surface2"><Download className="h-4 w-4" />Question template</a>
    </div>
  );
}

export function EditQuestion({ bankId, q }: { bankId: string; q: { id: string; type: string; prompt: string } & Record<string, unknown> }) {
  const router = useRouter();
  return (
    <div className="flex gap-1 shrink-0">
      <ModalButton label="Edit" title="Edit question" variant="ghost" size="sm" wide>{(close) => <QuestionEditor bankId={bankId} initial={q as never} onDone={() => { close(); router.refresh(); }} />}</ModalButton>
      <ActionButton method="DELETE" url={`/api/admin/crud/question/${q.id}`} variant="ghost" size="sm" confirm="Delete this question? It will be removed from any quiz using it.">Delete</ActionButton>
    </div>
  );
}
