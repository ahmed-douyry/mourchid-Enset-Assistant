import { useEffect, useState } from "react";
import { Activity, BarChart3, CheckCircle2, Clock3, Cpu, FileStack, MessageCircle } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { StatCard } from "@/components/dashboard/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill, type StatusVariant } from "@/components/ui/status-pill";
import { categoryLabel } from "@/lib/presentation";
import { getDashboardStats, getHealth } from "@/services/api";
import type { DashboardStats } from "@/types";

type Health = Awaited<ReturnType<typeof getHealth>>;
type ServiceHealth = { name: string; detail?: string; label: string; status: StatusVariant };

function getServiceHealth(health: Health): ServiceHealth[] {
  const provider = health.llm.split(" (")[0];
  const database = health.vectorDb.split(" (")[0];
  const llmName = provider === "groq" ? "Groq" : provider;
  const databaseName = database === "qdrant" ? "Qdrant" : database;

  let llm: ServiceHealth = { name: "Génération IA", detail: llmName, label: "État non vérifié", status: "idle" };
  if (health.llm === "groq (clé absente)") llm = { ...llm, label: "Non configurée", status: "warning" };
  if (health.llm === "groq (injoignable)") llm = { ...llm, label: "Indisponible", status: "error" };
  if (health.llm === "groq") llm = { ...llm, label: "Opérationnelle", status: "done" };

  let vectors: ServiceHealth = { name: "Base vectorielle", detail: databaseName, label: "État non vérifié", status: "idle" };
  if (health.vectorDb === "qdrant (unreachable)") vectors = { ...vectors, label: "Indisponible", status: "error" };
  if (health.vectorDb === "qdrant") vectors = { ...vectors, label: "Opérationnelle", status: "done" };

  return [
    { name: "API Mourchid", label: health.status === "ok" ? "Opérationnelle" : "État non vérifié", status: health.status === "ok" ? "done" : "idle" },
    vectors,
    llm,
    { name: "Modèle d’embeddings", detail: health.embeddingModel, label: health.embeddingModel ? "Configuré" : "Non configuré", status: health.embeddingModel ? "idle" : "warning" },
  ];
}

const number = new Intl.NumberFormat("fr-FR");

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    let active = true;
    void getDashboardStats().then(
      (result) => { if (active) setStats(result); },
      () => { if (active) setStatsError(true); },
    );
    void getHealth().then(
      (result) => { if (active) setHealth(result); },
      () => { if (active) setHealthError(true); },
    );
    return () => { active = false; };
  }, []);

  const domains = Object.entries(stats?.topDomains || {}).sort((a, b) => b[1] - a[1]);
  const max = domains[0]?.[1] || 1;
  const recent = stats?.lastQueries || [];
  const model = stats?.llmModel;
  const services = health ? getServiceHealth(health) : [];

  return (
    <PageContainer className="space-y-3">
      <div className="grid gap-3 min-[390px]:grid-cols-2 xl:grid-cols-4" aria-busy={!stats && !statsError}>
        <StatCard label="Documents indexés" value={stats ? number.format(stats.documentsIndexed) : "—"} icon={FileStack} tone="blue" />
        <StatCard label="Questions posées" value={stats ? number.format(stats.questionsAsked) : "—"} icon={MessageCircle} tone="violet" />
        <StatCard label="Taux de réponses vérifiées" value={stats ? `${Math.round(stats.verifiedRate * 100)} %` : "—"} icon={CheckCircle2} tone="mint" />
        <StatCard label="Modèle LLM" value={model?.split("/").pop() || "—"} detail={model} icon={Cpu} tone="cyan" />
      </div>
      {statsError && <p className="notice" data-state="error" role="alert">Les statistiques n’ont pas pu être chargées.</p>}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
        <Card>
          <CardHeader>
            <CardTitle as="h2" className="flex items-center gap-2">
              <span className="aurora-icon h-8 w-8 rounded-lg" data-tone="cyan"><BarChart3 className="h-4 w-4" aria-hidden="true" /></span>
              Domaines les plus demandés
            </CardTitle>
          </CardHeader>
          <CardContent>
            {domains.length ? (
              <ol className="space-y-3">
                {domains.map(([domain, count]) => (
                  <li key={domain}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{categoryLabel(domain)}</span>
                      <span className="shrink-0 tabular-nums text-muted">{number.format(count)}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full border bg-surface-muted" aria-hidden="true">
                      <div className="h-full rounded-full bg-gradient-progress" style={{ width: `${(count / max) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p role={!stats && !statsError ? "status" : undefined} className="rounded-xl border border-dashed bg-surface-muted/60 p-3 text-sm text-muted">
                {stats ? "Aucune demande classée par domaine." : statsError ? "Données indisponibles." : "Chargement des domaines…"}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h2" className="flex items-center gap-2">
              <span className="aurora-icon h-8 w-8 rounded-lg" data-tone="mint"><Activity className="h-4 w-4" aria-hidden="true" /></span>
              Santé du système
            </CardTitle>
          </CardHeader>
          <CardContent>
            {health ? (
              <dl className="divide-y rounded-xl border bg-surface-muted/55">
                {services.map(({ name, detail, label, status }) => (
                  <div key={name} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <dt className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere]">
                      {name}
                      {detail && <span className="block text-xs font-normal text-muted">{detail}</span>}
                    </dt>
                    <dd><StatusPill label={label} status={status} /></dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="notice" data-state={healthError ? "error" : "info"} role={healthError ? "alert" : "status"}>
                {healthError ? "Impossible de vérifier l’état des services." : "Vérification des services…"}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle as="h2">Activité récente</CardTitle></CardHeader>
        <CardContent>
          {recent.length ? (
            <ul className="grid gap-2">
              {recent.map((entry, index) => (
                <li key={index} className="flex flex-wrap items-start gap-2 rounded-xl border bg-surface-muted/55 p-2.5">
                  <Badge variant="secondary">{categoryLabel(entry.type)}</Badge>
                  <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{entry.query}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Clock3} className="py-5" title={stats ? "Aucune recherche récente" : statsError ? "Activité indisponible" : "Chargement de l’activité…"} />
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
