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
  title: "Hidden Champions",
  description:
    "A curated roster of the world’s billionaires — wealth, sources, and influence.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${figtree.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <footer className="border-t border-[var(--hc-ink)]/10 bg-[var(--hc-mist)]/60">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-6 py-4 text-xs text-[var(--hc-muted)] sm:px-10">
            <span>Avatars by</span>
            <a
              href="https://www.dicebear.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:text-[var(--hc-gold)] hover:underline"
            >
              DiceBear
            </a>
            <span>(CC BY 4.0)</span>
            <span aria-hidden>·</span>
            <span>Icons by</span>
            <a
              href="https://lucide.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:text-[var(--hc-gold)] hover:underline"
            >
              Lucide
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
