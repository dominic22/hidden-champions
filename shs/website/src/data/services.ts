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
    tagline: "Die Smart-Home-Zentrale",
    accent: "sage",
    highlight: false,
    icon: LuServer,
    intro:
      "Die herstellerübergreifende Plattform für alle, die verschiedene Marken in einer App verknüpfen wollen – ganz ohne teure Hersteller-Zentrale.",
    products: ["Home Assistant (Mini-PC)", "Homey Pro", "Zigbee / Matter"],
    features: [
      {
        icon: LuServer,
        text: "Zentrale auf Basis von Home Assistant oder Homey Pro",
      },
      {
        icon: LuRadioTower,
        text: "Flexible Funkkomponenten: tado° Thermostate, Aqara Sensoren, smarte Steckdosen",
      },
      {
        icon: LuAppWindow,
        text: "Herstellerübergreifend in einer App vereint",
      },
      { icon: LuWrench, text: "Einrichtung & Vor-Ort-Integration inklusive" },
    ],
    cta: "Beratung anfragen",
  },
  {
    id: "advanced",
    tier: "02",
    name: "Advanced",
    tagline: "Feste Installation für Ihr Zuhause",
    accent: "butter",
    highlight: true,
    icon: LuPlugZap,
    intro:
      "Die professionelle Lösung für die feste Hausinstallation. Wir übernehmen die fachgerechte Montage, richten das System ein und übergeben es.",
    products: ["Homematic IP", "Shelly Relais"],
    features: [
      { icon: LuBlinds, text: "Wand- & Rollladensteuerung mit Homematic IP" },
      { icon: LuToggleLeft, text: "Unterputz-Rollladenaktoren und Wandtaster" },
      {
        icon: LuCircuitBoard,
        text: "Alternativ Shelly-Relais hinter Bestands-Schaltern",
      },
      {
        icon: LuPlugZap,
        text: "Fachgerechte 230V-Montage durch uns",
      },
    ],
    cta: "Projekt besprechen",
  },
  {
    id: "pro",
    tier: "03",
    name: "Pro",
    tagline: "Feste Verdrahtung per Bus",
    accent: "sky",
    highlight: false,
    icon: LuCable,
    intro:
      "Die feste Gebäudeinstallation über ein Bussystem. Wir planen und verdrahten Loxone oder KNX, nehmen das System in Betrieb und übergeben es.",
    products: ["Loxone", "KNX"],
    features: [
      {
        icon: LuNetwork,
        text: "Feste Bus-Verdrahtung mit Loxone oder KNX",
      },
      {
        icon: LuBlinds,
        text: "Licht, Rollläden, Heizung und Szenen über den Bus",
      },
      { icon: LuServer, text: "Lokaler Betrieb ohne Cloud-Zwang" },
      {
        icon: LuCable,
        text: "Planung, Verdrahtung und Inbetriebnahme durch uns",
      },
    ],
    cta: "Projekt besprechen",
  },
];
