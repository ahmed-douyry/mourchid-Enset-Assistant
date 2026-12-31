import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { renameConversation, type ConversationSummary } from "@/services/api";
import { apiMessage } from "@/lib/presentation";

export function RenameConversation({ conversation, onSaved, onClose }: {
  conversation: ConversationSummary;
  onSaved: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(conversation.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    input.current?.select();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !title.trim()) return;
    setBusy(true);
    setError("");
    try {
      await renameConversation(conversation.conversationId, title.trim());
      dialog.current?.close();
      onSaved();
    } catch (cause) {
      setError(apiMessage(cause, "Le titre n’a pas pu être enregistré."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby="rename-chat-title" onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <form onSubmit={submit} className="space-y-3 p-4 sm:p-5">
        <h2 id="rename-chat-title" className="text-lg font-bold">Renommer la conversation</h2>
        <label className="block text-sm font-semibold">
          Titre
          <Input ref={input} autoFocus className="mt-1.5" value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} />
        </label>
        {error && <p className="notice" data-state="error" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => dialog.current?.close()} disabled={busy}>Annuler</Button>
          <Button type="submit" disabled={busy || !title.trim()}>{busy ? "Enregistrement…" : "Enregistrer"}</Button>
        </div>
      </form>
    </dialog>
  );
}
