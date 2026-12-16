import { NextResponse, connection } from "next/server";
import { listDevelopers } from "@/lib/db";
import { handleError } from "@/lib/api-errors";

export async function GET() {
  await connection(); // always read fresh data (never prerender)
  try {
    return NextResponse.json({ data: await listDevelopers() });
  } catch (e) {
    return handleError(e);
  }
}
