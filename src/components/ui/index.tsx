// Small shared UI building blocks. Every screen uses these so states look the same everywhere.
"use client";

import Link from "next/link";
import { forwardRef, useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { AlertCircle, Loader2, RefreshCw, X } from "lucide-react";

/* ---------- Button ---------- */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-lime text-ink hover:bg-lime-hover font-semibold",
  accent: "bg-accent text-white hover:bg-accent-hover font-semibold",
  secondary: "bg-white text-ink ring-1 ring-inset ring-line hover:bg-zinc-50",
  ghost: "text-ink hover:bg-black/5",
  danger: "bg-red-600 text-white hover:bg-red-700 font-semibold",
};

const btnBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10";

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; pending?: boolean; pendingText?: string };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", pending, pendingText = "Saving…", className = "", children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || pending} aria-busy={pending || undefined} className={`${btnBase} ${VARIANTS[variant]} ${className}`} {...rest}>
      {pending ? (
        <>
          <Loader2 aria-hidden className="size-4 animate-spin" />
          {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
});

export function ButtonLink({ variant = "secondary", className = "", ...rest }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${btnBase} ${VARIANTS[variant]} ${className}`} {...rest} />;
}

/* ---------- Card / page header ---------- */

export function Card({ className = "", ...rest }: ComponentProps<"div">) {
  return <div className={`rounded-2xl bg-white ring-1 ring-line ${className}`} {...rest} />;
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back}
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Form fields ---------- */

type FieldProps = {
  label: string;
  required?: boolean;
  error?: string;
  help?: ReactNode;
  children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string; required?: boolean }) => ReactNode;
  className?: string;
};

// Wraps an input with a visible label, help text and an error message linked via aria-describedby.
export function Field({ label, required, error, help, children, className = "" }: FieldProps) {
  const id = useId();
  const errId = `${id}-err`;
  const helpId = `${id}-help`;
  const describedBy = [error ? errId : null, help ? helpId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && (
          <>
            <span aria-hidden className="text-red-600"> *</span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, required })}
      {help && !error && (
        <p id={helpId} className="mt-1 text-xs text-muted">
          {help}
        </p>
      )}
      {error && (
        <p id={errId} className="mt-1 flex items-center gap-1 text-xs font-medium text-red-700">
          <AlertCircle aria-hidden className="size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export const inputCls =
  "block w-full min-h-11 rounded-lg bg-white px-3 text-sm text-ink ring-1 ring-inset ring-line placeholder:text-zinc-400 focus:ring-2 focus:ring-accent focus:outline-none aria-[invalid=true]:ring-red-500 sm:min-h-10";

export const Input = forwardRef<HTMLInputElement, ComponentProps<"input">>(function Input({ className = "", ...p }, ref) {
  return <input ref={ref} className={`${inputCls} ${className}`} {...p} />;
});

export const Select = forwardRef<HTMLSelectElement, ComponentProps<"select">>(function Select({ className = "", ...p }, ref) {
  return <select ref={ref} className={`${inputCls} pr-8 ${className}`} {...p} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentProps<"textarea">>(function Textarea({ className = "", ...p }, ref) {
  return <textarea ref={ref} className={`${inputCls} min-h-24 py-2 ${className}`} {...p} />;
});

/* ---------- States: skeleton, empty, error ---------- */

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton rounded-lg ${className}`} />;
}

export function LoadingRows({ rows = 5, label = "Loading…" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-16" />
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
      {icon && <div className="mb-3 grid size-12 place-items-center rounded-full bg-accent-soft text-accent">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-2xl bg-red-50 p-4 text-red-900 ring-1 ring-red-200 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2 text-sm">
        <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
        {message}
      </p>
      {onRetry && (
        <Button onClick={onRetry} className="shrink-0">
          <RefreshCw aria-hidden className="size-4" /> Retry
        </Button>
      )}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-200">
      <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}

/* ---------- Dialog ---------- */

// Native <dialog>: showModal() traps focus and Esc closes it.
export function Dialog({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-0 text-ink shadow-2xl"
    >
      {open && (
        <div className="p-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-lg font-semibold">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label="Close dialog" className="-m-2 grid size-11 place-items-center rounded-lg text-muted hover:bg-zinc-100">
              <X className="size-5" />
            </button>
          </div>
          {children}
          {footer && <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
