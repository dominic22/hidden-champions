import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, MapPin, User } from "lucide-react";

import {
  DetailShell,
  entityLinkClassName,
} from "@/components/detail-shell";
import {
  formatAssetCategory,
  formatCitizenshipFlags,
  formatLocation,
  formatNetWorth,
} from "@/components/format";
import { IconChip } from "@/components/icon-chip";
import { assetCategoryIcon, DynamicIcon } from "@/components/icons";
import { SourcesList } from "@/components/sources-list";
import { getAsset } from "@/lib/data";

type AssetPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AssetPage({ params }: AssetPageProps) {
  const { id } = await params;
  const asset = await getAsset(id);
  if (!asset) notFound();

  const detailEntries = Object.entries(asset.details ?? {}).filter(
    ([, value]) => value != null && value !== "",
  );

  const categoryIcon = assetCategoryIcon(asset.category);
  const locationText = formatLocation(asset.location);
  const locationCodes = [asset.location?.country].filter(
    (code): code is string => Boolean(code),
  );

  return (
    <DetailShell
      backHref={`/people/${asset.ownerPersonId}`}
      backLabel={asset.ownerName ?? "Back to owner"}
    >
      <p className="font-display text-sm font-medium tracking-[0.2em] text-[var(--hc-gold)] uppercase">
        Asset
      </p>
      <div className="mt-3 flex items-center gap-5">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--hc-mist)] ring-1 ring-[var(--hc-ink)]/10 sm:size-20">
          <DynamicIcon icon={categoryIcon} className="size-8 text-[var(--hc-gold)]" />
        </span>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--hc-ink)] sm:text-5xl">
          {asset.name}
        </h1>
      </div>

      <dl className="mt-12 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <DynamicIcon icon={categoryIcon} className="size-4 text-[var(--hc-gold)]" />
            Category
          </dt>
          <dd className="mt-3">
            <IconChip
              icon={categoryIcon}
              label={formatAssetCategory(asset.category)}
              size="md"
            />
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <Banknote className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Estimated value
          </dt>
          <dd className="mt-2 font-display text-2xl font-semibold tabular-nums text-[var(--hc-ink)]">
            {formatNetWorth(asset.estimatedValueUsd)}
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <MapPin className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Location
          </dt>
          <dd className="mt-2 flex flex-wrap items-center gap-x-2 text-lg text-[var(--hc-ink)]">
            {locationText}
            {locationText !== "—" && locationCodes.length > 0 ? (
              <span
                className="text-base leading-none"
                title={locationCodes.join(", ")}
              >
                {formatCitizenshipFlags(locationCodes)}
              </span>
            ) : null}
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5">
          <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
            <User className="size-4 text-[var(--hc-gold)]" aria-hidden />
            Owner
          </dt>
          <dd className="mt-2 text-lg">
            <Link
              href={`/people/${asset.ownerPersonId}`}
              className={entityLinkClassName()}
            >
              {asset.ownerName ?? asset.ownerPersonId}
            </Link>
          </dd>
        </div>
      </dl>

      {asset.notes ? (
        <p className="mt-10 text-lg leading-relaxed text-[var(--hc-muted)]">
          {asset.notes}
        </p>
      ) : null}

      {detailEntries.length > 0 ? (
        <dl className="mt-10 grid gap-6 sm:grid-cols-2">
          {detailEntries.map(([key, value]) => (
            <div key={key}>
              <dt className="text-xs font-medium tracking-wide text-[var(--hc-muted)] uppercase">
                {key.replaceAll(/([A-Z])/g, " $1").trim()}
              </dt>
              <dd className="mt-2 text-lg text-[var(--hc-ink)]">
                {String(value)}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <SourcesList sources={asset.sources} />
    </DetailShell>
  );
}
