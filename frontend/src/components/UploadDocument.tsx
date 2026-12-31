import { useEffect, useRef, useState } from "react";
import { FileUp, LoaderCircle, Upload, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { getDocumentOptions, uploadDocument, type DocumentOptions } from "@/services/api";
import { documentFormat, fileSize, visibilityOptions, type AccessLevel } from "@/lib/documents";
import { apiMessage } from "@/lib/presentation";

const SUPPORTED_EXTENSIONS = [".pdf", ".md", ".txt"];

export function UploadDocument({ onUploaded }: { onUploaded: () => void }) {
  const pending = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const [options, setOptions] = useState<DocumentOptions>();
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<{ text: string; state: "success" | "error" } | null>(null);
  const [drag, setDrag] = useState(false);
  const [accessLevel, setAccessLevel] = useState<AccessLevel>("restricted");
  const extensions = options?.extensions ?? SUPPORTED_EXTENSIONS;

  useEffect(() => {
    const controller = new AbortController();
    void getDocumentOptions(controller.signal).then(setOptions, () => {});
    return () => controller.abort();
  }, []);

  function selectFile(next: File | undefined) {
    if (!next || pending.current) return;
    setMessage(null);
    const format = documentFormat(next.name);
    if (!format.extension || !extensions.includes(format.extension)) {
      setMessage({ text: "Format non pris en charge. Choisissez un PDF, un fichier Markdown ou un texte.", state: "error" });
      return;
    }
    if (!next.size) {
      setMessage({ text: "Le fichier est vide.", state: "error" });
      return;
    }
    if (options && next.size > options.maxUploadBytes) {
      setMessage({ text: `Le fichier dépasse la limite de ${fileSize(options.maxUploadBytes)}.`, state: "error" });
      return;
    }
    setFile(next);
  }

  async function upload() {
    if (!file || pending.current) return;
    pending.current = true;
    setBusy(true);
    setProgress(null);
    setMessage(null);
    try {
      const result = await uploadDocument(file, accessLevel, setProgress);
      setMessage({ text: `${result.filename} a été importé.`, state: "success" });
      setFile(undefined);
      onUploaded();
    } catch (error) {
      setMessage({ text: apiMessage(error, "L’importation a échoué. Vous pouvez réessayer."), state: "error" });
    } finally {
      pending.current = false;
      setBusy(false);
      setProgress(null);
    }
  }

  const format = file ? documentFormat(file.name) : null;
  const progressPercent = progress === null ? null : Math.min(100, Math.round(progress * 100));

  return (
    <Card className="document-workspace">
      <CardHeader>
        <CardTitle as="h2" className="flex items-center gap-2.5">
          <span className="aurora-icon h-9 w-9 rounded-xl" data-tone="cyan"><Upload className="h-[18px] w-[18px]" aria-hidden="true" /></span>
          Importer un document
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <label
          className="document-drop"
          data-dragging={drag}
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy) setDrag(true);
          }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDrag(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDrag(false);
            selectFile(event.dataTransfer.files[0]);
          }}
        >
          <input
            ref={input}
            type="file"
            className="sr-only"
            aria-label={file ? "Remplacer le fichier sélectionné" : "Choisir un document à importer"}
            accept={extensions.join(",")}
            disabled={busy}
            onChange={(event) => {
              selectFile(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
          <span className="document-art" aria-hidden="true">
            <span className="aurora-icon h-8 w-8 rounded-lg" data-tone="cyan"><FileUp className="h-4 w-4" /></span>
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold sm:text-base">{drag ? "Déposez le fichier ici" : file ? "Remplacer le fichier" : "Déposez un fichier ou parcourez"}</span>
            <span className="mt-1 block text-xs leading-relaxed text-muted">PDF, Markdown et texte{options ? ` · ${fileSize(options.maxUploadBytes)} max.` : ""}</span>
          </span>
        </label>

        {file && format && (
          <div className="flex min-w-0 items-center gap-2.5 rounded-xl border bg-surface-muted/60 p-2.5">
            <span className="aurora-icon h-9 w-9 rounded-lg" data-tone={format.tone}><format.icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold [overflow-wrap:anywhere]">{file.name}</p>
              <p className="text-xs text-muted">{format.label} · {fileSize(file.size)}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Retirer le fichier sélectionné" onClick={() => { setFile(undefined); setMessage(null); input.current?.focus(); }} disabled={busy}>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="grid min-w-0 flex-1 gap-1.5">
            <span className="text-xs font-semibold text-muted">Visibilité du document</span>
            <Select label="Visibilité du document" value={accessLevel} options={visibilityOptions} onChange={setAccessLevel} disabled={busy} />
          </div>
          <Button type="button" onClick={upload} disabled={!file || busy} className="gap-2">
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
            Importer
          </Button>
        </div>

        {busy && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted" role="status">
              {progressPercent === 100 ? "Validation du fichier…" : progressPercent === null ? "Envoi du fichier…" : `Envoi du fichier · ${progressPercent} %`}
            </p>
            {progressPercent !== null && <progress className="upload-progress w-full" max={100} value={progressPercent} aria-label="Progression de l’importation" />}
          </div>
        )}
        {message && <p className="notice [overflow-wrap:anywhere]" data-state={message.state} role={message.state === "error" ? "alert" : "status"}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
