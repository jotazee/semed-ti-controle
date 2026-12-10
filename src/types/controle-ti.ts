export type TabId = "cartuchos" | "saidas" | "pcs-escolas" | "pcs-sede" | "admin";

export type Cartucho = {
  codigo: string;
  modelo: string;
  impressora: string;
  estoque: number;
  ultimaEntrada: string;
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
};

export type SolicitacaoAcessoTI = {
  id: number;
  nome: string;
  matricula: string;
  criadaEm: string;
};

export type EntradaCartucho = RegistroComAutor & {
  id: string;
  data: string;
  codigo: string;
  modelo: string;
  impressora: string;
  quantidade: number;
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
};

export type PcEscola = RegistroComAutor & RegistroFinalizado & {
  id: string;
  dataEntrada: string;
  escola: string;
  patrimonio: string;
  defeito: string;
  status: string;
  comprovante: Recibo | null;
};

export type PcSede = RegistroComAutor & RegistroFinalizado & {
  id: string;
  dataEntrada: string;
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
