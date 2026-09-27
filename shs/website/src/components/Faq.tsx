import React from "react";
import { Accordion, AccordionItem, Chip } from "@heroui/react";

const faqs = [
  {
    q: "Brauche ich für den Einstieg einen Elektriker?",
    a: "Nein. Das Basic-Modell mit Home Assistant oder Homey Pro arbeitet per Funk und braucht keine feste Verdrahtung. Sobald Aktoren unter Putz sitzen oder ein Bus verlegt wird, übernehmen wir die Elektroarbeiten selbst.",
  },
  {
    q: "Bin ich an eine bestimmte Marke gebunden?",
    a: "Im Basic-Modell verknüpfen wir verschiedene Marken über Zigbee und Matter in einer App. Im Pro-Modell wählen Sie zwischen Loxone und dem herstellerübergreifenden KNX-Bus.",
  },
  {
    q: "Wann lohnt sich das Pro-Modell?",
    a: "Wenn Licht, Rollläden und Heizung fest verdrahtet werden sollen – im Neubau oder bei einer Sanierung. Wir setzen dafür Loxone oder KNX ein und übernehmen die Verdrahtung selbst.",
  },
  {
    q: "Wer übernimmt die Installation an der 230V-Netzspannung?",
    a: "Wir. Beim Advanced-Modell (Unterputz) und beim Pro-Modell (Loxone oder KNX) montieren und schließen wir selbst an, richten das System ein und übergeben es Ihnen.",
  },
  {
    q: "Läuft mein Smart Home auch ohne Cloud?",
    a: "Ja. Home Assistant, Homey Pro, Loxone und KNX laufen lokal – das ist gut für Datenschutz und Zuverlässigkeit.",
  },
];

export default function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 bg-sand/60 py-20 lg:py-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="text-center">
          <Chip
            variant="flat"
            className="mb-4 bg-white/70 font-medium uppercase tracking-widest text-terracotta-500"
          >
            Häufige Fragen
          </Chip>
          <h2 className="font-serif text-3xl font-semibold text-terracotta-700 text-balance sm:text-4xl">
            Gut zu wissen
          </h2>
        </div>

        <Accordion
          variant="splitted"
          className="mt-12 px-0"
          itemClasses={{
            base: "bg-white/80 shadow-none border border-terracotta-100/70",
            title: "font-serif text-terracotta-700 text-lg",
            content: "text-terracotta-800/80 text-sm leading-relaxed pb-4",
            trigger: "py-4",
          }}
        >
          {faqs.map((faq, index) => (
            <AccordionItem
              key={index}
              aria-label={faq.q}
              title={faq.q}
            >
              {faq.a}
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
