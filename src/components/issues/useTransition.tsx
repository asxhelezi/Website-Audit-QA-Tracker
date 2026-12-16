// Runs a status change (with the note dialog when needed). Shared by detail page, board, retest list and My work.
"use client";

import { useRef, useState } from "react";
import { STATUS_LABELS, type Transition } from "@/lib/constants";
import { api, ApiError } from "@/lib/api-client";
import { useView } from "@/lib/view-context";
import { useToast } from "@/components/ui/Toast";
import { Button, Dialog, Field, FormError, Textarea } from "@/components/ui";

type Target = { id: string; number: number; title: string };

export function useStatusTransition(onChanged: () => void) {
  const { actor } = useView();
  const toast = useToast();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ issue: Target; t: Transition } | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const busy = useRef(false); // ignores double clicks while a request is running

  async function send(issue: Target, t: Transition, noteText: string | null) {
    if (busy.current) return false;
    busy.current = true;
    setPendingKey(`${issue.id}:${t.to}`);
    try {
      await api(`/api/issues/${issue.id}/status`, { method: "POST", body: { from: t.from, to: t.to, note: noteText, actor } });
      toast(`#${issue.number} moved to ${STATUS_LABELS[t.to]}`);
      onChanged();
      return true;
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409) {
        toast("This issue was updated meanwhile. Refreshed to the latest version.");
        onChanged();
        return true;
      }
      if (err.fieldErrors?.note) setNoteError(err.fieldErrors.note[0]);
      else if (dialog) setFormError(err.message);
      else toast(err.message);
      return false;
    } finally {
      busy.current = false;
      setPendingKey(null);
    }
  }

  // Click on a transition button: optional/required note → dialog, otherwise send directly.
  function start(issue: Target, t: Transition) {
    if (t.noteRequired || t.notePrompt) {
      setNote("");
      setNoteError(null);
      setFormError(null);
      setDialog({ issue, t });
    } else {
      void send(issue, t, null);
    }
  }

  async function confirm() {
    if (!dialog) return;
    if (dialog.t.noteRequired && !note.trim()) {
      setNoteError("Please add a note explaining why");
      return;
    }
    const ok = await send(dialog.issue, dialog.t, note.trim() || null);
    if (ok) setDialog(null);
  }

  const element = (
    <Dialog
      open={!!dialog}
      onClose={() => setDialog(null)}
      title={dialog ? `${dialog.t.label} · #${dialog.issue.number}` : ""}
      footer={
        <>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="primary" onClick={confirm} pending={!!pendingKey}>
            {dialog?.t.label}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void confirm();
        }}
        className="space-y-3"
      >
        <p className="text-sm text-muted">{dialog?.issue.title}</p>
        <Field label={dialog?.t.notePrompt ?? "Note"} required={dialog?.t.noteRequired} error={noteError ?? undefined} help={dialog?.t.noteRequired ? undefined : "Optional"}>
          {(p) => (
            <Textarea
              {...p}
              autoFocus
              value={note}
              maxLength={2000}
              onChange={(e) => {
                setNote(e.target.value);
                if (noteError) setNoteError(null);
              }}
            />
          )}
        </Field>
        <FormError message={formError} />
      </form>
    </Dialog>
  );

  return { start, pendingKey, element };
}
