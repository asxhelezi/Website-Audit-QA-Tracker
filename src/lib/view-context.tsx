// "View as" switch (SPEC 6.1). Not real login: just which screens/actions the UI shows.
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Role } from "./constants";
import type { Developer } from "./types";
import type { ActorT } from "./validation";
import { api } from "./api-client";

type ViewState = {
  ready: boolean; // false until localStorage was read (avoids hydration mismatch)
  role: Role;
  developerId: string | null;
  developer: Developer | null;
  developers: Developer[];
  developersError: boolean;
  setRole: (r: Role) => void;
  setDeveloperId: (id: string | null) => void;
  actor: ActorT;
};

const ViewContext = createContext<ViewState | null>(null);
const KEY = "qa-tracker:view";

export function ViewProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [role, setRoleState] = useState<Role>("tester");
  const [developerId, setDevState] = useState<string | null>(null);
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [developersError, setDevelopersError] = useState(false);

  // Read the saved choice once, in the browser only (localStorage doesn't exist on the server,
  // so reading it during render would cause a hydration mismatch).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (saved?.role === "developer" || saved?.role === "tester") setRoleState(saved.role);
      if (typeof saved?.developerId === "string") setDevState(saved.developerId);
    } catch {}
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    api<{ data: Developer[] }>("/api/developers")
      .then((r) => setDevelopers(r.data))
      .catch(() => setDevelopersError(true));
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify({ role, developerId }));
  }, [ready, role, developerId]);

  const setRole = useCallback((r: Role) => setRoleState(r), []);
  const setDeveloperId = useCallback((id: string | null) => setDevState(id), []);

  const value = useMemo<ViewState>(() => {
    const developer = developers.find((d) => d.id === developerId) ?? null;
    const actor: ActorT =
      role === "developer" && developerId ? { role: "developer", developer_id: developerId } : { role: "tester" };
    return { ready, role, developerId, developer, developers, developersError, setRole, setDeveloperId, actor };
  }, [ready, role, developerId, developers, developersError, setRole, setDeveloperId]);

  return <ViewContext.Provider value={value}>{children}</ViewContext.Provider>;
}

export function useView() {
  const v = useContext(ViewContext);
  if (!v) throw new Error("useView must be used inside <ViewProvider>");
  return v;
}
