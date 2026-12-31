import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose }: {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const startedOnBackdrop = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  async function confirm() {
    setBusy(true);
    setFailed(false);
    try {
      await onConfirm();
      dialog.current?.close();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
      onCancel={(event) => { if (busy) event.preventDefault(); }}
      onPointerDown={(event) => { startedOnBackdrop.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (!busy && startedOnBackdrop.current && event.target === event.currentTarget) dialog.current?.close();
        startedOnBackdrop.current = false;
      }}
    >
      <div className="p-4 sm:p-5">
        <span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-danger/10 text-danger">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 id={titleId} className="text-lg font-bold tracking-tight">{title}</h2>
        <p id={descriptionId} className="mt-2 break-words text-sm leading-relaxed text-muted">{description}</p>
        {failed && <p className="notice mt-3" data-state="error" role="alert">La suppression a échoué. Vous pouvez réessayer.</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" autoFocus disabled={busy} onClick={() => dialog.current?.close()}>Annuler</Button>
          <Button type="button" variant="danger" disabled={busy} onClick={confirm} className="gap-2">
            {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {busy ? "Suppression…" : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
