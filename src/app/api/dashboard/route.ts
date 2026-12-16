import { NextResponse } from "next/server";
import { dashboard } from "@/lib/db";
import { handleError } from "@/lib/api-errors";

export async function GET() {
  try {
    return NextResponse.json({ data: await dashboard() });
  } catch (e) {
    return handleError(e);
  }
}
