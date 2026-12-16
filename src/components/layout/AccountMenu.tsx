// "View as" switch (SPEC 6.1), styled as a personal-account menu in the top-right corner
// instead of a panel buried at the bottom of the sidebar.
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { useView } from "@/lib/view-context";
import type { Role } from "@/lib/constants";
import { Avatar } from "@/components/ui/Avatar";

export function AccountMenu({ dark = false }: { dark?: boolean }) {
  const { ready, role, setRole, developerId, setDeveloperId, developer, developers, developersError } = useView();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function changeRole(r: Role) {
    setRole(r);
    router.push(r === "developer" ? "/my-issues" : "/dashboard"); // each view has its own home screen
    if (r === "tester") setOpen(false); // nothing more to choose
  }

  const label = !ready ? "…" : role === "tester" ? "QA Tester" : (developer?.name ?? "Choose your name");

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        className={`flex min-h-11 items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm ring-1 ring-inset transition-colors lg:min-h-10 ${
          dark ? "bg-ink-2 text-white ring-white/10 hover:bg-ink-3" : "bg-white text-ink ring-line hover:bg-zinc-50"
        }`}
      >
        <Avatar name={role === "tester" ? "QA Tester" : (developer?.name ?? "?")} />
        <span className="max-w-28 truncate font-medium sm:max-w-40">{label}</span>
        <ChevronDown aria-hidden className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div id={panelId} role="group" aria-label="View as" className="absolute top-full right-0 z-40 mt-2 w-64 rounded-xl bg-white p-2 text-ink shadow-xl ring-1 ring-line">
          <p className="px-2 pt-1 pb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">View as</p>
          <div className="space-y-0.5">
            {(["tester", "developer"] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => changeRole(r)}
                className={`flex min-h-10 w-full items-center rounded-lg px-2.5 text-sm ${role === r ? "bg-accent-soft font-medium text-accent" : "hover:bg-zinc-50"}`}
              >
                {r === "tester" ? "Tester" : "Developer"}
              </button>
            ))}
          </div>

          {role === "developer" && (
            <>
              <p className="mt-2 px-2 pt-1 pb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Developer</p>
              {developersError ? (
                <p className="px-2.5 py-1.5 text-sm text-muted">Could not load developers.</p>
              ) : (
                <div className="max-h-52 space-y-0.5 overflow-y-auto">
                  {developers.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={developerId === d.id}
                      onClick={() => {
                        setDeveloperId(d.id);
                        setOpen(false);
                      }}
                      className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-sm ${developerId === d.id ? "bg-accent-soft font-medium text-accent" : "hover:bg-zinc-50"}`}
                    >
                      <Avatar name={d.name} /> <span className="truncate">{d.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
