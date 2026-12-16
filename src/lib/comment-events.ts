// In-process pub/sub so a Discussion thread updates live: one Node process holds everything
// (in-memory store + API routes), so a plain EventEmitter is enough — no queue/broker needed.
// Kept on globalThis for the same reason as the store: it must survive dev hot reloads.
import "server-only";
import { EventEmitter } from "node:events";

const g = globalThis as unknown as { __qaEvents?: Map<string, EventEmitter> };
const emitters = (g.__qaEvents ??= new Map<string, EventEmitter>());

function emitterFor(issueId: string): EventEmitter {
  let e = emitters.get(issueId);
  if (!e) {
    e = new EventEmitter();
    e.setMaxListeners(50);
    emitters.set(issueId, e);
  }
  return e;
}

export type TypingInfo = { author: string; author_role: "tester" | "developer" };

export function emitComment(issueId: string, comment: unknown) {
  emitterFor(issueId).emit("comment", comment);
}

export function emitTyping(issueId: string, info: TypingInfo) {
  emitterFor(issueId).emit("typing", info);
}

// Subscribes to both event kinds for one issue; returns an unsubscribe function.
export function subscribeToIssue(issueId: string, onEvent: (type: "comment" | "typing", data: unknown) => void) {
  const e = emitterFor(issueId);
  const onComment = (data: unknown) => onEvent("comment", data);
  const onTyping = (data: unknown) => onEvent("typing", data);
  e.on("comment", onComment);
  e.on("typing", onTyping);
  return () => {
    e.off("comment", onComment);
    e.off("typing", onTyping);
    if (e.listenerCount("comment") === 0 && e.listenerCount("typing") === 0) emitters.delete(issueId);
  };
}
