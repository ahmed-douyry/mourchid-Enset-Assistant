import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowUpRight, BookOpen, Copy, FileDown, History, PanelRightClose, PanelRightOpen, Plus } from "lucide-react";
import { AgentTypingIndicator } from "@/components/chat/AgentTypingIndicator";
import { ChatComposer, CHAT_PROMPTS } from "@/components/chat/ChatComposer";
import { ChatHistory } from "@/components/chat/ChatHistory";
import { MessageCard } from "@/components/chat/MessageCard";
import { RenameConversation } from "@/components/chat/RenameConversation";
import { ChecklistView } from "@/components/ChecklistView";
import { LegalAnswer } from "@/components/LegalAnswer";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { apiMessage } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { deleteChatHistory, getChatHistory, getChatOptions, streamChat, type ConversationSummary } from "@/services/api";
import { getCurrentRole, getCurrentSubject } from "@/services/auth";
import type { ChatMode, ChatResponse } from "@/types";

type History = Awaited<ReturnType<typeof getChatHistory>>;
type Turn = History["turns"][number];

function readPreference(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function rememberPreference(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // La conversation reste disponible pendant la session.
  }
}

function useWideChat() {
  const query = "(min-width: 1100px)";
  const [wide, setWide] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    function update() { setWide(media.matches); }
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return wide;
}

export function Chat() {
  const subject = getCurrentSubject();
  const preferenceKey = `mourchid.conversationId.${subject ?? "session"}`;
  const modelKey = `mourchid.chat.model.${subject ?? "session"}`;
  const wide = useWideChat();
  const reducedMotion = useReducedMotion();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [openSources, setOpenSources] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [phase, setPhase] = useState<string | null>(null);
  const [phaseLabel, setPhaseLabel] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState("");
  const [draftKey, setDraftKey] = useState(0);
  const [mode, setMode] = useState<ChatMode>("detailed");
  const [model, setModel] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [modelStatus, setModelStatus] = useState("Chargement…");
  const [rename, setRename] = useState<ConversationSummary | null>(null);
  const [remove, setRemove] = useState<ConversationSummary | null>(null);
  const request = useRef<AbortController | null>(null);
  const generation = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const historyToggle = useRef<HTMLButtonElement>(null);
  const followConversation = useRef(true);

  const historyOnly = historyOpen && !wide;
  const last = useMemo(() => [...turns].reverse().find((turn) => turn.role === "assistant")?.data, [turns]);
  const modelOptions = useMemo(() => models.map((value) => ({ value, label: value })), [models]);

  function replaceConversation(next: History) {
    followConversation.current = true;
    setConversationId(next.conversationId ?? undefined);
    setTurns(next.turns);
    setErr("");
    setStatus("");
    setDraft("");
    setDraftKey((key) => key + 1);
    setOpenSources(false);
    rememberPreference(preferenceKey, next.conversationId || "new");
  }

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    const storedId = readPreference(preferenceKey);
    async function restore() {
      if (storedId === "new") {
        setLoading(false);
        return;
      }
      try {
        let result: History;
        try {
          result = await getChatHistory(storedId || undefined, controller.signal);
        } catch (error) {
          if (!storedId || controller.signal.aborted) throw error;
          result = await getChatHistory(undefined, controller.signal);
        }
        if (!controller.signal.aborted) replaceConversation(result);
      } catch {
        if (!controller.signal.aborted) setErr("Impossible de restaurer votre conversation.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void restore();
    return () => {
      request.current?.abort();
      generation.current?.abort();
    };
  }, [preferenceKey]);

  useEffect(() => {
    const controller = new AbortController();
    void getChatOptions(controller.signal).then(
      (options) => {
        if (controller.signal.aborted) return;
        const preference = readPreference(modelKey);
        setModels(options.models);
        setModel((preference && options.models.includes(preference) ? preference : options.models.find((item) => item === options.defaultModel) || options.models[0]) ?? "");
        setModelStatus("Indisponible");
      },
      () => { if (!controller.signal.aborted) setModelStatus("Indisponible"); },
    );
    return () => controller.abort();
  }, [modelKey]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (scroller && !turns.length && !busy) scroller.scrollTop = 0;
    else if (scroller && followConversation.current) {
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: !busy && !loading && !reducedMotion ? "smooth" : "auto" });
    }
  }, [turns, streamingText, phase, busy, loading, reducedMotion, openSources, historyOnly]);

  function reviseHistory() {
    setHistoryRevision((revision) => revision + 1);
  }

  function focusHistorySearch() {
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>("#chat-history input")?.focus());
  }

  function editDraft() {
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  function startConversation() {
    if (busy) return;
    request.current?.abort();
    setLoading(false);
    replaceConversation({ conversationId: null, turns: [] });
    if (!wide) setHistoryOpen(false);
    editDraft();
  }

  async function selectConversation(id: string) {
    if (busy) return;
    if (id === conversationId && !loading) {
      if (!wide) setHistoryOpen(false);
      editDraft();
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setErr("");
    if (!wide) setHistoryOpen(false);
    try {
      const result = await getChatHistory(id, controller.signal);
      if (!controller.signal.aborted) {
        replaceConversation(result);
        editDraft();
      }
    } catch (error) {
      if (!controller.signal.aborted) setErr(apiMessage(error, "Impossible de charger cette conversation."));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  async function send(message: string) {
    if (busy || loading || generation.current) return;
    const controller = new AbortController();
    generation.current = controller;
    followConversation.current = true;
    setBusy(true);
    setErr("");
    setPhase(null);
    setPhaseLabel("");
    setStreamingText("");
    setTurns((items) => [...items, { role: "user", text: message }]);
    let finished = false;
    try {
      await streamChat(
        { message, mode, model: model || undefined, conversationId },
        {
          onPhase: (next, label) => { setPhase(next); setPhaseLabel(label); },
          onStreamStart: () => { setPhase(null); setPhaseLabel("Affichage de la réponse…"); },
          onToken: (chunk) => setStreamingText((text) => text + chunk),
          onDone: (data) => {
            finished = true;
            if (data.conversationId) {
              setConversationId(data.conversationId);
              rememberPreference(preferenceKey, data.conversationId);
              reviseHistory();
            }
            setTurns((items) => [...items, { role: "assistant", text: data.answer, data }]);
          },
          onError: (message) => {
            finished = true;
            setErr(apiMessage(message, message));
          },
        },
        controller.signal,
      );
      if (!finished && !controller.signal.aborted) setErr("La connexion s’est interrompue avant la fin de la réponse.");
    } catch {
      if (!controller.signal.aborted) setErr("Impossible de recevoir la réponse. Vous pouvez réessayer.");
    } finally {
      generation.current = null;
      if (!controller.signal.aborted) {
        setBusy(false);
        setStreamingText("");
        setPhase(null);
      }
    }
  }

  async function copyAnswer() {
    if (!last) return;
    try {
      await navigator.clipboard.writeText(last.answer);
      setStatus("Réponse copiée.");
    } catch {
      setStatus("Le presse-papiers est indisponible.");
    }
  }

  async function exportPdf() {
    if (!last) return;
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF();
      pdf.setFontSize(12);
      pdf.text("Mourchid — ENSET Mohammedia — export", 10, 15);
      pdf.setFontSize(10);
      const lines = pdf.splitTextToSize(last.answer, 180) as string[];
      const perPage = 59;
      for (let offset = 0; offset < lines.length; offset += perPage) {
        if (offset) pdf.addPage();
        pdf.text(lines.slice(offset, offset + perPage), 10, offset ? 18 : 28);
      }
      pdf.save("mourchid-reponse.pdf");
    } catch {
      setStatus("L’export PDF a échoué.");
    }
  }

  return (
    <PageContainer flush>
      <div className="chat-layout grid h-full min-h-0 w-full gap-3" data-history-open={historyOpen} data-sources-open={openSources} data-history-only={historyOnly}>
        <div className={cn("min-h-0 min-w-0", historyOpen ? "flex" : "hidden")}>
          <ChatHistory
            activeId={conversationId}
            revision={historyRevision}
            locked={busy}
            onPick={selectConversation}
            onNew={startConversation}
            onHide={() => {
              setHistoryOpen(false);
              requestAnimationFrame(() => historyToggle.current?.focus());
            }}
            onRename={setRename}
            onDelete={setRemove}
          />
        </div>

        <section aria-label="Conversation" className={cn("chat-conversation min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface shadow-soft", historyOnly ? "hidden" : "flex")}>
          <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-b bg-surface-muted/55 px-2 sm:px-3">
            <div className="flex min-w-0 items-center gap-1">
              {!historyOpen && (
                <>
                  <Button ref={historyToggle} type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="Afficher l’historique" title="Afficher l’historique" aria-controls="chat-history" onClick={() => { setHistoryOpen(true); focusHistorySearch(); }}>
                    <History className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="Nouveau chat" title="Nouveau chat" disabled={busy} onClick={() => startConversation()}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </>
              )}
              <span className="hidden truncate px-1 text-xs font-semibold text-muted min-[400px]:inline">Conversation</span>
            </div>
            <Button type="button" size="sm" variant="ghost" aria-controls="chat-sources" aria-expanded={openSources} onClick={() => setOpenSources((value) => !value)} className="h-8 shrink-0 gap-1.5 px-2 text-primary">
              {openSources ? <PanelRightClose className="h-4 w-4" aria-hidden="true" /> : <PanelRightOpen className="h-4 w-4" aria-hidden="true" />}
              {openSources ? "Masquer l’analyse" : "Analyse et sources"}
            </Button>
          </div>

          <div
            ref={scrollRef}
            onScroll={(event) => {
              const target = event.currentTarget;
              followConversation.current = target.scrollHeight - target.scrollTop - target.clientHeight < 72;
            }}
            className="chat-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5"
          >
            <div className={cn("mx-auto w-full max-w-[50rem]", turns.length === 0 && !busy && "flex min-h-full flex-col justify-center")}>
              {loading ? (
                <div className="mx-auto w-full max-w-sm space-y-3 pt-4" role="status">
                  <p className="text-sm text-muted">Chargement de la conversation…</p>
                  <Skeleton className="h-10 w-3/5" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : turns.length === 0 && !busy ? (
                <div className="chat-welcome mx-auto flex w-full max-w-lg flex-col items-center gap-1.5 py-2 text-center sm:gap-2">
                  <div className="chat-welcome-art" aria-hidden="true"><img src="/aurora-academic.webp" width={800} height={600} alt="" /></div>
                  <h2 className="text-xl font-bold leading-tight tracking-tight sm:text-3xl">Bonjour, je suis Mourchid.</h2>
                  <p className="text-sm leading-relaxed text-muted sm:text-base">Que souhaitez-vous savoir sur l’ENSET ?</p>
                  <div aria-label="Suggestions de questions" className="mt-2 flex flex-wrap justify-center gap-1.5">
                    {CHAT_PROMPTS.map(({ label, question }) => (
                      <button key={question} type="button" title={question} aria-label={question} onClick={() => { setDraft(question); editDraft(); }} className="chat-suggestion">
                        {label}<ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4 sm:space-y-5">
                  {turns.map((turn, index) => <MessageCard key={index} role={turn.role} content={turn.text} response={turn.data} />)}
                  <AnimatePresence mode="wait">
                    {busy && !streamingText && <AgentTypingIndicator key="typing" phase={phase} label={phaseLabel} />}
                    {streamingText && <MessageCard key="stream" role="assistant" content={streamingText} streaming />}
                  </AnimatePresence>
                </div>
              )}
              {err && <p className="notice mt-3" data-state="error" role="alert">{err}</p>}
            </div>
          </div>

          <ChatComposer
            key={draftKey}
            busy={busy || loading}
            inputRef={composerRef}
            text={draft}
            setText={setDraft}
            onSend={send}
            mode={mode}
            onModeChange={setMode}
            model={model}
            models={modelOptions}
            modelStatus={modelStatus}
            onModelChange={(value) => { setModel(value); rememberPreference(modelKey, value); }}
          />
        </section>

        <aside id="chat-sources" aria-labelledby="chat-sources-title" className={cn("chat-sources min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface shadow-soft", openSources && !historyOnly ? "flex" : "hidden")}>
          <header className="flex shrink-0 items-center gap-2 border-b bg-surface-muted/55 px-3 py-2">
            <span className="aurora-icon h-8 w-8 rounded-lg" data-tone="violet"><BookOpen className="h-4 w-4" aria-hidden="true" /></span>
            <h2 id="chat-sources-title" className="text-sm font-bold">Analyse et sources</h2>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
            {last ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={copyAnswer} className="gap-1.5"><Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copier</Button>
                  <Button size="sm" variant="outline" onClick={exportPdf} className="gap-1.5"><FileDown className="h-3.5 w-3.5" aria-hidden="true" /> PDF</Button>
                </div>
                {status && <p className="notice" data-state="info" role="status">{status}</p>}
                <LegalAnswer data={last} compact />
                {conversationId && getCurrentRole() === "admin" && (
                  <Link to={`/workflow?id=${encodeURIComponent(conversationId)}`} className="flex min-h-10 items-center justify-between gap-2 rounded-xl border bg-surface-muted px-3 py-2 text-xs font-semibold text-primary hover:bg-accent-soft">
                    Voir la trace du workflow <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                )}
                {last.queryType === "procedure" && <ChecklistView text={last.answer} />}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed bg-surface-muted/60 p-3">
                <p className="text-sm font-semibold">{busy ? "Réponse en cours" : "Aucune source à afficher"}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">Les citations et les exports seront disponibles avec la réponse.</p>
              </div>
            )}
          </div>
        </aside>
      </div>
      {rename && <RenameConversation conversation={rename} onSaved={() => { reviseHistory(); focusHistorySearch(); }} onClose={() => setRename(null)} />}
      {remove && (
        <ConfirmDialog title="Supprimer cette conversation ?" description={`« ${remove.title} » sera retirée de votre historique.`} confirmLabel="Supprimer la conversation" onClose={() => setRemove(null)} onConfirm={async () => {
          await deleteChatHistory(remove.conversationId);
          if (remove.conversationId === conversationId) startConversation();
          reviseHistory();
        }} />
      )}
    </PageContainer>
  );
}
