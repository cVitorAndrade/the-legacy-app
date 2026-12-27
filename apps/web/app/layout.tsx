import "@repo/ui/styles.css";
import "./globals.css";
import type { Metadata } from "next";

import { Space_Grotesk, Manrope } from "next/font/google";
import { AuthProvider } from "../providers/auth-provider";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: {
    default: "THE LEGACY — Gestão de Federações de PES 6",
    template: "%s | THE LEGACY",
  },
  description:
    "Plataforma de gestão de federações, temporadas, draft, leilões, elenco e finanças de PES 6.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${spaceGrotesk.variable} ${manrope.variable} dark`}
      suppressHydrationWarning
    >
      <body className="font-sans bg-background text-foreground antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
