export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="text-xs uppercase tracking-[0.35em] text-muted">Downfall</p>
      <h1 className="text-5xl leading-tight font-semibold sm:text-6xl">
        Fall with style.
      </h1>
      <p className="max-w-md text-base leading-relaxed text-cloud/80">
        A 3D web game: open your paraglider, leave the sky, and glide down
        into the worlds below. The canvas lands in the next step.
      </p>
    </div>
  );
}
