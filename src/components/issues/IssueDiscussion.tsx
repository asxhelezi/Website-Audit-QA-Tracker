// Discussion (chat) on an issue (SPEC: Discussion). Used above History on the issue page,
// both as a full page and as the desktop split panel.
"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from "react";
import { Image as ImageIcon, MessageSquare, Send, X } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { useView } from "@/lib/view-context";
import { api, ApiError } from "@/lib/api-client";
import { markRead } from "@/lib/discussion-read";
import {
  COMMENT_ALLOWED_TYPES,
  COMMENT_MAX_IMAGES,
  COMMENT_MAX_IMAGE_BYTES,
  COMMENT_MAX_LENGTH,
  COMMENT_REFRESH_MS,
  SSE_RECONNECT_MS,
  TYPING_IDLE_MS,
  TYPING_SEND_THROTTLE_MS,
} from "@/lib/constants";
import { formatDateTime, timeAgo } from "@/lib/issue-helpers";
import type { Comment } from "@/lib/types";
import { Button, Card, Dialog, EmptyState, ErrorState, FormError, LoadingRows, Textarea } from "@/components/ui";
import { Avatar } from "@/components/ui/Avatar";

type PendingFile = { file: File; url: string };

function RoleTag({ role }: { role: "tester" | "developer" }) {
  return (
    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${role === "tester" ? "bg-violet-100 text-violet-800" : "bg-sky-100 text-sky-900"}`}>
      {role === "tester" ? "Tester" : "Developer"}
    </span>
  );
}

function Bubble({ c, mine, onView }: { c: Comment; mine: boolean; onView: (id: string) => void }) {
  return (
    <li className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[85%] flex-col gap-1 sm:max-w-[70%] ${mine ? "items-end" : "items-start"}`}>
        <div className="flex items-center gap-1.5 px-1 text-xs text-muted">
          {!mine && <Avatar name={c.author} />}
          <span className="font-medium text-ink">{c.author}</span>
          <RoleTag role={c.author_role} />
          <time dateTime={c.created_at} title={formatDateTime(c.created_at)}>
            {timeAgo(c.created_at)}
          </time>
        </div>
        <div className={`rounded-2xl px-3 py-2 text-sm ${mine ? "rounded-br-sm bg-ink text-white" : "rounded-bl-sm bg-zinc-100 text-ink"}`}>
          {c.body && <p className="break-words whitespace-pre-line">{c.body}</p>}
          {c.attachments.length > 0 && (
            <div className={`grid grid-cols-2 gap-1.5 ${c.body ? "mt-2" : ""}`}>
              {c.attachments.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onView(a.id)}
                  aria-label={`View image ${a.name} full size`}
                  className="overflow-hidden rounded-lg ring-1 ring-inset ring-black/10"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- in-memory attachment, not an optimizable asset */}
                  <img src={`/api/attachments/${a.id}`} alt={a.name} className="h-24 w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export function IssueDiscussion({ issueId, onPosted }: { issueId: string; onPosted?: () => void }) {
  const { role, developer, actor } = useView();
  const { data, error, loading, reload } = useApi<{ data: Comment[] }>(`/api/issues/${issueId}/comments`);
  const comments = data?.data ?? [];
  const myName = role === "tester" ? "QA Tester" : (developer?.name ?? null);
  const canPost = role === "tester" || !!developer;

  const [text, setText] = useState("");
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const busy = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingIdleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentAt = useRef(0);

  // Live push: a new message or a "typing…" ping arrives instantly instead of waiting for the
  // next poll. Hosts with short function time limits (e.g. Netlify) cut this connection every
  // so often — that's not an error, so reconnect right away instead of relying only on the
  // browser's own retry. The 15s poll below is the guaranteed fallback either way, in case the
  // stream can't stay up at all on a given host.
  useEffect(() => {
    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    function connect() {
      es = new EventSource(`/api/issues/${issueId}/events`);
      es.addEventListener("comment", () => reload());
      es.addEventListener("typing", (e) => {
        const info = JSON.parse((e as MessageEvent).data) as { author: string; author_role: "tester" | "developer" };
        if (info.author === myName) return; // ignore our own typing ping
        setTypingUser(info.author);
        if (typingIdleTimer.current) clearTimeout(typingIdleTimer.current);
        typingIdleTimer.current = setTimeout(() => setTypingUser(null), TYPING_IDLE_MS);
      });
      es.onerror = () => {
        es?.close();
        if (!stopped) retryTimer = setTimeout(connect, SSE_RECONNECT_MS);
      };
    }
    connect();

    return () => {
      stopped = true;
      es?.close();
      if (retryTimer) clearTimeout(retryTimer);
      if (typingIdleTimer.current) clearTimeout(typingIdleTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- myName changes shouldn't reopen the stream
  }, [issueId, reload]);

  // Refresh every 15s while this tab is visible (SPEC: Discussion) — fallback for the stream above.
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, COMMENT_REFRESH_MS);
    return () => clearInterval(t);
  }, [reload]);

  // Opening the thread counts as reading it (SPEC: unread notifications elsewhere in the app).
  useEffect(() => {
    if (data) markRead(issueId, role, developer?.id ?? null);
  }, [data, issueId, role, developer?.id]);

  // Revoke preview URLs on unmount (e.g. navigating away mid-draft).
  useEffect(() => () => pending.forEach((p) => URL.revokeObjectURL(p.url)), [pending]);

  function announceTyping() {
    if (!canPost) return;
    const now = Date.now();
    if (now - lastTypingSentAt.current < TYPING_SEND_THROTTLE_MS) return;
    lastTypingSentAt.current = now;
    void api(`/api/issues/${issueId}/typing`, { method: "POST", body: { actor } }).catch(() => {});
  }

  function addFiles(files: File[]) {
    setFormError(null);
    const room = COMMENT_MAX_IMAGES - pending.length;
    if (files.length > room) setFormError(`You can attach up to ${COMMENT_MAX_IMAGES} images.`);
    const ok = files.slice(0, Math.max(room, 0)).filter((f) => {
      if (!(COMMENT_ALLOWED_TYPES as readonly string[]).includes(f.type)) {
        setFormError("Only PNG, JPG, WebP or GIF images are allowed.");
        return false;
      }
      if (f.size > COMMENT_MAX_IMAGE_BYTES) {
        setFormError(`Each image must be ${COMMENT_MAX_IMAGE_BYTES / (1024 * 1024)} MB or smaller.`);
        return false;
      }
      return true;
    });
    if (ok.length) setPending((prev) => [...prev, ...ok.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }

  function removeFile(idx: number) {
    setPending((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(idx, 1);
      if (removed) URL.revokeObjectURL(removed.url);
      return copy;
    });
  }

  function onFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // allow picking the same file again later
    if (files.length) addFiles(files);
  }

  function onPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(e.clipboardData.items)
      .filter((it) => it.kind === "file" && it.type.startsWith("image/"))
      .map((it) => it.getAsFile())
      .filter((f): f is File => !!f);
    if (files.length) {
      e.preventDefault();
      addFiles(files);
    }
  }

  async function send() {
    if (busy.current) return;
    const trimmed = text.trim();
    if (!trimmed && pending.length === 0) {
      setFormError("Write a message or attach at least one image.");
      return;
    }
    busy.current = true;
    setSending(true);
    setFormError(null);
    try {
      const form = new FormData();
      form.set("body", trimmed);
      form.set("actor", JSON.stringify(actor));
      for (const p of pending) form.append("files", p.file, p.file.name);
      await api(`/api/issues/${issueId}/comments`, { method: "POST", body: form });
      pending.forEach((p) => URL.revokeObjectURL(p.url));
      setPending([]);
      setText("");
      reload();
      onPosted?.();
    } catch (e) {
      const err = e as ApiError;
      setFormError(err.fieldErrors?.body?.[0] ?? err.fieldErrors?.files?.[0] ?? err.message);
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">Discussion {data ? `(${comments.length})` : ""}</h2>

      <div className="mb-3">
        {loading && !data ? (
          <LoadingRows rows={3} label="Loading discussion" />
        ) : error ? (
          <ErrorState message="Couldn't load the discussion. Check your connection and try again." onRetry={reload} />
        ) : comments.length === 0 ? (
          <EmptyState icon={<MessageSquare className="size-5" />} title="No messages yet" text="Start the discussion below." />
        ) : (
          <ul className="max-h-96 space-y-3 overflow-y-auto py-1">
            {comments.map((c) => (
              <Bubble key={c.id} c={c} mine={!!myName && c.author === myName} onView={setViewing} />
            ))}
          </ul>
        )}
        {typingUser && (
          <p role="status" className="px-1 pt-1 text-xs text-muted italic">
            {typingUser} is typing…
          </p>
        )}
      </div>

      {canPost ? (
        <div className="space-y-2 border-t border-line pt-3">
          {pending.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {pending.map((p, idx) => (
                <li key={p.url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
                  <img src={p.url} alt="" className="size-16 rounded-lg object-cover ring-1 ring-line" />
                  <button
                    type="button"
                    aria-label={`Remove image ${idx + 1}`}
                    onClick={() => removeFile(idx)}
                    className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ink text-white"
                  >
                    <X aria-hidden className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <FormError message={formError} />
          <div className="flex items-end gap-2">
            <label htmlFor="discussion-input" className="sr-only">
              Message
            </label>
            <Textarea
              id="discussion-input"
              value={text}
              maxLength={COMMENT_MAX_LENGTH}
              rows={1}
              placeholder="Write a message… (Enter to send, Shift+Enter for a new line)"
              className="min-h-11 flex-1 resize-none"
              onChange={(e) => {
                setText(e.target.value);
                if (e.target.value.trim()) announceTyping();
              }}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
            />
            <input ref={fileInputRef} type="file" accept={COMMENT_ALLOWED_TYPES.join(",")} multiple hidden onChange={onFileInputChange} />
            <Button type="button" aria-label="Attach screenshot" onClick={() => fileInputRef.current?.click()}>
              <ImageIcon aria-hidden className="size-4" />
            </Button>
            <Button type="button" variant="primary" aria-label="Send message" pending={sending} pendingText="Sending…" onClick={() => void send()}>
              <Send aria-hidden className="size-4" />
            </Button>
          </div>
        </div>
      ) : (
        <p className="rounded-lg bg-zinc-50 p-3 text-sm text-muted ring-1 ring-line">Choose your name in the header to join the discussion.</p>
      )}

      <Dialog open={!!viewing} onClose={() => setViewing(null)} title="Screenshot">
        {viewing && (
          // eslint-disable-next-line @next/next/no-img-element -- in-memory attachment, not an optimizable asset
          <img src={`/api/attachments/${viewing}`} alt="" className="max-h-[70vh] w-full rounded-lg object-contain" />
        )}
      </Dialog>
    </Card>
  );
}
