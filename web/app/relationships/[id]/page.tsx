import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarRange, Link2 } from "lucide-react";

import { Avatar } from "@/components/avatar";
import {
  DetailShell,
  entityLinkClassName,
} from "@/components/detail-shell";
import { formatRelationshipType } from "@/components/format";
import { IconChip } from "@/components/icon-chip";
import { DynamicIcon, relationshipTypeIcon } from "@/components/icons";
import { SourcesList } from "@/components/sources-list";
import { getRelationship } from "@/lib/data";

type RelationshipPageProps = {
  params: Promise<{ id: string }>;
};

export default async function RelationshipPage({
  params,
}: RelationshipPageProps) {
  const { id } = await params;
  const relationship = await getRelationship(id);
  if (!relationship) notFound();

  const personSide =
    relationship.from.kind === "person"
      ? relationship.from
      : relationship.to.kind === "person"
        ? relationship.to
        : null;
  const backHref = personSide
    ? `/people/${personSide.id}`
    : relationship.fromHref;
  const backLabel =
    personSide != null
      ? relationship.from.kind === "person"
        ? relationship.fromLabel
        : relationship.toLabel
      : "Back";

  const relationshipIcon = relationshipTypeIcon(relationship.type);
  const typeLabel = formatRelationshipType(relationship.type);

  return (
    <DetailShell backHref={backHref} backLabel={`Back to ${backLabel}`}>
      <p className="font-display text-sm font-medium tracking-[0.2em] text-[var(--hc-gold)] uppercase">
        Relationship
      </p>
      <div className="mt-3 flex items-center gap-5">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--hc-mist)] ring-1 ring-[var(--hc-ink)]/10 sm:size-20">
          <DynamicIcon
            icon={relationshipIcon}
            className="size-8 text-[var(--hc-gold)]"
          />
        </span>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--hc-ink)] sm:text-5xl">
          {typeLabel}
        </h1>
      </div>
      {relationship.notes ? (
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--hc-muted)]">
          {relationship.notes}
        </p>
      ) : null}

      <dl className="mt-12 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <Link2 className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Type
          </dt>
          <dd className="mt-3">
            <IconChip icon={relationshipIcon} label={typeLabel} size="md" />
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <CalendarRange className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Period
          </dt>
          <dd className="mt-2 font-display text-2xl font-semibold tabular-nums text-[var(--hc-ink)]">
            {[relationship.since, relationship.until]
              .filter(Boolean)
              .join(" → ") || "—"}
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            From
          </dt>
          <dd className="mt-2 flex items-center gap-3 text-lg">
            {relationship.from.kind === "person" ? (
              <Avatar
                seed={relationship.from.id}
                className="size-9 shrink-0 rounded-full bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
              />
            ) : null}
            <Link href={relationship.fromHref} className={entityLinkClassName()}>
              {relationship.fromLabel}
            </Link>
            <span className="text-sm text-[var(--hc-muted)]">
              ({relationship.from.kind})
            </span>
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            To
          </dt>
          <dd className="mt-2 flex items-center gap-3 text-lg">
            {relationship.to.kind === "person" ? (
              <Avatar
                seed={relationship.to.id}
                className="size-9 shrink-0 rounded-full bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
              />
            ) : null}
            <Link href={relationship.toHref} className={entityLinkClassName()}>
              {relationship.toLabel}
            </Link>
            <span className="text-sm text-[var(--hc-muted)]">
              ({relationship.to.kind})
            </span>
          </dd>
        </div>
      </dl>

      <SourcesList sources={relationship.sources} />
    </DetailShell>
  );
}
