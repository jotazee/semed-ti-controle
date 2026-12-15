import { startTransition, useEffect, useState } from "react";

/**
 * Data atual lida só no navegador, depois de montar: com Cache Components, ler `new Date()`
 * durante a renderização de um Client Component quebra a pré-renderização. Devolve null no
 * primeiro render.
 */
export function useHoje(): Date | null {
  const [hoje, setHoje] = useState<Date | null>(null);
  useEffect(() => {
    startTransition(() => setHoje(new Date()));
  }, []);
  return hoje;
}
