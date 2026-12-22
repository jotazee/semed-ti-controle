import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SEMED - Controle do Setor de TI",
  description: "Sistema de controle de cartuchos e computadores da SEMED",
};

// Aplica o tema salvo antes da primeira pintura, para o modo escuro não piscar em branco ao abrir.
// A chave precisa ser a mesma de `themeStorageKey` em src/lib/controle-ti/constantes.ts.
const scriptTema = `try{if(localStorage.getItem("semed_spa_ti_theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
