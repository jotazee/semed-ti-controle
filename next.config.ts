import type { NextConfig } from "next";

const emDesenvolvimento = process.env.NODE_ENV === "development";
/** Nas prévias da Vercel, libera a barra de comentários da Vercel (vercel.live). */
const emPrevia = process.env.VERCEL_ENV === "preview";

/** Endereço do Supabase, o único servidor externo com que o navegador conversa. */
function origemSupabase(): string[] {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return [];
  try {
    const { host } = new URL(url);
    return [`https://${host}`, `wss://${host}`];
  } catch {
    return [];
  }
}

/**
 * Política de conteúdo (CSP). Sem nonce, porque a página é gerada de forma estática
 * (guia "Content Security Policy" do Next.js, seção "Without Nonces"). O BotID usa
 * caminhos do próprio site, então 'self' basta para ele.
 */
const politicaConteudo = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${emDesenvolvimento ? " 'unsafe-eval'" : ""}${emPrevia ? " https://vercel.live" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data:${emPrevia ? " https://vercel.live https://vercel.com" : ""}`,
  "font-src 'self' data:",
  `connect-src 'self' ${origemSupabase().join(" ")}${emPrevia ? " https://vercel.live wss://ws-us3.pusher.com" : ""}`,
  "worker-src 'self' blob:",
  `frame-src 'self'${emPrevia ? " https://vercel.live" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(emDesenvolvimento ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const cabecalhosSeguranca = [
  { key: "Content-Security-Policy", value: politicaConteudo },
  // Só HTTPS por 2 anos, inclusive em subdomínios.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // Outros sites não podem abrir o sistema dentro de uma moldura (clickjacking).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // O sistema não usa câmera, microfone, localização nem pagamentos.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // Memoriza componentes e cálculos automaticamente, evitando renderizações desnecessárias.
  reactCompiler: true,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: cabecalhosSeguranca },
      // Respostas das rotas de API nunca ficam guardadas em cache.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
