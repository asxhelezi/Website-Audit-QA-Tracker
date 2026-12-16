import { NextResponse, type NextRequest } from "next/server";
import { deleteWebsite, getWebsite, updateWebsite } from "@/lib/db";
import { WebsiteInput } from "@/lib/validation";
import { apiError, handleError, isUuid, notFound, readJson, validationError } from "@/lib/api-errors";

type Ctx = RouteContext<"/api/websites/[id]">;

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const w = isUuid(id) ? await getWebsite(id) : null;
    return w ? NextResponse.json({ data: w }) : notFound("Website");
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Website");
    const parsed = WebsiteInput.partial().safeParse(await readJson(req));
    if (!parsed.success) return validationError(parsed.error);
    if (!Object.keys(parsed.data).length) return apiError("VALIDATION_ERROR", "Nothing to update");
    return NextResponse.json({ data: await updateWebsite(id, parsed.data) });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Website");
    await deleteWebsite(id);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return handleError(e);
  }
}
