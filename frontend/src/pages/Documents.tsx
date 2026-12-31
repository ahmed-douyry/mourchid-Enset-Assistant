import { useEffect, useMemo, useRef, useState } from "react";
import { Database, FileText, LayoutGrid, List, RefreshCw, Search, X } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { DocumentCard } from "@/components/DocumentCard";
import { UploadDocument } from "@/components/UploadDocument";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteDocument, indexDocuments, listDocuments } from "@/services/api";
import { documentStatuses } from "@/lib/documents";
import { cn } from "@/lib/utils";
import { apiMessage, documentName, plural } from "@/lib/presentation";
import type { DocumentItem } from "@/types";

export function Documents({ role }: { role: "admin" | "student" }) {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState<{ text: string; state: "success" | "error" } | null>(null);
  const [query, setQuery] = useState("");
  const [visibility, setVisibility] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [indexing, setIndexing] = useState(false);
  const [selected, setSelected] = useState<DocumentItem | null>(null);
  const search = useRef<HTMLInputElement>(null);

  async function refresh() {
    try {
      setDocs(await listDocuments());
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void refresh(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return docs.filter((doc) =>
      (!q || doc.filename.toLocaleLowerCase("fr").includes(q) || doc.documentId.toLowerCase().includes(q))
      && (visibility === "all" || doc.metadata?.access_level === visibility)
      && (statusFilter === "all" || doc.status === statusFilter),
    );
  }, [docs, query, visibility, statusFilter]);
  const appliedFilters = Boolean(query.trim()) || visibility !== "all" || statusFilter !== "all";
  const indexedCount = docs.filter((doc) => doc.status === "indexed").length;
  const chunks = docs.reduce((count, doc) => count + doc.chunkCount, 0);
  const statusOptions = [
    { value: "all", label: "Tous les statuts" },
    ...Object.entries(documentStatuses)
      .filter(([value]) => docs.some((doc) => doc.status === value))
      .map(([value, { label }]) => ({ value, label })),
    ...(!docs.some((doc) => doc.status === statusFilter) && statusFilter !== "all" && Object.hasOwn(documentStatuses, statusFilter)
      ? [{ value: statusFilter, label: documentStatuses[statusFilter].label }] : []),
  ];

  async function indexCorpus() {
    setIndexing(true);
    setMessage(null);
    try {
      const result = await indexDocuments({ reindex_all: true });
      setMessage({ text: `${plural(result.indexed, "document indexé", "documents indexés")}.`, state: "success" });
      await refresh();
    } catch (error) {
      setMessage({ text: apiMessage(error, "L’indexation a échoué. Vous pouvez réessayer."), state: "error" });
    } finally {
      setIndexing(false);
    }
  }

  return (
    <PageContainer className="space-y-4">
      {role === "admin" && (
        <div className="workspace-grid items-start">
          <UploadDocument onUploaded={refresh} />
          <Card>
            <CardHeader>
              <CardTitle as="h2" className="flex items-center gap-2">
                <span className="aurora-icon h-9 w-9 rounded-lg" data-tone="violet">
                  <Database className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                Indexation du corpus
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!loading && !loadError && (
                <dl className="grid grid-cols-2 gap-2">
                  <div className="min-w-0 rounded-xl border bg-surface-muted/65 p-3">
                    <dt className="text-xs font-semibold text-muted">Documents marqués indexés</dt>
                    <dd className="mt-1 text-xl font-bold tabular-nums text-primary">{indexedCount}</dd>
                  </div>
                  <div className="min-w-0 rounded-xl border bg-surface-muted/65 p-3">
                    <dt className="text-xs font-semibold text-muted">Fragments répertoriés</dt>
                    <dd className="mt-1 text-xl font-bold tabular-nums text-primary">{chunks}</dd>
                  </div>
                </dl>
              )}
              <p className="text-sm leading-relaxed text-muted">Actualisez l’index de recherche après vos imports.</p>
              <Button size="sm" disabled={indexing} onClick={indexCorpus} className="gap-2">
                <RefreshCw className={`h-4 w-4 ${indexing ? "animate-spin" : ""}`} aria-hidden="true" />
                {indexing ? "Indexation…" : "Réindexer tout"}
              </Button>
              {message && <p className="notice w-full" data-state={message.state} role={message.state === "error" ? "alert" : "status"}>{message.text}</p>}
            </CardContent>
          </Card>
        </div>
      )}

      <section aria-labelledby="library-title">
        <div className="mb-3 space-y-3 rounded-2xl border bg-surface p-3 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 id="library-title" className="text-lg font-bold tracking-tight">Bibliothèque</h2>
              {!loading && !loadError && (
                <span className="rounded-full border bg-surface-muted px-2 py-0.5 text-xs tabular-nums text-muted" role="status">
                  {filtered.length}<span className="sr-only"> documents affichés</span>
                </span>
              )}
            </div>
            <div className="inline-flex gap-1 rounded-xl border bg-surface-muted p-1" aria-label="Affichage de la bibliothèque" role="group">
              <Button type="button" size="icon" variant="ghost" className={cn("h-7 w-8 rounded-lg", layout === "grid" && "bg-surface text-primary shadow-soft")} aria-label="Vue grille" title="Vue grille" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")}>
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button type="button" size="icon" variant="ghost" className={cn("h-7 w-8 rounded-lg", layout === "list" && "bg-surface text-primary shadow-soft")} aria-label="Vue liste" title="Vue liste" aria-pressed={layout === "list"} onClick={() => setLayout("list")}>
                <List className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 basis-full sm:max-w-md sm:flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <Input ref={search} className="bg-surface-muted/60 pl-9 pr-10" aria-label="Rechercher un document" placeholder="Rechercher un document…" value={query} onChange={(event) => setQuery(event.target.value)} />
              {query && (
                <Button size="icon" variant="ghost" className="absolute right-1 top-1 h-8 w-8" aria-label="Effacer la recherche" onClick={() => { setQuery(""); search.current?.focus(); }}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
            <Select label="Filtrer par visibilité" value={visibility} options={[
              { value: "all", label: "Toute visibilité" }, { value: "public", label: "Public" }, { value: "restricted", label: "Restreint" },
            ]} onChange={setVisibility} className="min-w-0 flex-1 sm:max-w-52" />
            <Select label="Filtrer par statut" value={statusFilter} options={statusOptions} onChange={setStatusFilter} className="min-w-0 flex-1 sm:max-w-48" />
          </div>
        </div>
        {loading ? <Skeleton className="h-24" /> : loadError ? (
          <p className="notice" data-state="error" role="alert">Impossible de charger la bibliothèque.</p>
        ) : filtered.length ? (
          <div className={cn("grid gap-3", layout === "grid" && "sm:grid-cols-2 xl:grid-cols-3")}>
            {filtered.map((doc) => <DocumentCard key={doc.documentId} doc={doc} layout={layout} onDelete={role === "admin" ? () => setSelected(doc) : undefined} />)}
          </div>
        ) : (
          <EmptyState icon={appliedFilters ? Search : FileText} title={appliedFilters ? "Aucun résultat" : "Aucun document"} description={appliedFilters ? "Modifiez la recherche ou les filtres." : "Importez un PDF, un fichier Markdown ou un texte pour alimenter le corpus."} />
        )}
      </section>
      {selected && (
        <ConfirmDialog
          title="Supprimer le document ?"
          description={`« ${documentName(selected.filename)} » sera retiré de la bibliothèque et de l’index de recherche.`}
          confirmLabel="Supprimer le document"
          onClose={() => setSelected(null)}
          onConfirm={async () => {
            await deleteDocument(selected.documentId);
            await refresh();
            requestAnimationFrame(() => search.current?.focus());
          }}
        />
      )}
    </PageContainer>
  );
}
