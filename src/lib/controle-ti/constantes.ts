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

export function criarDadosDemonstracao(): ControleData {
  return {
    ...emptyData,
    cartuchos: [{
      codigo: demoBarcode,
      tipo: "Toner",
      cor: "Preto",
      modelo: "Toner de demonstração",
      impressora: "Impressora de demonstração",
      estoque: 4,
      ultimaEntrada: "Modo de demonstração",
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
