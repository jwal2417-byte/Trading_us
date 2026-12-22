import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "../utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "xl";

const VARIANTS: Record<Variant, string> = {
  primary: "btn-glow",
  secondary: "bg-surface-2 text-ink hover:brightness-110",
  ghost: "text-muted hover:text-ink hover:bg-surface-2",
  danger: "bg-gradient-to-r from-[#e8103f] via-[#ff2d55] to-[#ff6a3d] text-white shadow-[0_12px_34px_-12px_rgb(255_31_75/0.8)]",
  outline: "border border-line bg-surface text-ink hover:bg-surface-2",
};

const SIZES: Record<Size, string> = {
  sm: "min-h-9 px-3.5 text-sm rounded-full gap-1.5",
  md: "min-h-11 px-4.5 text-sm rounded-full gap-2",
  lg: "min-h-14 px-5 text-base rounded-[20px] gap-2",
  xl: "min-h-[4.25rem] px-6 text-xl rounded-[24px] gap-3 font-display tracking-tight",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex select-none items-center justify-center font-semibold transition active:scale-[0.96] disabled:opacity-40",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

/** `i` staggers the entrance animation. */
export function Card({ className, i, style, ...props }: HTMLAttributes<HTMLDivElement> & { i?: number }) {
  return (
    <div
      className={cn("glass rounded-[28px] p-4 sm:p-5", i !== undefined && "animate-rise", className)}
      style={i !== undefined ? ({ "--i": i, ...style } as CSSProperties) : style}
      {...props}
    />
  );
}

export function Eyebrow({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-xs font-medium text-muted", className)} {...props} />;
}

export function CardTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-lg font-bold tracking-tight">{children}</h2>
      {aside}
    </div>
  );
}

export function PageTitle({ title, accent, sub, action }: { title: string; accent?: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="animate-rise mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[2.6rem] font-extrabold leading-[0.95] tracking-[-0.035em] lg:text-6xl">
          {title} {accent && <span className="serif text-gradient text-[1.08em] tracking-normal">{accent}</span>}
        </h1>
        {sub && <p className="mt-2 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function TextLink({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn("min-h-9 px-1 text-sm font-medium text-muted underline-offset-4 transition hover:text-ink", className)}
      {...props}
    />
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly { value: T; label: ReactNode; tone?: "good" | "bad" }[];
  value: T | null;
  onChange: (v: T | null) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(on ? null : o.value)}
            className={cn(
              "min-h-11 flex-1 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition active:scale-95",
              on
                ? o.tone === "bad"
                  ? "border-transparent bg-gradient-to-r from-[#ff2d55] to-[#ff6a3d] text-white"
                  : o.tone === "good"
                    ? "border-transparent bg-gradient-to-r from-[#2ff0a8] to-[#38d9ff] text-[#02261a]"
                    : "btn-glow border-transparent"
                : "border-line bg-surface-2/50 text-muted hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="tablist" aria-label={label} className={cn("relative grid rounded-full bg-surface-2 p-1", className)} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-solid shadow-md transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn("relative z-10 min-h-11 px-2 text-sm font-semibold leading-tight transition", o.value === value ? "text-ink" : "text-muted")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex min-h-12 w-full items-center justify-between gap-4 text-left">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span className={cn("relative h-8 w-14 shrink-0 rounded-full transition", checked ? "bg-gradient-to-r from-[#ffc24b] to-[#ff5c93]" : "bg-surface-2 ring-1 ring-line")}>
        <span className={cn("absolute top-1 h-6 w-6 rounded-full bg-white shadow-md transition-all duration-300", checked ? "left-7" : "left-1")} />
      </span>
    </button>
  );
}

export const inputClass =
  "w-full min-h-12 rounded-2xl border border-line bg-surface-2/60 px-4 py-2 text-ink placeholder:text-muted/70 transition focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/20";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const sheetStack: number[] = [];
let sheetSeq = 0;

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const id = ++sheetSeq;
    sheetStack.push(id);
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sheetStack[sheetStack.length - 1] === id) close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      sheetStack.splice(sheetStack.indexOf(id), 1);
      if (!sheetStack.length) document.body.style.overflow = "";
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6">
      <div className="absolute inset-0 bg-[#07040f]/55 backdrop-blur-md" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-rise relative flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[34px] border border-line bg-solid/95 shadow-2xl outline-none backdrop-blur-2xl lg:rounded-[34px]"
      >
        <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--a1),transparent)] opacity-30" />
        <span aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ink/15 lg:hidden" />
        <div className="relative flex items-center justify-between px-5 pb-1 pt-1.5 lg:pt-3">
          <h2 className="font-display text-xl font-bold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-muted transition hover:rotate-90 hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-2">{children}</div>
        {footer && <div className="pb-safe relative border-t border-line px-5 pt-3">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, body, children }: { icon: ReactNode; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="glass animate-rise flex flex-col items-center rounded-[28px] px-6 py-9 text-center">
      <div className="relative mb-4">
        <span aria-hidden className="absolute inset-0 rounded-full bg-gradient-to-br from-[#ffc24b] via-[#ff5c93] to-[#7c5cff] opacity-60 blur-xl" />
        <div className="animate-float relative grid h-16 w-16 place-items-center rounded-[22px] bg-gradient-to-br from-[#ffc24b] via-[#ff6a7a] to-[#8b5cf6] text-white">{icon}</div>
      </div>
      <h3 className="font-display text-2xl font-bold tracking-tight">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted">{body}</p>
      {children && <div className="mt-5 flex w-full max-w-xs flex-col gap-2">{children}</div>}
    </div>
  );
}

export function IconTile({ children, from, to, className }: { children: ReactNode; from: string; to: string; className?: string }) {
  return (
    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-lg", className)} style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}>
      {children}
    </span>
  );
}
