import { buttonVariants } from "@heroui/react";
import { ArrowDown } from "lucide-react";
import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { ChampionsDirectory } from "@/components/champions-directory";
import {
  formatCitizenshipFlags,
  formatNetWorth,
  formatRank,
  formatWealthSource,
} from "@/components/format";
import { IconChip } from "@/components/icon-chip";
import { wealthSourceIcon } from "@/components/icons";
import { getChampions } from "@/lib/data";

const SPOTLIGHT_COUNT = 8;

export default async function Home() {
  const champions = await getChampions();
  const countLabel = champions.length.toLocaleString("en-US");
  const spotlight = champions
    .filter((champion) => champion.rank != null)
    .slice(0, SPOTLIGHT_COUNT);

  return (
    <div className="flex flex-1 flex-col">
      <section className="hc-hero-bg relative flex min-h-[100svh] items-center overflow-hidden text-[var(--hc-mist)]">
        <div className="hc-noise pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-24 sm:px-10">
          <p className="hc-animate-fade font-display text-sm font-medium tracking-[0.28em] text-[var(--hc-gold-soft)] uppercase">
            Curated roster
          </p>
          <h1 className="hc-animate-rise font-display text-5xl leading-[0.95] font-semibold tracking-tight text-white sm:text-7xl md:text-8xl">
            Hidden
            <br />
            Champions
          </h1>
          <p className="hc-animate-rise-delay max-w-xl text-lg leading-relaxed text-[var(--hc-mist)]/85 sm:text-xl">
            A living index of {countLabel} billionaires — their wealth, origins,
            and the quiet power behind global capital.
          </p>
          <div className="hc-animate-rise-delay-2">
            <Link
              href="#directory"
              className={buttonVariants({
                variant: "primary",
                size: "lg",
                className:
                  "bg-[var(--hc-gold)] text-[var(--hc-ink)] hover:bg-[var(--hc-gold-soft)]",
              })}
            >
              Browse the roster
              <ArrowDown className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {spotlight.length > 0 ? (
        <section
          id="spotlight"
          className="mx-auto w-full max-w-6xl scroll-mt-8 px-6 pt-16 sm:px-10 sm:pt-24"
        >
          <div className="mb-10 max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--hc-ink)] sm:text-4xl">
              In the spotlight
            </h2>
            <p className="mt-3 text-[var(--hc-muted)]">
              The highest-ranked champions in the current index.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {spotlight.map((champion) => (
              <Link
                key={champion.id}
                href={`/people/${champion.id}`}
                className="group flex flex-col gap-4 rounded-2xl border border-[var(--hc-ink)]/10 bg-white/70 p-5 transition-all hover:-translate-y-0.5 hover:border-[var(--hc-gold)]/60 hover:shadow-lg hover:shadow-[var(--hc-gold)]/10"
              >
                <div className="flex items-start justify-between gap-2">
                  <Avatar
                    seed={champion.id}
                    className="size-16 rounded-full bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
                  />
                  <span className="rounded-full bg-[var(--hc-mist)] px-2.5 py-1 text-xs font-medium text-[var(--hc-forest)] tabular-nums">
                    {formatRank(champion.rank)}
                  </span>
                </div>
                <div>
                  <p className="font-display text-lg leading-tight font-semibold text-[var(--hc-ink)] transition-colors group-hover:text-[var(--hc-gold)]">
                    {champion.name}
                  </p>
                  <p className="mt-1 font-display text-xl font-semibold text-[var(--hc-forest)] tabular-nums">
                    {formatNetWorth(champion.netWorthUsd)}
                  </p>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <span
                    className="text-base leading-none"
                    title={champion.citizenship.join(", ") || undefined}
                  >
                    {formatCitizenshipFlags(champion.citizenship)}
                  </span>
                  <IconChip
                    icon={wealthSourceIcon(champion.primaryWealthSource)}
                    label={formatWealthSource(champion.primaryWealthSource)}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section
        id="directory"
        className="mx-auto w-full max-w-6xl scroll-mt-8 px-6 py-16 sm:px-10 sm:py-24"
      >
        <div className="mb-10 max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--hc-ink)] sm:text-4xl">
            The roster
          </h2>
          <p className="mt-3 text-[var(--hc-muted)]">
            Search and sort the curated list by rank, net worth, or name.
          </p>
        </div>
        <ChampionsDirectory champions={champions} />
      </section>
    </div>
  );
}
