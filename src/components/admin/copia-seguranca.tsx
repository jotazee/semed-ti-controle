"use client";

import { FileJson, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import { gerarXlsx } from "@/lib/planilha-xlsx";
import type { Aba, ValorCelula } from "@/lib/planilha-xlsx";
import { exportarCopiaSegurancaTI } from "@/services/supabase";

type CopiaSegurancaProps = {
  sessao: SessaoTI;
  setMensagem: Notificar;
  setErro: Notificar;
};

/** Nome de cada tabela na planilha, na ordem das abas. */
const nomesTabelas: [chave: string, nome: string][] = [
  ["cartuchos", "Produtos"],
  ["codigos_vinculados", "Códigos vinculados"],
  ["entradas_cartucho", "Entradas"],
  ["ajustes_cartuchos", "Correções de estoque"],
  ["saidas", "Distribuições"],
  ["pcs_escolas", "Manutenção - escolas"],
  ["pcs_sede", "Manutenção - sede"],
  ["catalogo_produtos", "Catálogo"],
  ["unidades_escolares", "Unidades escolares"],
  ["fechamentos_mensais_toner", "Fechamentos mensais"],
  ["usuarios_ti", "Usuários"],
  ["solicitacoes_acesso_ti", "Solicitações de acesso"],
  ["atividades_ti", "Registro de atividades"],
];

function paraCelula(valor: unknown): ValorCelula {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" || typeof valor === "number" || typeof valor === "boolean") return valor;
  return JSON.stringify(valor);
}

function linhasDe(valor: unknown): Record<string, unknown>[] {
  return Array.isArray(valor) ? valor.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null) : [];
}

/** Aba com as colunas de todas as linhas (a primeira linha que trouxer a coluna define a ordem). */
function abaDaTabela(nome: string, linhas: Record<string, unknown>[]): Aba {
  const colunas: string[] = [];
  for (const linha of linhas) {
    for (const coluna of Object.keys(linha)) if (!colunas.includes(coluna)) colunas.push(coluna);
  }
  return {
    nome,
    cabecalho: colunas.length ? colunas : ["(sem registros)"],
    linhas: linhas.map((linha) => colunas.map((coluna) => paraCelula(linha[coluna]))),
  };
}

function dataDoArquivo(geradaEm: unknown): string {
  const data = typeof geradaEm === "string" ? new Date(geradaEm) : new Date();
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(data);
}

function baixar(blob: Blob, nomeArquivo: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Administração: baixar todos os dados do sistema (planilha para consulta e JSON completo). */
export function CopiaSeguranca({ sessao, setMensagem, setErro }: CopiaSegurancaProps) {
  const [baixando, setBaixando] = useState<"xlsx" | "json" | null>(null);

  async function baixarCopia(formato: "xlsx" | "json") {
    const client = sessao.client;
    if (!client || sessao.perfil?.papel !== "admin") {
      setErro("Somente uma conta administradora pode baixar a cópia de segurança.");
      return;
    }
    setBaixando(formato);
    setErro("");
    try {
      const copia = await exportarCopiaSegurancaTI(client);
      const data = dataDoArquivo(copia.gerada_em);
      if (formato === "json") {
        baixar(new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" }), `copia-seguranca-ti-${data}.json`);
      } else {
        const resumo: Aba = {
          nome: "Resumo",
          cabecalho: ["Conteúdo", "Registros"],
          linhas: [
            ["Cópia gerada em", typeof copia.gerada_em === "string" ? new Date(copia.gerada_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : ""],
            ...nomesTabelas.map(([chave, nome]): ValorCelula[] => [nome, linhasDe(copia[chave]).length]),
          ],
        };
        const abas = [resumo, ...nomesTabelas.map(([chave, nome]) => abaDaTabela(nome, linhasDe(copia[chave])))];
        baixar(gerarXlsx(abas), `copia-seguranca-ti-${data}.xlsx`);
      }
      setMensagem("Cópia de segurança baixada. Guarde o arquivo num lugar seguro, fora deste computador.");
    } catch (requestError) {
      setErro(mensagemErro(requestError, "Não foi possível gerar a cópia de segurança."));
    } finally {
      setBaixando(null);
    }
  }

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Acesso administrativo</span>
          <h2>Cópia de segurança</h2>
        </div>
      </div>
      <p className="admin-help">
        Baixa todos os dados do sistema: produtos, entradas, distribuições, correções, manutenção, catálogo, unidades,
        usuários, solicitações e o registro de atividades. O plano gratuito do Supabase não guarda cópias que possam ser
        baixadas, então vale fazer isto <b>toda semana</b> e guardar o arquivo fora deste computador (num drive da Prefeitura,
        por exemplo). O arquivo tem dados pessoais da equipe: não envie para quem não precisa. Cada download fica no registro
        de atividades.
      </p>
      <div className="copia-seguranca-acoes">
        <button className="button success" type="button" disabled={baixando !== null} onClick={() => void baixarCopia("xlsx")}>
          <FileSpreadsheet size={16} />{baixando === "xlsx" ? "Gerando..." : "Baixar planilha (Excel)"}
        </button>
        <button className="button secondary" type="button" disabled={baixando !== null} onClick={() => void baixarCopia("json")}>
          <FileJson size={16} />{baixando === "json" ? "Gerando..." : "Baixar arquivo completo (JSON)"}
        </button>
      </div>
      <p className="admin-help copia-seguranca-nota">
        A <b>planilha</b> abre no Excel, com uma aba para cada parte do sistema, e serve para consulta. O <b>arquivo completo</b>{" "}
        guarda tudo exatamente como está no banco e é o que se usa para restaurar os dados, se um dia for preciso.
      </p>
    </div>
  );
}
