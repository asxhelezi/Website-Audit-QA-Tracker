// Loads data from one of our /api routes and exposes loading / error / reload.
"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api-client";

type Result<T> = { key: string; data: T | null; error: ApiError | null };

export function useApi<T>(path: string | null) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key: "", data: null, error: null });
  const requestKey = path ? `${path}#${tick}` : "";

  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    api<T>(path, { signal: ctrl.signal })
      .then((data) => setResult({ key: requestKey, data, error: null }))
      .catch((e) => {
        if ((e as Error).name === "AbortError") return;
        const error = e instanceof ApiError ? e : new ApiError(0, "UNKNOWN", "Something went wrong.");
        setResult((old) => ({ key: requestKey, data: old.data, error }));
      });
    return () => ctrl.abort();
  }, [path, requestKey]);

  // Loading = the latest finished request is not the one we asked for.
  // Old data stays visible while reloading, so lists don't flash.
  const loading = !!path && result.key !== requestKey;
  const error = !loading ? result.error : null;
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data: result.data, error, loading, reload };
}
