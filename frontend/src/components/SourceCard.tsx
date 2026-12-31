import { FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { documentName } from "@/lib/presentation";
import type { CitationItem } from "@/types";

export function SourceCard({ c }: { c: CitationItem }) {
  const metadata = [c.article_number && `Art. ${c.article_number}`, c.source].filter(Boolean).join(" · ");
  return (
    <Card className="bg-surface-muted/40 shadow-none">
      <CardHeader className="flex flex-row items-start gap-2 p-3 pb-2">
        <span className="aurora-icon h-8 w-8 rounded-lg" data-tone="cyan">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <CardTitle className="text-sm">{c.document_title ? documentName(c.document_title) : "Document"}</CardTitle>
          {metadata && <p className="mt-0.5 text-xs text-muted">{metadata}</p>}
        </div>
        {typeof c.relevance_score === "number" && (
          <Badge variant="secondary" title="Pertinence" className="shrink-0 tabular-nums">{Math.round(c.relevance_score * 100)} %</Badge>
        )}
      </CardHeader>
      {(c.excerpt || c.official_hint) && (
        <CardContent className="space-y-2 px-3 pb-3 pt-0 [overflow-wrap:anywhere]">
          {c.excerpt && <blockquote className="whitespace-pre-wrap border-l-2 border-control pl-2.5 text-xs leading-relaxed text-foreground">{c.excerpt}</blockquote>}
          {c.official_hint && <p className="text-xs text-muted">{c.official_hint}</p>}
        </CardContent>
      )}
    </Card>
  );
}
