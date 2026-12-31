import { useEffect, useRef, useState } from "react";
import { Ellipsis, History, MessageSquare, PanelLeftClose, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { listConversations, type ConversationSummary } from "@/services/api";
import { cn } from "@/lib/utils";

function sectionTitle(date: string) {
  const time = new Date(date);
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (time.toDateString() === now.toDateString()) return "Aujourd’hui";
  if (time.toDateString() === yesterday.toDateString()) return "Hier";
  return "Conversations antérieures";
}

type HistoryPage = Awaited<ReturnType<typeof listConversations>>;

export function ChatHistory({ activeId, revision, locked, onPick, onNew, onHide, onRename, onDelete }: {
  activeId?: string;
  revision: number;
  locked: boolean;
  onPick: (id: string) => void;
  onNew: () => void;
  onHide: () => void;
  onRename: (conversation: ConversationSummary) => void;
  onDelete: (conversation: ConversationSummary) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<HistoryPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
  const nextOffset = useRef(0);
  const [menu, setMenu] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPage(null);
    nextOffset.current = 0;
    setFailed(false);
    setMore(false);
    setMenu(null);
    const timeout = window.setTimeout(() => {
      void listConversations(query.trim(), 0, controller.signal).then(
        (result) => {
          if (controller.signal.aborted) return;
          nextOffset.current = result.items.length;
          setPage(result);
        },
        () => { if (!controller.signal.aborted) setFailed(true); },
      );
    }, query ? 160 : 0);
    return () => {
      window.clearTimeout(timeout);
      request.current?.abort();
    };
  }, [query, revision]);

  async function loadMore() {
    if (!page || more) return;
    const controller = new AbortController();
    request.current = controller;
    setMore(true);
    setFailed(false);
    try {
      const result = await listConversations(query.trim(), nextOffset.current, controller.signal);
      if (!controller.signal.aborted) {
        nextOffset.current += result.items.length;
        setPage({ items: [...page.items, ...result.items.filter((item) => !page.items.some((entry) => entry.conversationId === item.conversationId))], hasMore: result.hasMore });
      }
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setMore(false);
    }
  }

  return (
    <aside id="chat-history" aria-labelledby="history-title" className="chat-history flex min-h-0 min-w-0 flex-col rounded-2xl border bg-surface shadow-soft">
      <header className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2 pt-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="aurora-icon h-8 w-8 rounded-lg" data-tone="violet"><History className="h-4 w-4" aria-hidden="true" /></span>
          <h2 id="history-title" className="text-sm font-bold">Historique</h2>
        </div>
        <Button type="button" size="icon" variant="ghost" onClick={onHide} aria-label="Masquer l’historique" title="Masquer l’historique" className="h-8 w-8 shrink-0">
          <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
        </Button>
      </header>
      <div className="grid shrink-0 gap-2 px-3 pb-3">
        <Button type="button" onClick={onNew} disabled={locked} variant="secondary" className="justify-start gap-2 px-3 text-primary">
          <Plus className="h-4 w-4" aria-hidden="true" /> Nouveau chat
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <Input ref={search} value={query} onChange={(event) => setQuery(event.target.value)} maxLength={120} aria-label="Rechercher dans l’historique" placeholder="Rechercher…" className="h-9 pl-8 pr-8 text-sm" />
          {query && (
            <Button type="button" size="icon" variant="ghost" className="absolute right-1 top-1 h-7 w-7" aria-label="Effacer la recherche de chats" onClick={() => { setQuery(""); search.current?.focus(); }}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t p-2">
        {failed && <p className="notice mx-1 mb-2 !text-xs" data-state="error" role="alert">Impossible de charger l’historique.</p>}
        {!failed && !page && <Skeleton className="mx-1 h-16" aria-label="Chargement de l’historique" />}
        {page && !page.items.length && (
          <div className="mx-1 rounded-xl border border-dashed bg-surface-muted/50 px-2.5 py-3 text-sm text-muted">
            {query.trim() ? "Aucun chat trouvé." : "Vos conversations s’afficheront ici après le premier échange."}
          </div>
        )}
        {page?.items.map((entry, index) => {
          const group = sectionTitle(entry.updatedAt);
          const firstOfGroup = index === 0 || sectionTitle(page.items[index - 1].updatedAt) !== group;
          const current = entry.conversationId === activeId;
          const menuOpen = menu === entry.conversationId;
          return (
            <div key={entry.conversationId} className={cn("space-y-1", firstOfGroup && "mt-2 first:mt-0")}>
              {firstOfGroup && <h3 className="px-2 pb-1 text-xs font-semibold text-muted">{group}</h3>}
              <div className={cn("flex min-w-0 items-center gap-1 rounded-lg border border-transparent px-1", current && "border-primary/20 bg-accent-soft")}>
                <button
                  type="button"
                  title={entry.title}
                  disabled={locked}
                  aria-current={current ? "true" : undefined}
                  onClick={() => { setMenu(null); onPick(entry.conversationId); }}
                  className="flex min-h-9 min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1.5 text-left text-sm font-medium transition-colors hover:bg-surface-muted"
                >
                  <MessageSquare className={cn("h-3.5 w-3.5 shrink-0", current ? "text-primary" : "text-muted")} aria-hidden="true" />
                  <span className="truncate">{entry.title}</span>
                </button>
                <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" disabled={locked} aria-label={`Actions pour ${entry.title}`} aria-expanded={menuOpen} onClick={() => setMenu(menuOpen ? null : entry.conversationId)}>
                  <Ellipsis className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              {menuOpen && (
                <div className="mx-1 flex flex-wrap gap-1 rounded-lg border bg-surface-muted p-1">
                  <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 px-1.5" onClick={() => onRename(entry)}><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Renommer</Button>
                  <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 px-1.5 text-danger hover:bg-danger/10" onClick={() => onDelete(entry)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Supprimer</Button>
                </div>
              )}
            </div>
          );
        })}
        {page?.hasMore && <Button type="button" size="sm" variant="ghost" onClick={loadMore} disabled={more} className="mt-2 w-full">{more ? "Chargement…" : "Voir plus"}</Button>}
      </div>
    </aside>
  );
}
