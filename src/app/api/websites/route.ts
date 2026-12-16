import { NextResponse } from "next/server";
import { createWebsite, listWebsites } from "@/lib/db";
import { WebsiteInput } from "@/lib/validation";
import { handleError, readJson, validationError } from "@/lib/api-errors";

export async function GET() {
  try {
    const data = await listWebsites();
    return NextResponse.json({ data, count: data.length });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const parsed = WebsiteInput.safeParse(await readJson(req));
    if (!parsed.success) return validationError(parsed.error);
    return NextResponse.json({ data: await createWebsite(parsed.data) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
