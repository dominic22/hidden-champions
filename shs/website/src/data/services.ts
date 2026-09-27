import {
  LuServer,
  LuPlugZap,
  LuCable,
  LuRadioTower,
  LuAppWindow,
  LuWrench,
  LuBlinds,
  LuToggleLeft,
  LuCircuitBoard,
  LuNetwork,
  LuCheckCheck,
} from "react-icons/lu";
import type { IconType } from "react-icons";

export type ServiceAccent = "sage" | "butter" | "sky";

export interface ServiceFeature {
  icon: IconType;
  text: string;
}

export interface Service {
  id: string;
  tier: string;
  name: string;
  tagline: string;
  accent: ServiceAccent;
  highlight: boolean;
  icon: IconType;
  intro: string;
  products: string[];
  features: ServiceFeature[];
  cta: string;
}

export const services: Service[] = [
  {
    id: "basic",
    tier: "01",
    name: "Basic",
    tagline: "Funk-Geräte. Eine App. Kein Chaos.",
    accent: "sage",
    highlight: false,
    icon: LuServer,
    intro:
      "Sie haben bereits smarte Geräte oder möchten erste Automationen einrichten – ohne Umbauarbeiten. Alles läuft per Funk und wird von uns in einer zentralen App zusammengeführt.",
    products: ["Home Assistant", "Homey Pro", "Nuki"],
    features: [
      {
        icon: LuRadioTower,
        text: "Heizung automatisch regeln – z. B. nachts kühler, tagsüber warm",
      },
      {
        icon: LuPlugZap,
        text: "Smarte Steckdosen: Geräte nach Zeit oder Verbrauch ein- und ausschalten",
      },
      {
        icon: LuToggleLeft,
        text: "Präsenzmelder: Licht geht an, wenn jemand den Raum betritt – und selbst aus",
      },
      {
        icon: LuAppWindow,
        text: "Smart Lock (z. B. Nuki): Tür per App öffnen, Codes vergeben, Zutritt protokollieren",
      },
      {
        icon: LuAppWindow,
        text: "Alle Geräte verschiedener Marken in einer einzigen App bedienen",
      },
      {
        icon: LuWrench,
        text: "Einrichtung & Inbetriebnahme durch uns – kein Aufwand für Sie",
      },
    ],
    cta: "Beratung anfragen",
  },
  {
    id: "advanced",
    tier: "02",
    name: "Advanced",
    tagline: "Rollläden, Licht & Heizung – fest verbaut.",
    accent: "butter",
    highlight: true,
    icon: LuPlugZap,
    intro:
      "Wir bauen Aktoren fest in die vorhandenen Elektroinstallation ein. Danach lassen sich Rollläden, Licht und Fussbodenheizung automatisch steuern – ganz ohne sichtbare Zusatzgeräte.",
    products: ["Homematic IP", "Shelly"],
    features: [
      {
        icon: LuCheckCheck,
        text: "Beinhaltet alle Funktionen aus dem Basic-Paket",
      },
      {
        icon: LuBlinds,
        text: "Rollläden fahren automatisch – z. B. bei Sonne, Regen oder zur eingestellten Uhrzeit",
      },
      {
        icon: LuToggleLeft,
        text: "Bestehende Lichtschalter bleiben erhalten und werden zusätzlich smart",
      },
      {
        icon: LuCircuitBoard,
        text: 'Szenen einrichten: z. B. "Guten Morgen" schaltet Licht und Heizung auf einmal',
      },
      {
        icon: LuPlugZap,
        text: "Fachgerechter Einbau durch uns – kein Elektriker extra nötig",
      },
    ],
    cta: "Projekt besprechen",
  },
  {
    id: "pro",
    tier: "03",
    name: "Pro",
    tagline: "Gewerbliche Automation für Betriebe.",
    accent: "sky",
    highlight: false,
    icon: LuCable,
    intro:
      "Für kleine Gewerbebetriebe – Bar, Bäckerei, Café oder Büro: Wir verdrahten und automatisieren Beleuchtung, Zugang, Heizung und Sicherheit in einem durchgängigen System.",
    products: ["Homematic IP", "Shelly"],
    features: [
      {
        icon: LuCheckCheck,
        text: "Beinhaltet alle Funktionen aus Basic & Advanced",
      },
      {
        icon: LuNetwork,
        text: "Beleuchtung nach Öffnungszeiten automatisch ein- und ausschalten",
      },
      {
        icon: LuBlinds,
        text: "Zugangskontrolle, Alarmanlage und Rollläden zentral gesteuert",
      },
      {
        icon: LuServer,
        text: "Läuft lokal – kein Internet nötig, keine monatlichen Abogebühren",
      },
      {
        icon: LuCable,
        text: "Planung, Verdrahtung und Inbetriebnahme komplett durch uns",
      },
    ],
    cta: "Projekt besprechen",
  },
];
