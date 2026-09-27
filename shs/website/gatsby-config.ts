import type { GatsbyConfig } from "gatsby";

const config: GatsbyConfig = {
  siteMetadata: {
    title: "SHS – Smart Home Services",
    description:
      "Smart-Home-Beratung und Vor-Ort-Integration. Wir helfen bei der Produktauswahl und richten Ihr smartes Zuhause ein – von der Funk-Zentrale bis zur festen Bus-Verdrahtung mit Loxone oder KNX.",
    siteUrl: "https://www.shs-smarthome.de",
    lang: "de",
  },
  plugins: ["gatsby-plugin-postcss"],
};

export default config;
