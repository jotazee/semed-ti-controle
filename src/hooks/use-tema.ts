import { useEffect, useState } from "react";
import { themeStorageKey } from "@/lib/controle-ti/constantes";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { Notificar } from "@/lib/controle-ti/sessao";

export function useTema(setErro: Notificar) {
  const [temaEscuro, setTemaEscuro] = useState(false);

  useEffect(() => {
    let temaSalvo = "light";
    let erroTema = "";
    try {
      temaSalvo = localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light";
    } catch (storageError) {
      erroTema = mensagemErro(storageError, "Não foi possível carregar a preferência de tema.");
    }
    document.documentElement.dataset.theme = temaSalvo;
    const timeout = window.setTimeout(() => {
      setTemaEscuro(temaSalvo === "dark");
      if (erroTema) setErro(erroTema);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [setErro]);

  function alternarTema() {
    const tema = temaEscuro ? "light" : "dark";
    document.documentElement.dataset.theme = tema;
    setTemaEscuro(tema === "dark");
    try {
      localStorage.setItem(themeStorageKey, tema);
    } catch (storageError) {
      setErro(mensagemErro(storageError, "Não foi possível salvar a preferência de tema."));
    }
  }

  return { temaEscuro, alternarTema };
}
