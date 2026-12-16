import { initials } from "@/lib/issue-helpers";

const COLORS = ["bg-violet-200 text-violet-900", "bg-lime-200 text-lime-900", "bg-sky-200 text-sky-900", "bg-amber-200 text-amber-900", "bg-pink-200 text-pink-900"];

export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  const c = COLORS[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COLORS.length];
  const s = size === "md" ? "size-9 text-sm" : "size-6 text-[10px]";
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${s} ${c}`}>
      {initials(name)}
    </span>
  );
}
