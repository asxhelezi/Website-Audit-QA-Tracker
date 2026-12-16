// Server-side helpers that turn errors into the API error shape (SPEC 10.1).
// Never leak raw database errors to the browser: log them, return a friendly message.
import { NextResponse } from "next/server";
import type { z } from "zod";
import { fieldErrorsOf } from "./validation";
import { RepoError } from "./db/errors";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_ALLOWED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_TRANSITION"
  | "SERVER_ERROR";

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_ALLOWED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_TRANSITION: 422,
  SERVER_ERROR: 500,
};

export function apiError(code: ErrorCode, message: string, fieldErrors?: Record<string, string[]>) {
  return NextResponse.json({ error: { code, message, ...(fieldErrors ? { fieldErrors } : {}) } }, { status: STATUS[code] });
}

export function validationError(err: z.ZodError) {
  return apiError("VALIDATION_ERROR", "Please fix the highlighted fields.", fieldErrorsOf(err));
}

export const notFound = (what = "Item") => apiError("NOT_FOUND", `${what} not found.`);

export function handleError(e: unknown) {
  if (e instanceof RepoError) return apiError(e.code, e.message);
  console.error(e);
  return apiError("SERVER_ERROR", "Something went wrong. Please try again.");
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string | null | undefined): s is string => !!s && UUID_RE.test(s);

export async function readJson(req: Request): Promise<unknown> {
  return req.json().catch(() => null);
}
