"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">{children}</span>
      {hint && <span className="font-mono text-[12px] text-ink-3">{hint}</span>}
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = "primary",
  disabled,
  type = "button",
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "outline" | "ghost";
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <motion.button
      type={type}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-red text-white hover:bg-red-hover",
        variant === "outline" && "border border-line-strong text-ink hover:border-ink-3 hover:bg-surface-2",
        variant === "ghost" && "text-ink-2 hover:bg-surface-2 hover:text-ink",
        className,
      )}
    >
      {children}
    </motion.button>
  );
}

export function Pill({
  children,
  tone = "default",
  className,
}: {
  children: ReactNode;
  tone?: "default" | "red" | "violet" | "teal" | "orange" | "muted";
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] leading-5",
        tone === "default" && "border-line-strong bg-surface-2 text-ink",
        tone === "muted" && "border-line bg-transparent text-ink-2",
        tone === "red" && "border-red/40 bg-red/10 text-red-light",
        tone === "violet" && "border-violet/40 bg-violet/10 text-violet-light",
        tone === "teal" && "border-teal/40 bg-teal/10 text-[#5fd3c7]",
        tone === "orange" && "border-orange/40 bg-orange/10 text-[#ffc266]",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  layoutId,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  layoutId: string;
}) {
  return (
    <div className="relative flex rounded-lg border border-line bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            "relative z-10 flex-1 rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors",
            value === o.value ? "text-white" : "text-ink-2 hover:text-ink",
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId={layoutId}
              className="absolute inset-0 -z-10 rounded-md bg-red"
              transition={{ type: "spring", stiffness: 500, damping: 38 }}
            />
          )}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-3 text-sm text-ink">
      <span className={cx("relative h-5 w-9 rounded-full transition-colors", checked ? "bg-red" : "bg-surface-8")}>
        <motion.span
          className="absolute top-0.5 h-4 w-4 rounded-full bg-white"
          animate={{ left: checked ? 18 : 2 }}
          transition={{ type: "spring", stiffness: 600, damping: 35 }}
        />
      </span>
      {label}
    </button>
  );
}

/** Chip input with suggestions. */
export function TagInput({
  values,
  onChange,
  suggestions,
  placeholder,
}: {
  values: string[];
  onChange: (v: string[]) => void;
  suggestions: string[];
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const [focus, setFocus] = useState(false);
  const add = (s: string) => {
    const v = s.trim().toLowerCase();
    if (v && !values.includes(v)) onChange([...values, v]);
    setDraft("");
  };
  const matches = suggestions
    .filter((s) => !values.includes(s) && (!draft || s.includes(draft.toLowerCase())))
    .slice(0, 8);
  return (
    <div className="relative">
      <div className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2 py-1.5 focus-within:border-line-strong">
        <AnimatePresence initial={false}>
          {values.map((v) => (
            <motion.span
              key={v}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="inline-flex items-center gap-1 rounded-full bg-red/15 py-0.5 pl-2.5 pr-1 text-[12px] text-red-light"
            >
              {v}
              <button
                type="button"
                aria-label={`Remove ${v}`}
                onClick={() => onChange(values.filter((x) => x !== v))}
                className="rounded-full p-0.5 hover:bg-red/25"
              >
                <X size={12} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 120)}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === ",") && draft.trim()) {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && values.length) {
              onChange(values.slice(0, -1));
            }
          }}
          placeholder={values.length ? "" : placeholder}
          className="min-w-[80px] flex-1 bg-transparent px-1 py-1 text-sm text-ink outline-none placeholder:text-ink-3"
        />
      </div>
      <AnimatePresence>
        {focus && matches.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute z-30 mt-1 flex w-full flex-wrap gap-1.5 rounded-lg border border-line-strong bg-surface-8 p-2 shadow-2xl"
          >
            {matches.map((m) => (
              <button
                key={m}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(m)}
                className="rounded-full border border-line-strong px-2.5 py-0.5 text-[12px] text-ink-2 hover:border-red hover:text-ink"
              >
                + {m}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-[42px] w-full rounded-lg border border-line bg-surface-2 px-3 text-sm text-ink outline-none focus:border-line-strong"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function AnimatedNumber({ value, prefix = "", suffix = "" }: { value: number; prefix?: string; suffix?: string }) {
  return (
    <motion.span key={value} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="tabular-nums">
      {prefix}
      {value.toLocaleString("en-US")}
      {suffix}
    </motion.span>
  );
}

export function ErrorBanner({ error, hint }: { error: string; hint?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg border border-red/40 bg-red/10 px-4 py-3 text-sm text-red-light"
    >
      <div className="font-semibold">{hint ?? "Something went wrong"}</div>
      <div className="mt-1 font-mono text-[12px] opacity-80">{error}</div>
    </motion.div>
  );
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
}

const AVATAR_HUES = ["#DC244C", "#6047FF", "#009688", "#03A9F4", "#FF9800", "#9C27B0", "#4CAF50", "#00BCD4"];
export function Avatar({ name, id, size = 40 }: { name: string; id: number; size?: number }) {
  const c = AVATAR_HUES[id % AVATAR_HUES.length];
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(135deg, ${c}, ${c}88)`,
        boxShadow: `0 0 0 1px ${c}55, 0 6px 20px -8px ${c}`,
      }}
    >
      {initials(name)}
    </div>
  );
}
