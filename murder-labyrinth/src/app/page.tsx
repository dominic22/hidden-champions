import Link from "next/link";

import { theLastStorm } from "@/lib/cases/the-last-storm";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-8 px-4 py-12">
      <header>
        <p className="text-xs uppercase tracking-[0.35em] text-muted">Mordlabyrinth</p>
        <h1 className="mt-2 font-display text-5xl leading-tight sm:text-6xl">
          Ein Labyrinth.
          <br />
          Zwölf Gesichter.
          <br />
          <span className="text-gold">Ein Mörder.</span>
        </h1>
      </header>

      <p className="max-w-xl text-base leading-relaxed text-cream/90">
        Detektivspiel für einen — und Gespräche für alle. Jede Nacht ein Labyrinth aus Orten,
        Zeitfenstern und Zeugen: Wer zuerst den Pförtner verhört, verpasst den Arzt, der bei
        Morgengrauen abreist. Die zwölf Gesichter sind deine Karte. Und am Ende nimmst du
        deine Route mit — als Fingerabdruck zum Vergleichen.
      </p>

      <div className="ml-karte rounded-sm p-5">
        <p className="text-xs uppercase tracking-[0.25em] text-muted">Fall der Woche</p>
        <h2 className="mt-1 font-display text-2xl">{theLastStorm.title}</h2>
        <p className="mt-0.5 text-sm text-muted">
          {theLastStorm.subtitle} · {theLastStorm.place}, {theLastStorm.year}
        </p>
        <p className="mt-3 text-sm leading-relaxed">{theLastStorm.intro[0]}</p>
        <Link
          href="/spiel"
          className="mt-4 inline-block rounded-sm border border-gold bg-gold/10 px-6 py-2.5 font-display text-sm uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-night"
        >
          Spielen
        </Link>
      </div>

      <footer className="grid gap-3 text-xs text-muted sm:grid-cols-3">
        <div>
          <p className="font-display uppercase tracking-widest text-cream">Drei Nächte</p>
          <p className="mt-1 leading-relaxed">
            Jede Nacht vier Zeitfenster. Wer wartet, sammelt Sicherheit — aber die Welt arbeitet
            gegen dich: Alibis glätten sich, Zeugen reisen ab.
          </p>
        </div>
        <div>
          <p className="font-display uppercase tracking-widest text-cream">Täter benennen jederzeit</p>
          <p className="mt-1 leading-relaxed">
            Dünner Beweis, frühe Benennung: ein Wagnis. Wer dreimal falsch liegt, verliert den Fall
            an die Staatsanwaltschaft.
          </p>
        </div>
        <div>
          <p className="font-display uppercase tracking-widest text-cream">Route vergleichen</p>
          <p className="mt-1 leading-relaxed">
            Gleicher Fall, gleiche Wahrheit — und trotzdem zwei völlig verschiedene Erzählungen.
            Kopiere deine Route und leg sie auf den Küchentisch.
          </p>
        </div>
      </footer>

      <p className="text-center text-[10px] text-muted/60">
        Gesichter: DiceBear · „Micah“ von Micah Lanier (CC BY 4.0) — dicebear.com
      </p>
    </div>
  );
}
