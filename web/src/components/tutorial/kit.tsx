"use client";

import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cx } from "../ui";
import { CopyBtn, highlight } from "../UnderTheHood";

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("font-mono text-[12px] uppercase tracking-[0.12em] text-ink-2", className)}>{children}</div>;
}

export function SectionHead({ eyebrow, title, lead, link }: { eyebrow: string; title: ReactNode; lead?: ReactNode; link?: { href: string; label: string } }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-end">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="mt-3 text-[34px] font-semibold leading-[1.1] tracking-[-0.5px] sm:text-[48px]">{title}</h2>
      </div>
      {(lead || link) && (
        <div>
          {lead && <p className="text-[17px] leading-relaxed text-ink-2">{lead}</p>}
          {link && (
            <a href={link.href} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[15px] font-semibold text-ink hover:text-red-light">
              {link.label} <ChevronRight size={16} />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

/** "What Qdrant does / What it means" pair, as on qdrant.tech tutorial pages. */
export function DoesMeans({ does, means }: { does: ReactNode; means: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-line bg-surface-2/60 p-4">
        <div className="text-[13px] font-semibold text-red-light">What Qdrant does</div>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{does}</p>
      </div>
      <div className="rounded-xl border border-line bg-surface-2/60 p-4">
        <div className="text-[13px] font-semibold text-violet-light">What it means</div>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{means}</p>
      </div>
    </div>
  );
}

export function CodeCard({ tabs, title, className }: { tabs: { label: string; code: string }[]; title?: ReactNode; className?: string }) {
  const [i, setI] = useState(0);
  const t = tabs[Math.min(i, tabs.length - 1)];
  return (
    <div className={cx("overflow-hidden rounded-xl border border-line bg-[#0e1420]", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-2 pr-2">
        <div className="flex overflow-x-auto">
          {title && tabs.length === 1 ? (
            <div className="px-4 py-2.5 font-mono text-[12px] text-ink-2">{title}</div>
          ) : (
            tabs.map((x, j) => (
              <button
                key={x.label}
                onClick={() => setI(j)}
                className={cx("relative shrink-0 px-4 py-2.5 font-mono text-[12px] transition-colors", j === i ? "text-ink" : "text-ink-3 hover:text-ink-2")}
              >
                {x.label}
                {j === i && <span className="absolute inset-x-2 bottom-0 h-[2px] rounded bg-red" />}
              </button>
            ))
          )}
        </div>
        <span className="font-mono text-[11.5px] text-ink-3">
          <CopyBtn text={t.code} />
        </span>
      </div>
      <pre className="scroll-thin overflow-x-auto p-4 font-mono text-[12.5px] leading-[1.7] text-ink">{highlight(t.code)}</pre>
    </div>
  );
}

export function Step({ n, id, title, children, code }: { n: number; id?: string; title: string; children: ReactNode; code: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 grid grid-cols-1 gap-8 border-t border-line py-14 lg:grid-cols-[1fr_1.25fr]">
      <Reveal>
        <Eyebrow>Step {n}</Eyebrow>
        <h3 className="mt-3 text-[28px] font-semibold leading-[1.15] tracking-[-0.5px] sm:text-[34px]">{title}</h3>
        <div className="mt-4 space-y-3 text-[16px] leading-relaxed text-ink-2">{children}</div>
      </Reveal>
      <Reveal delay={0.08} className="min-w-0">
        {code}
      </Reveal>
    </section>
  );
}
