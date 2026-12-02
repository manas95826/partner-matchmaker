import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { Marked } from "marked";

/** Renders the joint blog draft (docs/blog-post.md, synced by scripts/sync-blog.mjs) at build time. */

function load() {
  const raw = readFileSync(path.join(process.cwd(), "src/content/blog-post.md"), "utf8");
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n/);
  const meta: Record<string, string> = {};
  for (const line of (fm?.[1] ?? "").split("\n")) {
    const m = line.match(/^(\w+):\s*"?(.*?)"?$/);
    if (m) meta[m[1]] = m[2];
  }
  let body = fm ? raw.slice(fm[0].length) : raw;
  body = body.replace(/^\s*# .*\n/, ""); // the page renders the title itself
  // Image paths are relative to docs/ so they render on GitHub; serve them from /blog here.
  body = body.replace(/\]\(\.\.\/web\/public\/blog\//g, "](/blog/");
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      link({ href, tokens }) {
        const ext = /^https?:/.test(href);
        return `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noreferrer"' : ""}>${this.parser.parseInline(tokens)}</a>`;
      },
      image({ href, text }) {
        return `<figure><img src="${esc(href)}" alt="${esc(text)}" loading="lazy" /><figcaption>${esc(text)}</figcaption></figure>`;
      },
      codespan({ text }) {
        // `[LIKE THIS]` marks a placeholder to fill before publishing
        return /^\[[A-Z][^\]]*\]$/.test(text) ? `<mark class="placeholder">${esc(text)}</mark>` : `<code>${esc(text)}</code>`;
      },
    },
  });
  return { meta, html: marked.parse(body) as string };
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const { meta, html } = load();

export const metadata: Metadata = {
  title: meta.title ?? "Blog",
  description: meta.subtitle,
};

export default function BlogPage() {
  const draft = /draft/i.test(meta.status ?? "");
  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-6 px-4 sm:px-6">
          <Link href="/blog" className="flex shrink-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/qdrant-logo-white.svg" alt="Qdrant" className="h-6 w-auto" />
            <span className="font-mono text-[11px] text-ink-3">× Graftcode</span>
          </Link>
          <nav className="flex flex-1 justify-end gap-5 text-[13.5px] text-ink-2">
            <Link href="/tutorial" className="underline decoration-line-strong underline-offset-4 hover:text-ink">
              Visual tutorial
            </Link>
            <a href="https://github.com/manas95826/partner-matchmaker" target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">
              GitHub
            </a>
          </nav>
        </div>
      </header>

      {draft && (
        <div className="border-b border-orange/40 bg-orange/10">
          <div className="mx-auto max-w-[760px] px-4 py-2.5 text-[13.5px] text-[#ffc266] sm:px-6">
            <span className="font-semibold">{meta.status}.</span> Highlighted items are placeholders to fill before publishing.
          </div>
        </div>
      )}

      <article className="mx-auto max-w-[760px] px-4 pb-24 pt-14 sm:px-6">
        <div className="font-mono text-[12px] uppercase tracking-[0.12em] text-ink-2">Blog · Qdrant × Graftcode</div>
        <h1 className="mt-4 text-[38px] font-semibold leading-[1.08] tracking-[-1px] sm:text-[52px]">{meta.title}</h1>
        {meta.subtitle && <p className="mt-5 text-[20px] leading-relaxed text-ink-2">{meta.subtitle}</p>}
        {meta.authors && (
          <p className="mt-6 border-b border-line pb-8 text-[14px] text-ink-3">
            By{" "}
            {meta.authors.split(/,\s*/).map((a, i) => (
              <span key={a}>
                {i > 0 && ", "}
                {/^\[.*\]$/.test(a) ? <mark className="placeholder">{a}</mark> : <span className="text-ink-2">{a}</span>}
              </span>
            ))}
          </p>
        )}
        <div className="blog-prose mt-10" dangerouslySetInnerHTML={{ __html: html }} />
      </article>
    </main>
  );
}
