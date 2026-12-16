import { NextResponse, type NextRequest } from "next/server";
import { getIssue, updateIssue } from "@/lib/db";
import { Actor, IssueUpdateInput } from "@/lib/validation";
import { apiError, handleError, isUuid, notFound, readJson, validationError } from "@/lib/api-errors";
import { actorName } from "@/lib/actor";

type Ctx = RouteContext<"/api/issues/[id]">;

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const issue = isUuid(id) ? await getIssue(id) : null;
    return issue ? NextResponse.json({ data: issue }) : notFound("Issue");
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Issue");
    const body = (await readJson(req)) as Record<string, unknown> | null;
    const actor = Actor.safeParse(body?.actor ?? { role: "tester" });
    const by = actor.success ? await actorName(actor.data) : null;
    if (!by) return apiError("VALIDATION_ERROR", "Unknown user (actor).");
    const fields = { ...(body ?? {}) };
    delete fields.actor;
    const parsed = IssueUpdateInput.safeParse(fields);
    if (!parsed.success) return validationError(parsed.error);
    return NextResponse.json({ data: await updateIssue(id, parsed.data, by) });
  } catch (e) {
    return handleError(e);
  }
}
