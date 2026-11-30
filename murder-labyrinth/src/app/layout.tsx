import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";

import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mordlabyrinth — Der letzte Sturm",
  description:
    "Ein Labyrinth aus Entscheidungen, das zum Mörder führt. Zwölf Gesichter, drei Nächte, ein Fall — spielbar, wenn du willst, besprechbar, wie du willst.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="de"
      className={`${bricolage.variable} ${figtree.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-night text-cream">
        {children}
      </body>
    </html>
  );
}
