import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import { ArrowUp, Cpu, Loader2, Mic, SlidersHorizontal, Square } from "lucide-react";
import { Select, type SelectOption } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { VoiceVisualizer } from "@/components/chat/VoiceVisualizer";
import { transcribeAudio } from "@/services/api";
import { cn } from "@/lib/utils";
import type { ChatMode } from "@/types";

export const CHAT_PROMPTS = [
  { label: "Filières", question: "Quelles sont les filières du cycle ingénieur de l'ENSET ?" },
  { label: "S’inscrire", question: "Comment m'inscrire à l'ENSET Mohammedia ?" },
  { label: "Bourses", question: "Comment déposer une demande de bourse ?" },
  { label: "Clubs", question: "Quels sont les clubs de l'ENSET ?" },
  { label: "Horaires", question: "Quels sont les emplois du temps ?" },
];

const MODES: SelectOption<ChatMode>[] = [
  { value: "simple", label: "Simple" },
  { value: "detailed", label: "Détaillé" },
  { value: "technical", label: "Technique" },
  { value: "procedure", label: "Procédure" },
];

export function ChatComposer({
  onSend, busy, inputRef, text, setText, mode, onModeChange, model, models, onModelChange, modelStatus,
}: {
  onSend: (msg: string) => Promise<void>;
  busy: boolean;
  inputRef: RefObject<HTMLTextAreaElement>;
  text: string;
  setText: Dispatch<SetStateAction<string>>;
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  model: string;
  models: readonly SelectOption<string>[];
  onModelChange: (model: string) => void;
  modelStatus: string;
}) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [micSupported, setMicSupported] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mediaRef = useRef<MediaStream | null>(null);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    setMicSupported(
      typeof MediaRecorder !== "undefined" &&
        typeof navigator !== "undefined" &&
        !!navigator.mediaDevices?.getUserMedia,
    );
    return () => {
      active.current = false;
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
      }
      cleanupStream(mediaRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(Math.max(input.scrollHeight, 64), 144)}px`;
  }, [inputRef, text]);

  function cleanupStream(s: MediaStream | null) {
    s?.getTracks().forEach((t) => t.stop());
  }

  async function startRecording() {
    if (busy) return;
    setMicError(null);
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) {
        cleanupStream(media);
        return;
      }
      mediaRef.current = media;
      setStream(media);
      chunksRef.current = [];
      const recorder = new MediaRecorder(media);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        cleanupStream(media);
        mediaRef.current = null;
        if (!active.current) return;
        setStream(null);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        if (blob.size === 0) return;
        setTranscribing(true);
        try {
          const transcript = (await transcribeAudio(blob)).trim();
          if (!active.current) return;
          if (transcript) {
            setText((prev) => (prev ? `${prev} ${transcript}` : transcript).slice(0, 4000));
          } else {
            setMicError("Aucune parole détectée.");
          }
        } catch (err) {
          if (active.current) setMicError(err instanceof Error ? err.message : "Transcription impossible.");
        } finally {
          if (active.current) setTranscribing(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      cleanupStream(mediaRef.current);
      mediaRef.current = null;
      if (!active.current) return;
      setStream(null);
      setMicError("Accès au micro refusé ou indisponible. Autorisez le microphone.");
      setRecording(false);
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setRecording(false);
  }

  function toggleRecording() {
    if (recording) {
      stopRecording();
    } else {
      void startRecording();
    }
  }

  return (
    <div className="chat-composer-wrap mx-auto w-full max-w-4xl shrink-0 space-y-2">
      <VoiceVisualizer stream={stream} />
      {transcribing ? (
        <p className="notice" data-state="info" role="status">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Transcription en cours…
        </p>
      ) : null}
      {micError ? <p className="notice" data-state="error" role="alert">{micError}</p> : null}

      <form
        className="chat-composer"
        onSubmit={async (e) => {
          e.preventDefault();
          const msg = text.trim();
          if (!msg || busy) return;
          if (recording) stopRecording();
          setText("");
          await onSend(msg);
        }}
      >
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={busy}
          rows={2}
          maxLength={4000}
          aria-label="Votre question académique"
          placeholder="Posez votre question à Mourchid…"
          className="block w-full min-w-0 resize-none bg-transparent px-3 py-2 text-[15px] leading-relaxed text-foreground placeholder:text-muted focus:outline-none disabled:opacity-60"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="flex min-h-10 min-w-0 flex-wrap items-center gap-1.5 border-t border-border/75 px-1.5 pt-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Select compact label="Modèle LLM" value={model} options={models} onChange={onModelChange} icon={Cpu} disabled={busy} placeholder={modelStatus} className="max-w-[11rem] flex-1 sm:flex-none" />
            <Select compact label="Niveau de réponse" value={mode} options={MODES} onChange={onModeChange} icon={SlidersHorizontal} disabled={busy} className="w-[5.25rem] shrink-0 sm:w-28" />
          </div>
        {micSupported ? (
          <button
            type="button"
            onClick={toggleRecording}
            disabled={busy || transcribing}
            title={recording ? "Arrêter et transcrire" : "Parler (dictée vocale)"}
            aria-label={recording ? "Arrêter et transcrire" : "Parler (dictée vocale)"}
            className={cn(
              "flex h-9 w-8 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-50",
              recording
                ? "bg-danger/15 text-danger"
                : "text-primary hover:bg-accent-soft",
            )}
          >
            {transcribing ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" /> : recording ? <Square className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-[18px] w-[18px]" aria-hidden="true" />}
          </button>
        ) : null}
        <Button type="submit" disabled={busy || !text.trim()} aria-label="Envoyer" title="Envoyer" size="icon" className="h-9 w-9 shrink-0 rounded-xl">
          {busy ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" /> : <ArrowUp className="h-[18px] w-[18px]" aria-hidden="true" />}
        </Button>
        </div>
      </form>
    </div>
  );
}
