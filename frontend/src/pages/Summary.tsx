import { useState, type FormEvent } from "react";
import { AlertTriangle, BookOpen, FileText, ListChecks, LoaderCircle, Scale, Sparkles, type LucideIcon } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { apiMessage } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { postSummarize } from "@/services/api";

type SummaryData = Awaited<ReturnType<typeof postSummarize>>;

function SummarySection({ icon: Icon, title, items, tone }: { icon: LucideIcon; title: string; items: string[]; tone: string }) {
  if (!items.length) return null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <span className="aurora-icon h-8 w-8 rounded-lg" data-tone={tone}><Icon className="h-4 w-4" aria-hidden="true" /></span>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="list-disc space-y-2 pl-4 text-sm leading-relaxed text-foreground marker:text-primary">
          {items.map((item, index) => <li key={index} className="[overflow-wrap:anywhere]">{item}</li>)}
        </ul>
      </CardContent>
    </Card>
  );
}

export function Summary() {
  const [text, setText] = useState("");
  const [data, setData] = useState<SummaryData | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  async function summarize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !text.trim()) return;

    setBusy(true);
    setFailure("");
    setData(null);
    try {
      setData(await postSummarize(text, "simple"));
    } catch (error) {
      setFailure(apiMessage(error, "Le résumé est indisponible. Vous pouvez réessayer avec le texte saisi."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageContainer>
      <div className={cn("workspace-grid", (data || busy) && "items-start")}>
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle as="h2" className="flex items-center gap-2">
              <span className="aurora-icon h-9 w-9 rounded-lg" data-tone="violet"><BookOpen className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <label htmlFor="summary-text">Texte à analyser</label>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            <form className="flex flex-1 flex-col items-start gap-3" onSubmit={summarize}>
              <Textarea
                id="summary-text"
                className="min-h-44 flex-1 resize-y bg-surface-muted/65 text-[15px] leading-relaxed xl:min-h-56"
                placeholder="Collez le texte d’un règlement, d’un guide ou d’un descriptif de filière…"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <Button type="submit" disabled={busy || !text.trim()} className="gap-2 whitespace-normal text-left">
                {busy ? <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />}
                {busy ? "Génération en cours…" : "Générer le résumé structuré"}
              </Button>
              {failure && <p className="notice" data-state="error" role="alert">{failure}</p>}
            </form>
          </CardContent>
        </Card>

        <section aria-label="Résultat de la synthèse" className="min-w-0 space-y-3">
          {busy ? (
            <Card>
              <CardContent className="space-y-3 p-4">
                <p className="text-sm font-semibold text-muted" role="status">Analyse du document…</p>
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ) : data ? (
            <>
              <Card className="aurora-feature" data-tone="blue">
                <CardHeader>
                  <CardTitle as="h2" className="flex items-center gap-2">
                    <span className="aurora-icon h-9 w-9 rounded-xl"><FileText className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                    <span role="status">Résumé global</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="max-w-[75ch] whitespace-pre-wrap text-[15px] leading-relaxed [overflow-wrap:anywhere]">{data.summary}</p>
                </CardContent>
              </Card>
              <div className="grid gap-3 sm:grid-cols-2">
                <SummarySection icon={ListChecks} title="Points clés" items={data.key_points} tone="cyan" />
                <SummarySection icon={Scale} title="Démarches et conditions" items={data.obligations} tone="blue" />
                <SummarySection icon={AlertTriangle} title="Points de vigilance" items={data.risks} tone="amber" />
                <SummarySection icon={FileText} title="Échéances et références" items={data.key_articles} tone="violet" />
              </div>
            </>
          ) : (
            <EmptyState className="summary-placeholder h-full min-h-48 xl:min-h-72" icon={FileText} title="Votre synthèse apparaîtra ici" description="Collez un texte pour en extraire les points clés, les démarches et les références." />
          )}
        </section>
      </div>
    </PageContainer>
  );
}
