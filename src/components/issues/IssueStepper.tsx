// Reported → Assigned → In progress → Retest → Closed. Icons only on mobile (SPEC S7.2).
import { Check, FileText, UserCheck, Wrench, RotateCcw, CircleCheckBig } from "lucide-react";
import { STEPPER_STEPS } from "@/lib/constants";
import { FlagBadge } from "@/components/ui/Badge";

const ICONS = [FileText, UserCheck, Wrench, RotateCcw, CircleCheckBig];

export function IssueStepper({ current, reopened, retestFailed }: { current: number; reopened: number; retestFailed: number }) {
  const allDone = current === 5;
  return (
    <div>
      <ol className="flex items-start" aria-label="Issue progress">
        {STEPPER_STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < current || allDone;
          const isCurrent = n === current && !allDone;
          const Icon = done ? Check : ICONS[i];
          return (
            <li key={label} aria-current={n === current ? "step" : undefined} className="relative flex flex-1 flex-col items-center">
              {i > 0 && (
                <span aria-hidden className={`absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2 ${n <= current ? "bg-emerald-500" : "bg-line"}`} />
              )}
              <span
                className={`relative z-10 grid size-8 place-items-center rounded-full ring-4 ring-white ${
                  done ? "bg-emerald-500 text-white" : isCurrent ? "bg-accent text-white" : "bg-zinc-100 text-zinc-400"
                }`}
              >
                <Icon aria-hidden className="size-4" />
              </span>
              <span className={`mt-2 hidden text-center text-xs sm:block ${isCurrent ? "font-semibold text-ink" : done ? "text-ink" : "text-muted"}`}>{label}</span>
              <span className="sr-only">
                {label}: {done ? "done" : isCurrent ? "current step" : "not reached"}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-center text-sm text-muted sm:hidden" aria-hidden>
        Step {current} of 5 · <span className="font-medium text-ink">{STEPPER_STEPS[current - 1]}</span>
      </p>
      {(reopened > 0 || retestFailed > 0) && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {reopened > 0 && <FlagBadge kind="reopened" count={reopened} />}
          {retestFailed > 0 && <FlagBadge kind="retest_failed" count={retestFailed} />}
        </div>
      )}
    </div>
  );
}
