import type { ControleData, CorToner, TipoSuprimento } from "@/types/controle-ti";

export const emptyData: ControleData = {
  cartuchos: [],
  entradasCartucho: [],
  ajustes: [],
  saidas: [],
  pcEscolas: [],
  pcSede: [],
};

export const localDataStorageKey = "semed_spa_ti";
export const migrationDismissedKey = "semed_spa_ti_migration_dismissed";
export const themeStorageKey = "semed_spa_ti_theme";

export const tonerModelsPadrao = ["HP4103", "HP42540", "HP52645", "KYOCERA", "OKI4172", "PANTUM", "RICOH"];

export const tiposSuprimento: TipoSuprimento[] = [
  "Toner",
  "Cilindro",
  "Belt",
  "Unidade de fusão",
  "Outro",
];

export const coresToner: CorToner[] = ["Preto", "Ciano", "Magenta", "Amarelo"];

export const unidadesEscolaresPadrao = [
  "E. M. ANTÔNIO RODRIGUES",
  "E. M. ANTÔNIO VAZ",
  "E. M. AURELINO MARTINS",
  "E. M. BARNABÉ MARIANO",
  "E. M. CARLOTA ROCHA",
  "CRECHE M. DONA CHICA",
  "CRECHE M. NAIR FELIX DE ANDRADE LEITE",
  "CRECHE M. PROFESSORA ISABEL",
  "CRECHE M. PROFESSORA SHEILA ATALLA",
  "CRECHE M. TIA FÁTIMA",
  "CRECHE M. TIA MÁRCIA",
  "E. M. DULCE JOTTA",
  "E. M. DULCINDA JOTTA",
  "E. M. ELÍZIO HENRIQUE",
  "E. M. ELÍZIO IGNÁCIO",
  "E. M. FRANCISCO PAES",
  "E. M. GRACINEA RODRIGUES",
  "E. M. JAMILA MOTA",
  "E. M. JARDIM PRIMAVERA",
  "E. M. JOSÉ TEIXEIRA PAULO",
  "E. M. LUIZA TERRA",
  "E. M. Mª DA GLORIA SANTOS DA MOTTA",
  "E. M. MIRIAN ALVES",
  "E. M. PLÍNIO DE ASSIS TAVARES",
  "E. M. PROFª. CAROLINA",
  "E. M. RUBEM ARRUDA",
  "E. M. SÃO FRANCISCO",
  "E. M. VINHATEIRO",
  "E. MZ. ADALGIZA LOBO",
  "E. MZ. CAPITÃO COSTA",
  "E. MZ. ELÍZIO DA COSTA",
  "E. MZ. JOSÉ GUIMARÃES",
  "E. MZ. LUCINDA FRANC.",
  "E. MZ. MANOEL MARTINS",
  "E. MZ. MANOEL MORAES",
  "E. MZ. PAINEIRA",
  "E. MZ. PAULO ROBERTO MARINHO",
  "E. MZ. PEQUIÁ",
  "E. MZ. RETIRO",
  "E. MZ. VIDAL DE NEGREIROS",
  "E.M. FLONETE ALEXANDRINO",
  "E.M. MARIA CELESTE",
  "E.M.QUILOMBOLA ROSA",
  "E.MZ. VITAL BRASIL",
  "EMESPP",
  "SEMED",
];

export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
export const demoBarcode = "TON-000000001";

type ProdutoDemo = [codigo: string, tipo: TipoSuprimento, cor: CorToner | null, modelo: string, impressora: string, estoque: number];

const produtosDemonstracao: ProdutoDemo[] = [
  [demoBarcode, "Toner", "Preto", "HP CE285A", "HP LaserJet P1102w", 6],
  ["7891234500017", "Toner", "Preto", "OKIDATA MC780", "OKIDATA MC780", 3],
  ["7891234500024", "Toner", "Ciano", "OKIDATA MC780", "OKIDATA MC780", 1],
  ["7891234500031", "Toner", "Magenta", "OKIDATA MC780", "OKIDATA MC780", 2],
  ["7891234500048", "Toner", "Amarelo", "OKIDATA MC780", "OKIDATA MC780", 4],
  ["7891234500055", "Toner", "Preto", "KYOCERA TK-1175", "Kyocera M2040dn", 9],
  ["7891234500062", "Toner", "Preto", "RICOH SP 3710", "Ricoh SP 3710SF", 0],
  ["SUP-000000101", "Cilindro", null, "OKIDATA MC780 Preto", "OKIDATA MC780", 2],
  ["SUP-000000102", "Cilindro", null, "KYOCERA DK-1150", "Kyocera M2040dn", 5],
  ["SUP-000000103", "Belt", null, "OKIDATA MC780 Belt", "OKIDATA MC780", 1],
];

/** Dados de exemplo do modo demonstração: existem só na tela e somem ao recarregar. */
export function criarDadosDemonstracao(): ControleData {
  const hoje = new Date();
  const dia = (diasAtras: number, hora: number, minuto: number) => {
    const data = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - diasAtras, hora, minuto);
    return data.toLocaleString("pt-BR");
  };
  const autor = { registradoPor: null, registradoPorEmail: null, registradoPorNome: "Demonstração" };
  const modeloDe = (codigo: string) => produtosDemonstracao.find(([c]) => c === codigo)?.[3] ?? "";

  const entradas: [codigo: string, quantidade: number, entregador: string, diasAtras: number, hora: number][] = [
    ["SUP-000000101", 1, "Jean Derivison", 0, 11],
    ["7891234500055", 5, "Almoxarifado Central", 1, 9],
    [demoBarcode, 4, "Almoxarifado Central", 2, 14],
    ["7891234500017", 2, "Jean Derivison", 4, 10],
  ];
  const saidas: [codigo: string, qtd: number, local: string, destino: string, recebedor: string, diasAtras: number, hora: number][] = [
    ["7891234500017", 1, "Escola", "E. M. DULCE JOTTA", "Maria Aparecida", 0, 10],
    ["7891234500024", 2, "Escola", "E. M. LUIZA TERRA", "Carlos Henrique", 1, 15],
    [demoBarcode, 1, "Sede", "Recursos Humanos", "Ana Paula", 3, 8],
  ];

  return {
    ...emptyData,
    cartuchos: produtosDemonstracao.map(([codigo, tipo, cor, modelo, impressora, estoque]) => ({
      codigo, tipo, cor, modelo, impressora, estoque, ultimaEntrada: dia(2, 14, 0),
    })),
    entradasCartucho: entradas.map(([codigo, quantidade, nomeEntregador, diasAtras, hora], indice) => ({
      ...autor,
      id: `demo-entrada-${indice}`,
      data: dia(diasAtras, hora, 50),
      codigo,
      modelo: modeloDe(codigo),
      impressora: "",
      quantidade,
      nomeEntregador,
    })),
    saidas: saidas.map(([codigo, qtd, localTipo, destino, recebedor, diasAtras, hora], indice) => ({
      ...autor,
      id: `demo-saida-${indice}`,
      data: dia(diasAtras, hora, 20),
      codigo,
      modelo: modeloDe(codigo),
      localTipo,
      destino,
      impressoraUso: "",
      qtd,
      recebedor,
      documento: "",
      assinatura: "",
      recibo: { titulo: "Comprovante de demonstração", data: dia(diasAtras, hora, 20), linhas: [], recebedor, documento: "", assinatura: "" },
    })),
    ajustes: [{
      ...autor,
      id: "demo-ajuste-0",
      data: new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1, 16, 5).toISOString(),
      codigo: "7891234500062",
      modelo: "RICOH SP 3710",
      quantidade: 1,
      motivo: "Entrada lançada em duplicidade",
      estoqueAnterior: 1,
      estoqueNovo: 0,
      responsavel: "Demonstração",
    }],
  };
}

export function temRegistros(dados: ControleData): boolean {
  return Boolean(
    dados.cartuchos.length ||
      dados.entradasCartucho.length ||
      dados.saidas.length ||
      dados.ajustes.length ||
      dados.pcEscolas.length ||
      dados.pcSede.length,
  );
}
