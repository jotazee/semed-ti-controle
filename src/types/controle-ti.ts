export type TabId = "inicio" | "cartuchos" | "saidas" | "manutencao" | "chamados" | "admin";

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
  /** Rótulo da pessoa no rodapé; o padrão é "Recebido por". O de entrada usa "Entregue por". */
  rotuloRecebedor?: string;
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

/** Áreas do sistema que o administrador pode restringir por usuário. */
export type AreaSistema = "estoque" | "distribuicao" | "manutencao";

/** nenhum: a área some; ver: só consulta; alterar: consulta e registra. */
export type NivelAcesso = "nenhum" | "ver" | "alterar";

export type AcessosUsuario = Record<AreaSistema, NivelAcesso>;

export type UsuarioTI = {
  userId: string;
  matricula: string;
  nome: string;
  papel: "admin" | "operador";
  /** E-mail real que recebe os códigos de recuperação de senha; null se ainda não cadastrado. */
  emailRecuperacao: string | null;
  /** O que o usuário pode fazer em cada área (administradores sempre têm acesso total). */
  acessos: AcessosUsuario;
};

/** Usuário como aparece na lista da Administração. */
export type UsuarioComAcessos = {
  userId: string;
  nome: string;
  matricula: string;
  papel: "admin" | "operador";
  /** Falso quando o administrador suspendeu o acesso. */
  ativo: boolean;
  acessos: AcessosUsuario;
};

/** Uma linha do registro de atividades da Administração. */
export type AtividadeTI = {
  id: number;
  criadoEm: string;
  autorNome: string;
  acao: string;
  alvo: string;
  detalhes: string;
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

export type TipoEquipamento = "Computador" | "Notebook" | "Monitor" | "Impressora" | "Estabilizador" | "Outro";

/** Dados do atendimento de manutenção (opcionais: registros antigos e o modo local não os têm). */
export type DetalhesManutencao = {
  numeroOs?: number | null;
  tipoEquipamento?: TipoEquipamento;
  entreguePorNome?: string | null;
  contato?: string | null;
  acessorios?: string[];
  servicoRealizado?: string | null;
  canceladoEm?: string | null;
  motivoExclusao?: string | null;
};

export type PcEscola = RegistroComAutor & RegistroFinalizado & DetalhesManutencao & {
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

export type PcSede = RegistroComAutor & RegistroFinalizado & DetalhesManutencao & {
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
