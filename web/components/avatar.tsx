export type AvatarKind = "person" | "org";

export function avatarSrc(kind: AvatarKind, seed: string, monogram?: string) {
  const params = monogram ? `?i=${encodeURIComponent(monogram)}` : "";
  return `/avatars/${kind}/${encodeURIComponent(seed)}.svg${params}`;
}

type AvatarProps = {
  seed: string;
  kind?: AvatarKind;
  monogram?: string;
  className?: string;
};

/**
 * Decorative avatar image (the person/org name is always rendered as
 * adjacent text), generated locally with DiceBear — see lib/avatars.ts.
 */
export function Avatar({
  seed,
  kind = "person",
  monogram,
  className,
}: AvatarProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- plain SVG served from our own route; no optimization needed
    <img
      src={avatarSrc(kind, seed, monogram)}
      alt=""
      aria-hidden
      loading="lazy"
      decoding="async"
      className={
        className ??
        "size-10 shrink-0 rounded-full bg-[var(--hc-mist)] object-cover ring-1 ring-[var(--hc-ink)]/10"
      }
    />
  );
}
