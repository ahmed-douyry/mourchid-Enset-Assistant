import type { ChatResponse, DashboardStats, DocumentItem } from "@/types";
import { getAccessToken } from "@/services/auth";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export async function authenticatedFetch(input: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}

export async function getCurrentUser(): Promise<{ role: "admin" | "student" }> {
  const res = await authenticatedFetch(`${API}/api/auth/me`);
  return parse(res);
}

export type ConversationSummary = {
  conversationId: string;
  title: string;
  updatedAt: string;
};

export async function getChatOptions(signal?: AbortSignal) {
  const res = await authenticatedFetch(`${API}/api/chat/options`, { signal });
  return parse<{ defaultModel: string; models: string[] }>(res);
}

export async function listConversations(query: string, offset: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ query, offset: String(offset) });
  const res = await authenticatedFetch(`${API}/api/chat/conversations?${params}`, { signal });
  return parse<{ items: ConversationSummary[]; hasMore: boolean }>(res);
}

export async function renameConversation(id: string, title: string) {
  const res = await authenticatedFetch(`${API}/api/chat/conversations/${encodeURIComponent(id)}/title`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  return parse<{ title: string }>(res);
}

export async function getChatHistory(conversationId?: string, signal?: AbortSignal): Promise<{
  conversationId: string | null;
  turns: { role: "user" | "assistant"; text: string; data?: ChatResponse }[];
}> {
  const query = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : "";
  const res = await authenticatedFetch(`${API}/api/chat/history${query}`, { signal });
  return parse(res);
}

export async function deleteChatHistory(conversationId: string): Promise<void> {
  const res = await authenticatedFetch(`${API}/api/chat/history/${encodeURIComponent(conversationId)}`, {
    method: "DELETE",
  });
  await parse(res);
}

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const t = await res.text();
    throw new Error(t || res.statusText);
  }
  return res.json() as Promise<T>;
}

export async function postChat(body: {
  message: string;
  mode: string;
  model?: string;
  conversationId?: string;
  textA?: string;
  textB?: string;
  contextText?: string;
}): Promise<ChatResponse> {
  const res = await authenticatedFetch(`${API}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: body.message,
      mode: body.mode,
      model: body.model,
      conversationId: body.conversationId,
      textA: body.textA,
      textB: body.textB,
      contextText: body.contextText,
    }),
  });
  return parse<ChatResponse>(res);
}

type StreamHandlers = {
  onPhase?: (phase: string, label: string) => void;
  onToken?: (chunk: string) => void;
  onStreamStart?: () => void;
  onDone?: (data: ChatResponse) => void;
  onError?: (message: string) => void;
};

export async function streamChat(
  body: {
    message: string;
    mode: string;
    model?: string;
    conversationId?: string;
  },
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const res = await authenticatedFetch(`${API}/api/chat/stream`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({
      message: body.message,
      mode: body.mode,
      model: body.model,
      conversationId: body.conversationId,
    }),
  });

  if (!res.ok) {
    const t = await res.text();
    handlers.onError?.(t || res.statusText);
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    handlers.onError?.("Streaming non supporté");
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const evt = JSON.parse(line.slice(6)) as {
          type: string;
          phase?: string;
          label?: string;
          content?: string;
          data?: ChatResponse;
          message?: string;
        };
        if (evt.type === "phase" && evt.phase) {
          handlers.onPhase?.(evt.phase, evt.label ?? "");
        } else if (evt.type === "stream_start") {
          handlers.onStreamStart?.();
        } else if (evt.type === "token" && evt.content) {
          handlers.onToken?.(evt.content);
        } else if (evt.type === "done" && evt.data) {
          handlers.onDone?.(evt.data);
        } else if (evt.type === "error") {
          handlers.onError?.(evt.message ?? "Erreur");
        }
      } catch {
        /* ignore malformed SSE */
      }
    }
  }
}

export async function getHealth() {
  const res = await authenticatedFetch(`${API}/api/health`);
  return parse<{ status: string; llm: string; vectorDb: string; embeddingModel: string }>(res);
}

export async function listDocuments(): Promise<DocumentItem[]> {
  const res = await authenticatedFetch(`${API}/api/documents`);
  return parse<DocumentItem[]>(res);
}

export type DocumentOptions = { extensions: string[]; maxUploadBytes: number };

export async function getDocumentOptions(signal?: AbortSignal) {
  const res = await authenticatedFetch(`${API}/api/documents/options`, { signal });
  return parse<DocumentOptions>(res);
}

type UploadedDocument = { documentId: string; filename: string; status: string };

export async function uploadDocument(
  file: File,
  accessLevel: "public" | "restricted" = "restricted",
  onProgress?: (progress: number | null) => void,
) {
  const token = await getAccessToken();
  const body = new FormData();
  body.append("file", file);
  body.append("access_level", accessLevel);
  return new Promise<UploadedDocument>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `${API}/api/documents/upload`);
    request.setRequestHeader("Authorization", `Bearer ${token}`);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    request.upload.onload = () => onProgress?.(1);
    request.onload = () => {
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(request.responseText || request.statusText));
        return;
      }
      try {
        resolve(JSON.parse(request.responseText) as UploadedDocument);
      } catch {
        reject(new Error("Réponse d’importation illisible"));
      }
    };
    request.onerror = () => reject(new Error("Connexion interrompue"));
    request.onabort = () => reject(new Error("Importation interrompue"));
    request.send(body);
  });
}

export async function indexDocuments(body: { document_ids?: string[]; reindex_all?: boolean }) {
  const res = await authenticatedFetch(`${API}/api/documents/index`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      document_ids: body.document_ids,
      reindex_all: body.reindex_all ?? false,
    }),
  });
  return parse<{ indexed: number }>(res);
}

export async function deleteDocument(documentId: string) {
  const res = await authenticatedFetch(`${API}/api/documents/${documentId}`, { method: "DELETE" });
  return parse<{ ok: boolean }>(res);
}

export async function getWorkflowTrace(conversationId: string) {
  const res = await authenticatedFetch(`${API}/api/workflow/trace/${encodeURIComponent(conversationId)}`);
  return parse<{ workflowTrace: unknown[]; state: Record<string, unknown> }>(res);
}

export type WorkflowTraceSummary = {
  conversationId: string;
  savedAt?: string | null;
  queryPreview?: string;
  queryType?: string;
  stepCount?: number;
};

export async function listWorkflowTraces(limit = 30): Promise<WorkflowTraceSummary[]> {
  const res = await authenticatedFetch(`${API}/api/workflow/traces?limit=${limit}`);
  return parse<WorkflowTraceSummary[]>(res);
}

export async function postCompare(textA: string, textB: string) {
  const res = await authenticatedFetch(`${API}/api/compare`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ textA, textB }),
  });
  return parse<{
    main_differences: string;
    added_obligations: string;
    removed_obligations: string;
    practical_impact: string;
  }>(res);
}

export async function postSummarize(text: string, mode: "simple" | "detailed" = "simple") {
  const res = await authenticatedFetch(`${API}/api/summarize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, mode }),
  });
  return parse<{
    summary: string;
    key_points: string[];
    obligations: string[];
    risks: string[];
    key_articles: string[];
  }>(res);
}

export type GeneratedQuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string | null;
};

export async function generateQuiz(
  filiere: string,
  count = 5,
  difficulty: "facile" | "moyen" | "difficile" = "moyen",
): Promise<{ filiere: string; questions: GeneratedQuizQuestion[] }> {
  const res = await authenticatedFetch(`${API}/api/quiz`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filiere, count, difficulty }),
  });
  return parse<{ filiere: string; questions: GeneratedQuizQuestion[] }>(res);
}

export async function transcribeAudio(blob: Blob): Promise<string> {
  const fd = new FormData();
  const ext = blob.type.includes("ogg") ? "ogg" : blob.type.includes("wav") ? "wav" : "webm";
  fd.append("file", blob, `audio.${ext}`);
  const res = await authenticatedFetch(`${API}/api/transcribe`, { method: "POST", body: fd });
  const data = await parse<{ text: string }>(res);
  return data.text;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const res = await authenticatedFetch(`${API}/api/stats/dashboard`);
  return parse<DashboardStats>(res);
}
