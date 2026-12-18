import type { NextConfig } from "next";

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
};

export default nextConfig;
