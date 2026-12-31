import { useId, useState } from "react";
import { ChevronDown, GitBranch } from "lucide-react";
import { LegalMarkdown } from "@/components/chat/LegalMarkdown";
import { ResponseMeta } from "@/components/chat/ResponseMeta";
import { SourceCard } from "@/components/SourceCard";
import { Badge } from "@/components/ui/badge";
import { workflowStepLabel } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import type { ChatResponse } from "@/types";

export function LegalAnswer({ data, compact }: { data: ChatResponse; compact?: boolean }) {
  const [sourcesOpen, setSourcesOpen] = useState(true);
  const sourcesId = useId();

  return (
    <div className="space-y-3">
      <ResponseMeta data={data} />
      {!compact && <Badge variant="secondary">{data.model}</Badge>}

      {!!data.citations?.length && (
        <section>
          <button
            type="button"
            onClick={() => setSourcesOpen((open) => !open)}
            aria-expanded={sourcesOpen}
            aria-controls={sourcesId}
            className="flex min-h-9 w-full items-center justify-between gap-2 rounded-xl border bg-surface-muted px-3 py-2 text-sm font-bold transition-colors hover:bg-accent-soft"
          >
            Sources ({data.citations.length})
            <ChevronDown className={cn("h-4 w-4 transition-transform", sourcesOpen && "rotate-180")} aria-hidden="true" />
          </button>
          <div id={sourcesId} hidden={!sourcesOpen} className="mt-2 space-y-2">
            {data.citations.map((citation, index) => <SourceCard key={index} c={citation} />)}
          </div>
        </section>
      )}

      <details className="group rounded-xl border bg-surface-muted/60">
        <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          Fiche de réponse
          <ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="border-t bg-surface p-3"><LegalMarkdown content={data.answer} /></div>
      </details>

      {!!data.workflowTrace?.length && (
        <details className="group rounded-xl border bg-surface-muted/60">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <GitBranch className="h-4 w-4 text-primary" aria-hidden="true" />
            Transparence RAG
            <ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ol className="list-decimal space-y-1 border-t px-3 py-2 pl-7 text-xs text-muted">
            {data.workflowTrace.map((item, index) => <li key={index} className="[overflow-wrap:anywhere]">{workflowStepLabel(item.step)}</li>)}
          </ol>
        </details>
      )}
    </div>
  );
}
