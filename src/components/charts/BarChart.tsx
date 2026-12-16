// Vertical bars for an ordered scale (severity). Single-hue ramp light→dark; the axis labels carry identity.
"use client";

import Link from "next/link";
import { useState } from "react";

export type BarDatum = { key: string; label: string; value: number; color: string; href?: string };

export function BarChart({ data, ariaLabel }: { data: BarDatum[]; ariaLabel: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = [0, Math.ceil(max / 2), max];

  return (
    <figure aria-label={ariaLabel}>
      <div className="relative flex h-44 gap-3 pl-6">
        {/* recessive grid */}
        {ticks.map((t) => (
          <div key={t} aria-hidden className="absolute right-0 left-6 border-t border-dashed border-line" style={{ bottom: `${(t / max) * 100}%` }}>
            <span className="absolute -top-2 -left-6 w-5 text-right text-[10px] text-muted tabular-nums">{t}</span>
          </div>
        ))}
        {data.map((d) => {
          const h = (d.value / max) * 100;
          const bar = (
            <div className="relative flex h-full w-full flex-col justify-end">
              {hover === d.key && (
                <div role="tooltip" className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-white">
                  {d.label}: {d.value} open
                </div>
              )}
              <span className="mb-1 text-center text-xs font-semibold text-ink tabular-nums">{d.value}</span>
              <div className="mx-auto w-full max-w-12 rounded-t-[4px] transition-opacity" style={{ height: `${Math.max(h, d.value ? 2 : 0)}%`, background: d.color, opacity: hover && hover !== d.key ? 0.55 : 1 }} />
            </div>
          );
          return (
            <div key={d.key} className="relative z-[1] flex flex-1 flex-col" onMouseEnter={() => setHover(d.key)} onMouseLeave={() => setHover(null)}>
              {d.href ? (
                <Link href={d.href} className="flex h-full rounded-md" aria-label={`${d.label}: ${d.value}`} onFocus={() => setHover(d.key)} onBlur={() => setHover(null)}>
                  {bar}
                </Link>
              ) : (
                bar
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-3 border-t border-line pt-2 pl-6">
        {data.map((d) => (
          <span key={d.key} className="flex-1 text-center text-xs text-muted">
            {d.label}
          </span>
        ))}
      </div>
    </figure>
  );
}
