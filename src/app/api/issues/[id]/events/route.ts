// Server-Sent Events stream for one issue's Discussion: pushes new messages and "typing…" pings
// the moment they happen, instead of waiting for the next poll. The REST endpoints
// (comments/typing) stay the source of truth; this just notifies anyone already watching.
import { subscribeToIssue } from "@/lib/comment-events";
import { getIssue } from "@/lib/db";
import { isUuid, notFound } from "@/lib/api-errors";

// Dynamic by nature (a live stream tied to one issue's [id]); no "dynamic" export needed —
// cacheComponents treats route handlers as dynamic unless they opt into "use cache".
const KEEPALIVE_MS = 20_000;

export async function GET(_req: Request, ctx: RouteContext<"/api/issues/[id]/events">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound("Issue");
  if (!(await getIssue(id))) return notFound("Issue");

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let keepAlive: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          // Controller already closed (client disconnected); the abort handler below cleans up.
        }
      };
      send("ready", {});
      unsubscribe = subscribeToIssue(id, send);
      keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {}
      }, KEEPALIVE_MS);
    },
    cancel() {
      unsubscribe?.();
      if (keepAlive) clearInterval(keepAlive);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
