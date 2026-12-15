import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Typo modulaire",
  description: "Créez une typographie à partir de sept formes dessinées sur une grille.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
