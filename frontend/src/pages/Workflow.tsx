import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Braces, ChevronDown, ChevronRight, GitBranch, History, RefreshCw, Search } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { WorkflowViewer } from "@/components/WorkflowViewer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { apiMessage, categoryLabel, plural } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { getWorkflowTrace, listWorkflowTraces, type WorkflowTraceSummary } from "@/services/api";
import type { WorkflowTraceItem } from "@/types";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" });

export function Workflow() {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromUrl = searchParams.get("id")?.trim();
  const [id, setId] = useState(fromUrl ?? "");
  const [trace, setTrace] = useState<WorkflowTraceItem[]>([]);
  const [logs, setLogs] = useState("");
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<WorkflowTraceSummary[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedId, setLoadedId] = useState("");
  const loadedIdRef = useRef("");
  const latestRequest = useRef(0);

  const refreshRecent = useCallback(async () => {
    setRecentLoading(true);
    setRecentError(false);
    try {
      setRecent(await listWorkflowTraces());
    } catch {
      setRecentError(true);
    } finally {
      setRecentLoading(false);
    }
  }, []);

  const load = useCallback(async (value: string) => {
    const target = value.trim();
    if (!target) return;
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const data = await getWorkflowTrace(target);
      if (request !== latestRequest.current) return;
      setTrace((data.workflowTrace || []) as WorkflowTraceItem[]);
      setLogs(JSON.stringify(data.state || {}, null, 2).slice(0, 8000));
      setId(target);
      setLoadedId(target);
      loadedIdRef.current = target;
      if (searchParams.get("id") !== target) setSearchParams({ id: target }, { replace: true });
    } catch (cause) {
      if (request !== latestRequest.current) return;
      setTrace([]);
      setLogs("");
      setLoadedId("");
      loadedIdRef.current = "";
      setError(apiMessage(cause, "Impossible de charger la trace."));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => { void refreshRecent(); }, [refreshRecent]);

  useEffect(() => {
    if (!fromUrl || loadedIdRef.current === fromUrl) return;
    setId(fromUrl);
    void load(fromUrl);
  }, [fromUrl, load]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loading) void load(id);
  }

  return (
    <PageContainer className="space-y-3">
      <Card>
        <form className="grid items-end gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={submit}>
          <label className="grid min-w-0 gap-1.5 text-xs font-semibold">
            Identifiant de la conversation
            <Input value={id} placeholder="Identifiant (UUID)" onChange={(event) => setId(event.target.value)} className="min-w-0 font-mono" />
          </label>
          <Button type="submit" disabled={loading || !id.trim()} className="gap-2">
            <Search className="h-4 w-4" aria-hidden="true" />
            {loading ? "Chargement…" : "Charger la trace"}
          </Button>
        </form>
      </Card>

      {error && <p className="notice [overflow-wrap:anywhere]" data-state="error" role="alert">{error}</p>}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(15rem,0.85fr)_minmax(0,1.4fr)]">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <CardTitle as="h2" className="flex items-center gap-2">
              <span className="aurora-icon h-8 w-8 rounded-lg" data-tone="violet"><History className="h-4 w-4" aria-hidden="true" /></span>
              Traces sauvegardées
            </CardTitle>
            <Button type="button" size="sm" variant="ghost" onClick={refreshRecent} disabled={recentLoading} className="h-8 gap-1.5 px-2">
              <RefreshCw className={`h-3.5 w-3.5 ${recentLoading ? "animate-spin" : ""}`} aria-hidden="true" />
              Actualiser
            </Button>
          </CardHeader>
          <CardContent>
            {recentLoading ? <Skeleton className="h-16" /> : recentError ? (
              <p className="notice" data-state="error" role="alert">Impossible de charger les traces sauvegardées.</p>
            ) : !recent.length ? (
              <EmptyState className="py-5" icon={History} title="Aucune trace enregistrée" description="Les traces sauvegardées à la fin des réponses apparaîtront ici." />
            ) : (
              <ul className="space-y-2">
                {recent.map((item) => {
                  const active = item.conversationId === loadedId;
                  const date = item.savedAt ? new Date(item.savedAt) : null;
                  return (
                    <li key={item.conversationId}>
                      <button
                        type="button"
                        onClick={() => load(item.conversationId)}
                        aria-pressed={active}
                        title={item.conversationId}
                        className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors hover:bg-accent-soft", active ? "border-focus bg-accent-soft" : "bg-surface-muted/70")}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold [overflow-wrap:anywhere]">{item.queryPreview || "Conversation sans aperçu"}</span>
                          <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted">
                            {item.queryType && <span>{categoryLabel(item.queryType)}</span>}
                            {typeof item.stepCount === "number" && <span>{plural(item.stepCount, "étape", "étapes")}</span>}
                            {date && Number.isFinite(date.getTime()) && <time dateTime={date.toISOString()}>{dateFormat.format(date)}</time>}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card aria-busy={loading}>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle as="h2" className="flex items-center gap-2">
              <span className="aurora-icon h-8 w-8 rounded-lg" data-tone="cyan"><GitBranch className="h-4 w-4" aria-hidden="true" /></span>
              Pipeline d’exécution
            </CardTitle>
            {loadedId && !loading && <StatusPill status="done" label={plural(trace.length, "étape enregistrée", "étapes enregistrées")} />}
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? <Skeleton className="h-40" /> : <WorkflowViewer trace={trace} />}
            {logs && !loading && (
              <details className="group rounded-xl border bg-surface-muted/75">
                <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  <Braces className="h-4 w-4 text-primary" aria-hidden="true" />
                  État technique
                  <ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="border-t p-3">
                  <p className="mb-2 break-all font-mono text-xs text-muted">{loadedId}</p>
                  <pre tabIndex={0} aria-label="Aperçu JSON de l’état technique" className="max-h-96 overflow-auto rounded-lg border bg-surface p-3 font-mono text-xs leading-relaxed">{logs}</pre>
                </div>
              </details>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
