import { Briefcase, Percent } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar } from "@/components/avatar";
import {
  DetailShell,
  entityLinkClassName,
} from "@/components/detail-shell";
import {
  formatHoldingRole,
  formatPercent,
  formatStakeType,
} from "@/components/format";
import { IconChip } from "@/components/icon-chip";
import { SourcesList } from "@/components/sources-list";
import { organizationMonogram } from "@/lib/avatars";
import { getHolding } from "@/lib/data";

type HoldingPageProps = {
  params: Promise<{ id: string }>;
};

export default async function HoldingPage({ params }: HoldingPageProps) {
  const { id } = await params;
  const holding = await getHolding(id);
  if (!holding) notFound();

  const orgName = holding.organizationName ?? holding.organizationId;
  const monogram = organizationMonogram(orgName);

  return (
    <DetailShell
      backHref={`/people/${holding.personId}`}
      backLabel={holding.personName ?? "Back to person"}
    >
      <p className="font-display text-sm font-medium tracking-[0.2em] text-[var(--hc-gold)] uppercase">
        Holding
      </p>
      <div className="mt-3 flex items-center gap-5">
        <Avatar
          kind="org"
          seed={holding.organizationId}
          monogram={monogram}
          className="size-16 shrink-0 rounded-2xl bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10 sm:size-20"
        />
        <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--hc-ink)] sm:text-5xl">
          {orgName}
        </h1>
      </div>
      <p className="mt-5 flex items-center gap-3 text-lg text-[var(--hc-muted)]">
        <Avatar
          seed={holding.personId}
          className="size-8 shrink-0 rounded-full bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
        />
        Stake held by{" "}
        <Link
          href={`/people/${holding.personId}`}
          className={entityLinkClassName()}
        >
          {holding.personName ?? holding.personId}
        </Link>
      </p>

      <dl className="mt-12 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <Briefcase className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Stake type
          </dt>
          <dd className="mt-3">
            <IconChip
              icon={Briefcase}
              label={formatStakeType(holding.stakeType)}
              size="md"
            />
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <Percent className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Ownership
          </dt>
          <dd className="mt-2 font-display text-2xl font-semibold tabular-nums text-[var(--hc-ink)]">
            {formatPercent(holding.ownershipPercent)}
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            Organization
          </dt>
          <dd className="mt-2 text-lg">
            <Link
              href={`/organizations/${holding.organizationId}`}
              className={entityLinkClassName()}
            >
              {orgName}
            </Link>
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            Role
          </dt>
          <dd className="mt-2 text-lg text-[var(--hc-ink)]">
            {formatHoldingRole(holding.role)}
          </dd>
        </div>
        {holding.asOf ? (
          <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
            <dt className="text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
              As of
            </dt>
            <dd className="mt-2 text-lg tabular-nums text-[var(--hc-ink)]">
              {holding.asOf}
            </dd>
          </div>
        ) : null}
      </dl>

      <SourcesList sources={holding.sources} />
    </DetailShell>
  );
}
