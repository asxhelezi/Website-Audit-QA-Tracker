// Status change, in the order from SPEC 10.4.
import { NextResponse, type NextRequest } from "next/server";
import { changeIssueStatus, getIssue } from "@/lib/db";
import { findTransition, STATUS_LABELS } from "@/lib/constants";
import { StatusChangeInput } from "@/lib/validation";
import { apiError, handleError, isUuid, notFound, readJson, validationError } from "@/lib/api-errors";
import { actorName } from "@/lib/actor";

export async function POST(req: NextRequest, ctx: RouteContext<"/api/issues/[id]/status">) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Issue");
    // 1. validate
    const parsed = StatusChangeInput.safeParse(await readJson(req));
    if (!parsed.success) return validationError(parsed.error);
    const { from, to, note, actor } = parsed.data;
    // 2. load
    const issue = await getIssue(id);
    if (!issue) return notFound("Issue");
    // 3. stale check
    if (issue.status !== from) return apiError("CONFLICT", "This issue was updated meanwhile.");
    // 4. allowed transition + role
    const t = findTransition(from, to);
    if (!t) return apiError("INVALID_TRANSITION", `Can't move from ${STATUS_LABELS[from]} to ${STATUS_LABELS[to]}.`);
    if (!t.roles.includes(actor.role)) return apiError("NOT_ALLOWED", "Only a tester can do this.");
    if (actor.role === "developer" && issue.assignee_id !== actor.developer_id)
      return apiError("NOT_ALLOWED", "Only the assignee can update this issue.");
    // 5. note
    if (t.noteRequired && !note)
      return apiError("INVALID_TRANSITION", "Please add a note explaining why", { note: ["Please add a note explaining why"] });
    const by = await actorName(actor);
    if (!by) return apiError("VALIDATION_ERROR", "Unknown user (actor).");
    // 6. update + history together
    return NextResponse.json({ data: await changeIssueStatus(id, from, to, by, note ?? null) });
  } catch (e) {
    return handleError(e);
  }
}
