// Serves a Discussion screenshot. Content-Type is the one checked at upload time (magic numbers),
// never trusted from the request, and nosniff stops the browser from guessing a different one.
import { NextResponse, type NextRequest } from "next/server";
import { getAttachment } from "@/lib/db";
import { handleError, isUuid, notFound } from "@/lib/api-errors";

type Ctx = RouteContext<"/api/attachments/[id]">;

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Attachment");
    const att = await getAttachment(id);
    if (!att) return notFound("Attachment");

    const safeName = att.name.replace(/[^\w.-]+/g, "_").slice(0, 100) || "screenshot";
    return new NextResponse(att.bytes, {
      headers: {
        "Content-Type": att.content_type,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
