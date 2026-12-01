import { Table } from "@heroui/react";
import { ExternalLink, MapPin } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar } from "@/components/avatar";
import {
  DetailSection,
  DetailShell,
  entityLinkClassName,
} from "@/components/detail-shell";
import {
  formatCitizenshipFlags,
  formatHoldingRole,
  formatOrganizationType,
  formatPercent,
  formatRelationshipType,
  formatStakeType,
} from "@/components/format";
import { IconChip } from "@/components/icon-chip";
import {
  DynamicIcon,
  organizationTypeIcon,
  relationshipTypeIcon,
  SECTION_ICONS,
} from "@/components/icons";
import { SourcesList } from "@/components/sources-list";
import { organizationMonogram } from "@/lib/avatars";
import { getOrganization } from "@/lib/data";

type OrganizationPageProps = {
  params: Promise<{ id: string }>;
};

export default async function OrganizationPage({
  params,
}: OrganizationPageProps) {
  const { id } = await params;
  const organization = await getOrganization(id);
  if (!organization) notFound();

  const backHolding = organization.holdings[0];
  const backHref = backHolding
    ? `/people/${backHolding.personId}`
    : "/#directory";
  const backLabel = backHolding?.personName
    ? `Back to ${backHolding.personName}`
    : "Back to roster";

  const orgTypeIcon = organizationTypeIcon(organization.type);
  const monogram = organizationMonogram(organization.name);

  return (
    <DetailShell backHref={backHref} backLabel={backLabel}>
      <div className="flex flex-col gap-8 sm:flex-row sm:items-center">
        <Avatar
          kind="org"
          seed={organization.id}
          monogram={monogram}
          className="size-20 shrink-0 rounded-2xl bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10 sm:size-24"
        />
        <div className="min-w-0">
          <p className="font-display text-sm font-medium tracking-[0.2em] text-[var(--hc-gold)] uppercase">
            Organization
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[var(--hc-ink)] sm:text-5xl">
            {organization.name}
          </h1>
        </div>
      </div>
      {organization.summary ? (
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--hc-muted)]">
          {organization.summary}
        </p>
      ) : null}

      <dl className="mt-12 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <DynamicIcon
              icon={orgTypeIcon}
              className="size-4 text-[var(--hc-gold)]"
            />
            Type
          </dt>
          <dd className="mt-3">
            <IconChip
              icon={orgTypeIcon}
              label={formatOrganizationType(organization.type)}
              size="md"
            />
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <MapPin className="size-4 text-[var(--hc-gold)]" aria-hidden />
            HQ / tax
          </dt>
          <dd
            className="mt-3 text-2xl leading-none"
            title={
              [organization.hqCountry, organization.taxDomicile]
                .filter(Boolean)
                .join(", ") || undefined
            }
          >
            {formatCitizenshipFlags(
              [organization.hqCountry, organization.taxDomicile].filter(
                (code): code is string => Boolean(code),
              ),
            )}
          </dd>
        </div>
        {organization.website ? (
          <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5 sm:col-span-2">
            <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
              <ExternalLink
                className="size-4 text-[var(--hc-gold)]"
                aria-hidden
              />
              Website
            </dt>
            <dd className="mt-3">
              <a
                href={organization.website}
                target="_blank"
                rel="noopener noreferrer"
                className={entityLinkClassName()}
              >
                {organization.website}
              </a>
            </dd>
          </div>
        ) : null}
      </dl>

      {organization.holdings.length > 0 ? (
        <DetailSection title="Holdings" icon={SECTION_ICONS.holdings}>
          <Table>
            <Table.ScrollContainer>
              <Table.Content aria-label="Organization holdings">
                <Table.Header>
                  <Table.Column isRowHeader>Person</Table.Column>
                  <Table.Column>Stake</Table.Column>
                  <Table.Column>Role</Table.Column>
                  <Table.Column>Ownership</Table.Column>
                </Table.Header>
                <Table.Body>
                  {organization.holdings.map((holding) => (
                    <Table.Row key={holding.id} id={holding.id}>
                      <Table.Cell>
                        <div className="flex items-center gap-3">
                          <Avatar
                            seed={holding.personId}
                            className="size-9 shrink-0 rounded-full bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
                          />
                          <div className="flex flex-col gap-1">
                            <Link
                              href={`/people/${holding.personId}`}
                              className={entityLinkClassName()}
                            >
                              {holding.personName ?? holding.personId}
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

      {organization.relationships.length > 0 ? (
        <DetailSection
          title="Relationships"
          icon={SECTION_ICONS.relationships}
        >
          <Table>
            <Table.ScrollContainer>
              <Table.Content aria-label="Organization relationships">
                <Table.Header>
                  <Table.Column isRowHeader>Type</Table.Column>
                  <Table.Column>From</Table.Column>
                  <Table.Column>To</Table.Column>
                </Table.Header>
                <Table.Body>
                  {organization.relationships.map((relationship) => {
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

      <SourcesList sources={organization.sources} />
    </DetailShell>
  );
}
