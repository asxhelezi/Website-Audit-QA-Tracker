// Page frame: dark sidebar on desktop, slim header + bottom tab bar on mobile (SPEC 8.4).
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { useView } from "@/lib/view-context";
import { LoadingRows } from "@/components/ui";
import { NAV, isActive, type NavItem } from "./nav-items";
import { AccountMenu } from "./AccountMenu";

function Logo() {
  // The wordmark PNG is navy; brightness(0) invert(1) turns any flat dark logo into a clean
  // white silhouette, so it reads on the dark sidebar/header without needing a second asset.
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small static brand asset, not page content
    <img src="/division5-wordmark.png" alt="division5" className="h-5 w-auto" style={{ filter: "brightness(0) invert(1)" }} />
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { role, ready } = useView();
  const items = NAV[ready ? role : "tester"];

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-lime focus:px-4 focus:py-2 focus:text-ink">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="on-dark fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-ink px-4 py-6 lg:flex">
        <Link href="/" className="mb-8 px-2">
          <Logo />
        </Link>
        <nav aria-label="Main">
          <Suspense fallback={<SideLinks items={items} pathname="" />}>
            <SideLinksActive items={items} />
          </Suspense>
        </nav>
        {role === "tester" && (
          <Link href="/issues/new" className="mt-6 flex min-h-10 items-center justify-center gap-2 rounded-lg bg-lime px-3 text-sm font-semibold text-ink hover:bg-lime-hover">
            <Plus aria-hidden className="size-4" /> Report issue
          </Link>
        )}
      </aside>

      {/* Mobile header */}
      <header className="on-dark sticky top-0 z-30 flex items-center gap-2 bg-ink px-4 py-2 lg:hidden">
        <Link href="/" aria-label="division5 QA Tracker home" className="shrink-0">
          <Logo />
        </Link>
        <div className="ml-auto">
          <AccountMenu dark />
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8">
        {/* Desktop account menu: top-right corner, like a personal profile switcher. */}
        <div className="hidden justify-end pt-6 lg:flex">
          <AccountMenu />
        </div>

        <main id="main" className="pt-5 pb-28 lg:pt-4 lg:pb-10">
          {/* Pages read the URL (params/search), so they stream in behind a skeleton. */}
          <Suspense fallback={<LoadingRows rows={4} />}>{children}</Suspense>
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav aria-label="Main" className="on-dark fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-ink pb-[env(safe-area-inset-bottom)] lg:hidden">
        <Suspense fallback={<BottomLinks items={items} pathname="" />}>
          <BottomLinksActive items={items} />
        </Suspense>
      </nav>
    </div>
  );
}

// The links read the current URL (usePathname), so they render inside <Suspense>.
function SideLinksActive({ items }: { items: NavItem[] }) {
  return <SideLinks items={items} pathname={usePathname()} />;
}
function BottomLinksActive({ items }: { items: NavItem[] }) {
  return <BottomLinks items={items} pathname={usePathname()} />;
}

function SideLinks({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <ul className="space-y-1">
      {items.map(({ href, label, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${
                active ? "bg-accent-bright font-semibold text-ink" : "text-zinc-300 hover:bg-ink-2 hover:text-white"
              }`}
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function BottomLinks({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <ul className="flex">
      {items.map(({ href, short, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href} className="flex-1">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${active ? "text-lime" : "text-zinc-400"}`}
            >
              <Icon aria-hidden className="size-5" />
              {short}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
