// Status donut: segments with 2px surface gaps, hover/focus tooltip, legend with counts (also the "table view").
"use client";

import Link from "next/link";
import { useState } from "react";

export type DonutDatum = { key: string; label: string; value: number; color: string; href?: string };

export function Donut({ data, centerLabel }: { data: DonutDatum[]; centerLabel: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = data.reduce((a, d) => a + d.value, 0);
  const R = 60;
  const r = 42;
  const C = 2 * Math.PI * ((R + r) / 2);
  const stroke = R - r;
  const gap = total > 0 && data.filter((d) => d.value > 0).length > 1 ? 2 : 0; // px gap between segments
  let offset = 0;
  const active = data.find((d) => d.key === hover);

  return (
    <div className="@container">
    <div className="flex flex-col items-center gap-5 @sm:flex-row @sm:gap-8">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 140 140" className="size-full -rotate-90" role="img" aria-label={`${centerLabel}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
          <circle cx="70" cy="70" r={(R + r) / 2} fill="none" stroke="#f0eff5" strokeWidth={stroke} />
          {total > 0 &&
            data.map((d) => {
              if (!d.value) return null;
              const len = (d.value / total) * C;
              const el = (
                <circle
                  key={d.key}
                  cx="70"
                  cy="70"
                  r={(R + r) / 2}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={hover === d.key ? stroke + 4 : stroke}
                  strokeDasharray={`${Math.max(len - gap, 0.5)} ${C}`}
                  strokeDashoffset={-offset}
                  onMouseEnter={() => setHover(d.key)}
                  onMouseLeave={() => setHover(null)}
                  className="cursor-pointer transition-[stroke-width]"
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-2xl font-semibold tabular-nums">{active ? active.value : total}</p>
            <p className="text-xs text-muted">{active ? active.label : centerLabel}</p>
            {active && total > 0 && <p className="text-xs text-muted">{Math.round((active.value / total) * 100)}%</p>}
          </div>
        </div>
      </div>
      <ul className="w-full space-y-1">
        {data.map((d) => {
          const inner = (
            <>
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
              <span className="flex-1 text-ink">{d.label}</span>
              <span className="font-semibold text-ink tabular-nums">{d.value}</span>
              <span className="w-10 text-right text-xs text-muted tabular-nums">{total ? Math.round((d.value / total) * 100) : 0}%</span>
            </>
          );
          const cls = `flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm ${hover === d.key ? "bg-zinc-100" : ""}`;
          return (
            <li key={d.key} onMouseEnter={() => setHover(d.key)} onMouseLeave={() => setHover(null)}>
              {d.href ? (
                <Link href={d.href} className={`${cls} hover:bg-zinc-100`} onFocus={() => setHover(d.key)} onBlur={() => setHover(null)}>
                  {inner}
                </Link>
              ) : (
                <div className={cls}>{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
    </div>
  );
}
