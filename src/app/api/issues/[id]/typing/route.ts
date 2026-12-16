// "Someone is typing…" signal for the Discussion thread. Fire-and-forget: the caller doesn't wait
// for anyone to receive it, so there's nothing to return beyond ok/not-ok.
import { NextResponse, type NextRequest } from "next/server";
import { emitTyping } from "@/lib/comment-events";
import { getIssue } from "@/lib/db";
import { TypingInput } from "@/lib/validation";
import { apiError, handleError, isUuid, notFound, readJson, validationError } from "@/lib/api-errors";
import { actorName } from "@/lib/actor";

export async function POST(req: NextRequest, ctx: RouteContext<"/api/issues/[id]/typing">) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Issue");
    if (!(await getIssue(id))) return notFound("Issue");

    const parsed = TypingInput.safeParse(await readJson(req));
    if (!parsed.success) return validationError(parsed.error);
    const by = await actorName(parsed.data.actor);
    if (!by) return apiError("VALIDATION_ERROR", "Unknown user (actor).");

    emitTyping(id, { author: by, author_role: parsed.data.actor.role });
    return NextResponse.json({ data: { ok: true } });
  } catch (e) {
    return handleError(e);
  }
}
