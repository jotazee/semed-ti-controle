export type TabId = "cartuchos" | "saidas" | "pcs-escolas" | "pcs-sede";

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

export type SaidaCartucho = {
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

export type PcEscola = {
  id: string;
  dataEntrada: string;
  escola: string;
  patrimonio: string;
  defeito: string;
  status: string;
  comprovante: Recibo | null;
};

export type PcSede = {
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
  saidas: SaidaCartucho[];
  pcEscolas: PcEscola[];
  pcSede: PcSede[];
};
