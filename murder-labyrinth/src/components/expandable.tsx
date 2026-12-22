"use client";

import type { ReactNode } from "react";

interface ExpandableProps {
  label: string;
  children: ReactNode;
  /** Extra classes for the <details> wrapper. */
  className?: string;
}

/**
 * The Murdoku pattern: the key fact is always visible and scannable — the
 * atmospheric prose (testimony, discovery report, profile) sits one click
 * away and is never required reading.
 */
export function Expandable({ label, children, className = "" }: ExpandableProps) {
  return (
    <details className={`group/expandable ${className}`}>
      <summary className="cursor-pointer list-none text-[11px] uppercase tracking-widest text-muted transition-colors hover:text-gold [&::-webkit-details-marker]:hidden">
        <span className="mr-1 inline-block transition-transform group-open/expandable:rotate-90">
          ▸
        </span>
        {label}
      </summary>
      <div className="mt-1.5">{children}</div>
    </details>
  );
}
