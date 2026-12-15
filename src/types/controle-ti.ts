export type TabId = "inicio" | "cartuchos" | "saidas" | "pcs-escolas" | "pcs-sede" | "admin";

export type TipoSuprimento =
  | "Toner"
  | "Cilindro"
  | "Belt"
  | "Unidade de fusão"
  | "Outro";

export type CorProduto = "Preto" | "Ciano" | "Magenta" | "Amarelo";

export type ModeloProduto = {
  tipo: TipoSuprimento;
  nome: string;
};

export type Cartucho = {
  codigo: string;
  tipo: TipoSuprimento;
  cor: CorProduto | null;
  modelo: string;
  impressora: string;
  estoque: number;
  ultimaEntrada: string;
  /** Preenchido quando o produto foi excluído do inventário (o histórico é mantido). */
  excluidoEm?: string | null;
  /** Códigos de barras extras (ex.: código de fábrica) que também identificam o produto. */
  codigosVinculados?: string[];
};

export type Recibo = {
  titulo: string;
  data: string;
  linhas: string[];
  recebedor: string;
  documento: string;
  assinatura: string;
};

export type RegistroComAutor = {
  registradoPor: string | null;
  registradoPorEmail: string | null;
  registradoPorNome: string | null;
};

export type RegistroFinalizado = {
  finalizadoPor: string | null;
  finalizadoPorEmail: string | null;
  finalizadoPorNome: string | null;
  finalizadoEm: string | null;
};

export type UsuarioTI = {
  userId: string;
  matricula: string;
  nome: string;
  papel: "admin" | "operador";
  /** E-mail real que recebe os códigos de recuperação de senha; null se ainda não cadastrado. */
  emailRecuperacao: string | null;
};

export type SolicitacaoAcessoTI = {
  id: number;
  nome: string;
  matricula: string;
  email: string | null;
  criadaEm: string;
};

export type EntradaCartucho = RegistroComAutor & {
  id: string;
  data: string;
  codigo: string;
  modelo: string;
  impressora: string;
  quantidade: number;
  nomeEntregador: string | null;
};

export type SaidaCartucho = RegistroComAutor & {
  id: string;
  data: string;
  codigo: string;
  modelo: string;
  localTipo: string;
  destino: string;
  impressoraUso: string;
  qtd: number;
  recebedor: string;
  documento: string;
  assinatura: string;
  recibo: Recibo;
};

export type AjusteCartucho = RegistroComAutor & {
  id: string;
  data: string;
  codigo: string;
  modelo: string;
  quantidade: number;
  motivo: string;
  estoqueAnterior: number;
  estoqueNovo: number;
  responsavel: string;
  /** O que mudou nos dados do produto (tipo, modelo, cor) quando a correção veio de "Editar". */
  alteracoes?: string | null;
};

export type MesMovimentacoesToner = {
  mes: string;
  entradas: number;
  saidas: number;
  ajustes: number;
};

export type RelatorioMovimentacaoToner = {
  id: string;
  tipo: string;
  data: string;
  codigo: string;
  modelo: string;
  quantidade: number;
  detalhes: string;
  responsavel: string;
};

export type FechamentoMensalToner = {
  mes: string;
  entradasExcluidas: number;
  saidasExcluidas: number;
  ajustesExcluidos: number;
  fechadoPor: string;
  fechadoPorEmail: string | null;
  fechadoPorNome: string;
  fechadoEm: string;
};

export type PcEscola = RegistroComAutor & RegistroFinalizado & {
  id: string;
  dataEntrada: string;
  reparoIniciadoEm: string | null;
  reparoConcluidoEm: string | null;
  escola: string;
  patrimonio: string;
  defeito: string;
  status: string;
  comprovante: Recibo | null;
};

export type PcSede = RegistroComAutor & RegistroFinalizado & {
  id: string;
  dataEntrada: string;
  reparoIniciadoEm: string | null;
  reparoConcluidoEm: string | null;
  setor: string;
  patrimonio: string;
  defeito: string;
  status: string;
  comprovante: Recibo | null;
};

export type ControleData = {
  cartuchos: Cartucho[];
  entradasCartucho: EntradaCartucho[];
  ajustes: AjusteCartucho[];
  saidas: SaidaCartucho[];
  pcEscolas: PcEscola[];
  pcSede: PcSede[];
};
