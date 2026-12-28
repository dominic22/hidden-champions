import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Downfall",
  description:
    "Glide down into new worlds. A 3D web game about leaving the sky — paraglider open, worlds below.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-night-sky font-sans text-cloud">
        {children}
      </body>
    </html>
  );
}
