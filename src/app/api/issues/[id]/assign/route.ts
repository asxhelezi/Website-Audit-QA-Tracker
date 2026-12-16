import { NextResponse, type NextRequest } from "next/server";
import { assignIssue } from "@/lib/db";
import { AssignInput } from "@/lib/validation";
import { apiError, handleError, isUuid, notFound, readJson, validationError } from "@/lib/api-errors";
import { actorName } from "@/lib/actor";

export async function POST(req: NextRequest, ctx: RouteContext<"/api/issues/[id]/assign">) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Issue");
    const parsed = AssignInput.safeParse(await readJson(req));
    if (!parsed.success) return validationError(parsed.error);
    if (parsed.data.actor.role !== "tester") return apiError("NOT_ALLOWED", "Only a tester can assign issues.");
    const by = (await actorName(parsed.data.actor))!;
    return NextResponse.json({ data: await assignIssue(id, parsed.data.assignee_id, by, parsed.data.note ?? null) });
  } catch (e) {
    return handleError(e);
  }
}
