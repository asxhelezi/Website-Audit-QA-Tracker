import { LayoutDashboard, Globe, Bug, RotateCcw, Columns3, ListTodo } from "lucide-react";
import type { Role } from "@/lib/constants";

export type NavItem = { href: string; label: string; short: string; Icon: typeof Bug };

export const NAV: Record<Role, NavItem[]> = {
  tester: [
    { href: "/dashboard", label: "Dashboard", short: "Dashboard", Icon: LayoutDashboard },
    { href: "/websites", label: "Websites", short: "Websites", Icon: Globe },
    { href: "/issues", label: "Issues", short: "Issues", Icon: Bug },
    { href: "/retest", label: "Needs retest", short: "Retest", Icon: RotateCcw },
    { href: "/board", label: "Board", short: "Board", Icon: Columns3 },
  ],
  developer: [
    { href: "/my-issues", label: "My work", short: "My work", Icon: ListTodo },
    { href: "/board", label: "Board", short: "Board", Icon: Columns3 },
  ],
};

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");
