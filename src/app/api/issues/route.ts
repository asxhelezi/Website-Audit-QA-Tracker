import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createIssue, listIssues } from "@/lib/db";
import { CATEGORIES, SEVERITIES, SORTS, STATUS_FILTERS } from "@/lib/constants";
import { Actor, IssueCreateInput } from "@/lib/validation";
import { apiError, handleError, readJson, validationError } from "@/lib/api-errors";
import { actorName } from "@/lib/actor";

// Query params: unknown enum values -> 400 (SPEC 10.2)
const Query = z.object({
  q: z.string().trim().max(100).optional(),
  website_id: z.uuid().optional(),
  status: z.enum(STATUS_FILTERS).optional(),
  severity: z.enum(SEVERITIES).optional(),
  category: z.enum(CATEGORIES).optional(),
  assignee_id: z.union([z.uuid(), z.literal("none")]).optional(),
  sort: z.enum(SORTS).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const raw = Object.fromEntries([...req.nextUrl.searchParams].filter(([, v]) => v !== ""));
    const parsed = Query.safeParse(raw);
    if (!parsed.success) return validationError(parsed.error);
    return NextResponse.json(await listIssues(parsed.data));
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const body = (await readJson(req)) as Record<string, unknown> | null;
    const parsed = IssueCreateInput.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);
    const actor = Actor.safeParse(body?.actor ?? { role: "tester" });
    const by = actor.success ? await actorName(actor.data) : null;
    if (!by) return apiError("VALIDATION_ERROR", "Unknown user (actor).");
    return NextResponse.json({ data: await createIssue(parsed.data, by) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
