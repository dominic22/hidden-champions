import { BookOpen, ExternalLink } from "lucide-react";

import type { SourceClaim } from "@/lib/data";

type SourcesListProps = {
  sources: SourceClaim[];
  title?: string;
};

export function SourcesList({
  sources,
  title = "Sources",
}: SourcesListProps) {
  if (sources.length === 0) return null;

  return (
    <section className="mt-14 border-t border-[var(--hc-ink)]/10 pt-10">
      <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-[var(--hc-ink)]">
        <BookOpen className="size-5 text-[var(--hc-gold)]" aria-hidden />
        {title}
      </h2>
      <ul className="mt-4 space-y-3">
        {sources.map((source, index) => (
          <li
            key={`${source.source}-${index}`}
            className="flex items-start gap-2 text-[var(--hc-muted)]"
          >
            <ExternalLink
              className="mt-0.5 size-4 shrink-0 text-[var(--hc-gold)]/70"
              aria-hidden
            />
            <span>
              {source.url ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--hc-forest)] underline-offset-4 hover:text-[var(--hc-gold)] hover:underline"
                >
                  {source.source}
                </a>
              ) : (
                <span className="capitalize">{source.source}</span>
              )}
              {source.note ? (
                <span className="text-[var(--hc-muted)]"> — {source.note}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
