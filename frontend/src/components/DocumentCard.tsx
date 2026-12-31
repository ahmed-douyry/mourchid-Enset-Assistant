import { ChevronDown, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import { Button } from "@/components/ui/button";
import { documentFormat, documentStatuses } from "@/lib/documents";
import { cn } from "@/lib/utils";
import { documentName, plural } from "@/lib/presentation";
import type { DocumentItem } from "@/types";

export function DocumentCard({ doc, onDelete, layout }: { doc: DocumentItem; onDelete?: () => void; layout: "grid" | "list" }) {
  const name = documentName(doc.filename);
  const format = documentFormat(name);
  const status = Object.hasOwn(documentStatuses, doc.status)
    ? documentStatuses[doc.status]
    : { label: "Statut inconnu", status: "idle" as const };

  return (
    <Card className={cn("document-card flex h-full min-w-0 flex-col", layout === "list" && "sm:grid sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] sm:items-start")}>
      <CardHeader className="flex flex-row items-start gap-3 pb-2">
        <span className="aurora-icon h-9 w-9 rounded-lg" data-tone={format.tone}>
          <format.icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <CardTitle className="text-base leading-snug [overflow-wrap:anywhere]">
            {name.split(/(?<=[_-])|(?=\.[^.]+$)/).map((part, index) => <span key={index}>{index > 0 && <wbr />}{part}</span>)}
          </CardTitle>
          <p className="mt-1 text-xs tabular-nums text-muted">{format.label} · {plural(doc.chunkCount, "fragment indexé", "fragments indexés")}</p>
        </div>
        <StatusPill {...status} className="shrink-0" />
      </CardHeader>
      <CardContent className={cn("mt-auto pt-2", layout === "list" && "sm:mt-0 sm:pb-2 sm:pt-2")}>
        <div className={cn("flex min-w-0 flex-wrap items-start justify-between gap-1 border-t pt-2", layout === "list" && "sm:border-t-0")}>
          <details className="group min-w-0 flex-1">
            <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-muted transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
              <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              Détails
            </summary>
            <dl className="space-y-2 px-1 pb-1 pt-2 text-xs">
              <div>
                <dt className="font-semibold">Identifiant technique</dt>
                <dd className="mt-0.5 break-all font-mono text-muted">{doc.documentId}</dd>
              </div>
              {(doc.metadata?.access_level === "public" || doc.metadata?.access_level === "restricted") && (
                <div>
                  <dt className="font-semibold">Visibilité</dt>
                  <dd className="mt-0.5 text-muted">{doc.metadata.access_level === "public" ? "Public" : "Restreint"}</dd>
                </div>
              )}
            </dl>
          </details>
          {onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Supprimer ${name}`}
              className="h-8 gap-1.5 px-2 text-danger hover:bg-danger/10 hover:text-danger"
              onClick={onDelete}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Supprimer
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
