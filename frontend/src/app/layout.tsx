import type { Metadata } from "next";
// A importação agora vem do pacote 'geist' que instalámos
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import "./globals.css";

export const metadata: Metadata = {
  title: "RepoCritic",
  description: "Analisador de repositórios com IA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Mantemos a correção para o erro de hidratação
    <html lang="en" suppressHydrationWarning={true}>
      {/* A classe do GeistSans é aplicada diretamente ao corpo do documento.
        A variável do GeistMono é disponibilizada para que possa usá-la
        em elementos específicos onde queira uma fonte monoespaçada.
      */}
      <body className={`${GeistSans.className} ${GeistMono.variable}`}>
        {children}
      </body>
    </html>
  );
}

