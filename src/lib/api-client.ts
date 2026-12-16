// Small fetch wrapper used by screens. Screens only talk to our own /api routes.
"use client";

export class ApiError extends Error {
  code: string;
  status: number;
  fieldErrors?: Record<string, string[]>;
  constructor(status: number, code: string, message: string, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T> {
  // FormData (file uploads) is sent as-is, with no Content-Type header, so the browser can set
  // its own multipart boundary. Everything else is sent as JSON, as before.
  const isFormData = init?.body instanceof FormData;
  let body: BodyInit | undefined;
  if (isFormData) body = init.body as FormData;
  else if (init?.body !== undefined) body = JSON.stringify(init.body);
  let res: Response;
  try {
    res = await fetch(path, {
      method: init?.method ?? "GET",
      headers: init?.body !== undefined && !isFormData ? { "Content-Type": "application/json" } : undefined,
      body,
      signal: init?.signal,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "NETWORK", "Couldn't reach the server. Check your connection and try again.");
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const err = json?.error;
    throw new ApiError(res.status, err?.code ?? "SERVER_ERROR", err?.message ?? "Something went wrong. Please try again.", err?.fieldErrors);
  }
  return json as T;
}
