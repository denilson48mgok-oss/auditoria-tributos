import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Auditor Tributário de Licitações | Reforma Tributária 2027",
  description:
    "Auditoria tributária de compras públicas e propostas licitatórias sob a EC 132/2023 e LC 214/2025.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
