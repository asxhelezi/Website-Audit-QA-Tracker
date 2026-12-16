// Issue discussion (SPEC: Discussion). GET lists messages oldest first; POST accepts a multipart
// form so testers/developers can attach screenshots alongside the text.
import { NextResponse, type NextRequest } from "next/server";
import { emitComment } from "@/lib/comment-events";
import { createComment, getIssue, listComments } from "@/lib/db";
import { sniffImageType } from "@/lib/image-sniff";
import { CommentInput } from "@/lib/validation";
import { apiError, handleError, isUuid, notFound, validationError } from "@/lib/api-errors";
import { actorName } from "@/lib/actor";

type Ctx = RouteContext<"/api/issues/[id]/comments">;

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Issue");
    const issue = await getIssue(id);
    if (!issue) return notFound("Issue");
    return NextResponse.json({ data: await listComments(id) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Issue");
    const issue = await getIssue(id);
    if (!issue) return notFound("Issue");

    const form = await req.formData().catch(() => null);
    if (!form) return apiError("VALIDATION_ERROR", "Invalid form data.");

    let actor: unknown = { role: "tester" };
    const actorRaw = form.get("actor");
    if (typeof actorRaw === "string" && actorRaw.trim()) {
      try {
        actor = JSON.parse(actorRaw);
      } catch {
        return apiError("VALIDATION_ERROR", "Invalid actor.");
      }
    }
    const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);

    const parsed = CommentInput.safeParse({ body: form.get("body"), actor, files });
    if (!parsed.success) return validationError(parsed.error);

    const by = await actorName(parsed.data.actor);
    if (!by) return apiError("VALIDATION_ERROR", "Unknown user (actor).");

    // Check the real bytes, not the filename or the declared Content-Type (both are spoofable).
    const checked: { name: string; content_type: string; bytes: ArrayBuffer }[] = [];
    for (const f of parsed.data.files) {
      const bytes = await f.arrayBuffer();
      const real = sniffImageType(new Uint8Array(bytes));
      if (!real) {
        return apiError("VALIDATION_ERROR", "Only PNG, JPG, WebP or GIF images are allowed.", {
          files: ["Only PNG, JPG, WebP or GIF images are allowed."],
        });
      }
      checked.push({ name: f.name || "screenshot", content_type: real, bytes });
    }

    const comment = await createComment(id, {
      author: by,
      author_role: parsed.data.actor.role,
      body: parsed.data.body ?? null,
      files: checked,
    });
    emitComment(id, comment);
    return NextResponse.json({ data: comment }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
