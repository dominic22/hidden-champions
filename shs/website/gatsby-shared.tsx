import React from "react";
import { HeroUIProvider } from "@heroui/react";
import type { GatsbySSR } from "gatsby";
import "./src/styles/global.css";

export const wrapRootElement: GatsbySSR["wrapRootElement"] = ({ element }) => {
  return <HeroUIProvider>{element}</HeroUIProvider>;
};
