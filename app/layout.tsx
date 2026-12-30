import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import MemoriaDaNavegacao from "@/components/MemoriaDaNavegacao";
import TemaDoSistema from "@/components/TemaDoSistema";
import AtualizarAoVoltar from "@/components/AtualizarAoVoltar";
import { FimDoArranque } from "@/components/EcraDeArranque";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RC Gestão",
  description: "RC Gestão",
  appleWebApp: {
    title: "RC Gestão",
    // "default": a hora e a bateria ficam numa faixa própria, legíveis em
    // cima do topo claro (com "black-translucent" ficavam brancas por cima
    // da barra do estúdio).
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  // Ocupa o ecrã todo nos iPhone com entalhe; as margens seguras estão em
  // app/globals.css e nas barras de cima e de baixo.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ede3d1" },
    { media: "(prefers-color-scheme: dark)", color: "#060504" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt"
      // Dois temas prontos em app/globals.css (claro/"vidro" e
      // escuro/"tech") — trocar é só pôr ou tirar "dark" aqui, sem tocar
      // em nenhuma página.
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // O atributo data-arranque é posto pelo script abaixo antes de a
      // página aparecer (ecrã de arranque, components/EcraDeArranque.tsx).
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.setAttribute('data-arranque','')" }} />
      </head>
      <body className="min-h-full flex flex-col">
        <FimDoArranque />
        <MemoriaDaNavegacao />
        <TemaDoSistema />
        <AtualizarAoVoltar />
        {children}
      </body>
    </html>
  );
}
