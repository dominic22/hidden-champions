import { Table } from "@heroui/react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, MapPin, Users } from "lucide-react";

import { Avatar } from "@/components/avatar";
import {
  DetailSection,
  DetailShell,
  entityLinkClassName,
} from "@/components/detail-shell";
import {
  formatAssetCategory,
  formatCitizenshipFlags,
  formatHoldingRole,
  formatNetWorth,
  formatPercent,
  formatRank,
  formatRelationshipType,
  formatStakeType,
  formatWealthSource,
} from "@/components/format";
import { IconChip } from "@/components/icon-chip";
import {
  assetCategoryIcon,
  DynamicIcon,
  relationshipTypeIcon,
  SECTION_ICONS,
  wealthSourceIcon,
} from "@/components/icons";import { SourcesList } from "@/components/sources-list";
import { getChampion } from "@/lib/data";

type PersonPageProps = {
  params: Promise<{ id: string }>;
};

export default async function PersonPage({ params }: PersonPageProps) {
  const { id } = await params;
  const champion = await getChampion(id);
  if (!champion) notFound();

  const { person, latest, netWorth, assets, holdings, relationships } =
    champion;

  const wealthIcon = wealthSourceIcon(person.primaryWealthSource);

  return (
    <DetailShell backHref="/#directory" backLabel="Back to roster">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-center">
        <Avatar
          seed={person.id}
          className="size-24 shrink-0 rounded-3xl bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10 sm:size-28"
        />
        <div className="min-w-0">
          <p className="font-display text-sm font-medium tracking-[0.2em] text-[var(--hc-gold)] uppercase">
            {formatRank(latest?.rank)} · {person.status}
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[var(--hc-ink)] sm:text-5xl">
            {person.name.full}
          </h1>
        </div>
      </div>
      {person.summary ? (
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--hc-muted)]">
          {person.summary}
        </p>
      ) : null}

      <dl className="mt-12 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <Banknote className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Net worth
          </dt>
          <dd className="mt-2 font-display text-3xl font-semibold tabular-nums text-[var(--hc-ink)]">
            {formatNetWorth(latest?.netWorthUsd)}
          </dd>
          {latest?.asOf ? (
            <p className="mt-1 text-sm text-[var(--hc-muted)]">
              As of {latest.asOf}
            </p>
          ) : null}
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <DynamicIcon
              icon={wealthIcon}
              className="size-4 text-[var(--hc-gold)]"
            />
            Primary wealth source
          </dt>
          <dd className="mt-3">
            <IconChip
              icon={wealthIcon}
              label={formatWealthSource(person.primaryWealthSource)}
              size="md"
            />
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <Users className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Citizenship
          </dt>
          <dd
            className="mt-3 text-2xl leading-none"
            title={person.citizenship.join(", ")}
          >
            {formatCitizenshipFlags(person.citizenship)}
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <MapPin className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Residence
          </dt>
          <dd
            className="mt-3 text-2xl leading-none"
            title={person.residenceCountries.join(", ")}
          >
            {formatCitizenshipFlags(person.residenceCountries)}
          </dd>
        </div>
      </dl>

      {netWorth.length > 1 ? (
        <DetailSection title="Net worth history" icon={SECTION_ICONS.netWorth}>
          <Table>
            <Table.ScrollContainer>
              <Table.Content aria-label="Net worth history">
                <Table.Header>
                  <Table.Column isRowHeader>As of</Table.Column>
                  <Table.Column>Net worth</Table.Column>
                  <Table.Column>Rank</Table.Column>
                </Table.Header>
                <Table.Body>
                  {netWorth.map((snapshot) => (
                    <Table.Row key={snapshot.id} id={snapshot.id}>
                      <Table.Cell className="tabular-nums">
                        {snapshot.asOf}
                      </Table.Cell>
                      <Table.Cell className="tabular-nums font-medium">
                        {formatNetWorth(snapshot.netWorthUsd)}
                      </Table.Cell>
                      <Table.Cell className="tabular-nums text-[var(--hc-muted)]">
                        {formatRank(snapshot.rank)}
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        </DetailSection>
      ) : null}

      {assets.length > 0 ? (
        <DetailSection title="Assets" icon={SECTION_ICONS.assets}>
          <Table>
            <Table.ScrollContainer>
              <Table.Content aria-label="Assets">
                <Table.Header>
                  <Table.Column isRowHeader>Name</Table.Column>
                  <Table.Column>Category</Table.Column>
                  <Table.Column>Est. value</Table.Column>
                </Table.Header>
                <Table.Body>
                  {assets.map((asset) => {
                    const categoryIcon = assetCategoryIcon(asset.category);
                    return (
                      <Table.Row key={asset.id} id={asset.id}>
                        <Table.Cell>
                          <div className="flex items-center gap-3">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--hc-mist)]">
                              <DynamicIcon
                                icon={categoryIcon}
                                className="size-4 text-[var(--hc-gold)]"
                              />
                            </span>
                            <Link
                              href={`/assets/${asset.id}`}
                              className={entityLinkClassName()}
                            >
                              {asset.name}
                            </Link>
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          <IconChip
                            icon={categoryIcon}
                            label={formatAssetCategory(asset.category)}
                          />
                        </Table.Cell>
                        <Table.Cell className="tabular-nums">
                          {formatNetWorth(asset.estimatedValueUsd)}
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        </DetailSection>
      ) : null}

      {holdings.length > 0 ? (
        <DetailSection title="Holdings" icon={SECTION_ICONS.holdings}>
          <Table>
            <Table.ScrollContainer>
              <Table.Content aria-label="Holdings">
                <Table.Header>
                  <Table.Column isRowHeader>Organization</Table.Column>
                  <Table.Column>Stake</Table.Column>
                  <Table.Column>Role</Table.Column>
                  <Table.Column>Ownership</Table.Column>
                </Table.Header>
                <Table.Body>
                  {holdings.map((holding) => (
                    <Table.Row key={holding.id} id={holding.id}>
                      <Table.Cell>
                        <div className="flex items-center gap-3">
                          <Avatar
                            kind="org"
                            seed={holding.organizationId}
                            className="size-8 shrink-0 rounded-lg bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
                          />
                          <div className="flex flex-col gap-1">
                            <Link
                              href={`/organizations/${holding.organizationId}`}
                              className={entityLinkClassName()}
                            >
                              {holding.organizationName ??
                                holding.organizationId}
                            </Link>
                            <Link
                              href={`/holdings/${holding.id}`}
                              className="text-sm text-[var(--hc-muted)] underline-offset-2 hover:underline"
                            >
                              View holding
                            </Link>
                          </div>
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        {formatStakeType(holding.stakeType)}
                      </Table.Cell>
                      <Table.Cell>
                        {formatHoldingRole(holding.role)}
                      </Table.Cell>
                      <Table.Cell className="tabular-nums">
                        {formatPercent(holding.ownershipPercent)}
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        </DetailSection>
      ) : null}

      {relationships.length > 0 ? (
        <DetailSection
          title="Relationships"
          icon={SECTION_ICONS.relationships}
        >
          <Table>
            <Table.ScrollContainer>
              <Table.Content aria-label="Relationships">
                <Table.Header>
                  <Table.Column isRowHeader>Type</Table.Column>
                  <Table.Column>From</Table.Column>
                  <Table.Column>To</Table.Column>
                </Table.Header>
                <Table.Body>
                  {relationships.map((relationship) => {
                    const relationshipIcon = relationshipTypeIcon(
                      relationship.type,
                    );
                    return (
                      <Table.Row key={relationship.id} id={relationship.id}>
                        <Table.Cell>
                          <div className="flex items-center gap-2.5">
                            <DynamicIcon
                              icon={relationshipIcon}
                              className="size-4 shrink-0 text-[var(--hc-gold)]"
                            />
                            <Link
                              href={`/relationships/${relationship.id}`}
                              className={entityLinkClassName()}
                            >
                              {formatRelationshipType(relationship.type)}
                            </Link>
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex items-center gap-2.5">
                            {relationship.from.kind === "person" ? (
                              <Avatar
                                seed={relationship.from.id}
                                className="size-7 shrink-0 rounded-full bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
                              />
                            ) : null}
                            <Link
                              href={relationship.fromHref}
                              className={entityLinkClassName()}
                            >
                              {relationship.fromLabel}
                            </Link>
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex items-center gap-2.5">
                            {relationship.to.kind === "person" ? (
                              <Avatar
                                seed={relationship.to.id}
                                className="size-7 shrink-0 rounded-full bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
                              />
                            ) : null}
                            <Link
                              href={relationship.toHref}
                              className={entityLinkClassName()}
                            >
                              {relationship.toLabel}
                            </Link>
                          </div>
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        </DetailSection>
      ) : null}

      <SourcesList sources={person.sources} />
    </DetailShell>
  );
}
