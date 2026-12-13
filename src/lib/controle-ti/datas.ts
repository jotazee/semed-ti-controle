export function agora() {
  return new Date().toLocaleString("pt-BR");
}

export function parseDataMovimento(data: string): Date | null {
  const brasileira = data.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  );
  if (brasileira) {
    const [, dia, mes, ano, hora = "0", minuto = "0", segundo = "0"] = brasileira;
    const dataLocal = new Date(
      Number(ano),
      Number(mes) - 1,
      Number(dia),
      Number(hora),
      Number(minuto),
      Number(segundo),
    );
    if (
      dataLocal.getFullYear() !== Number(ano) ||
      dataLocal.getMonth() !== Number(mes) - 1 ||
      dataLocal.getDate() !== Number(dia)
    ) {
      return null;
    }
    return dataLocal;
  }

  const dataPadrao = new Date(data);
  return Number.isNaN(dataPadrao.getTime()) ? null : dataPadrao;
}

export function formatarDataMovimento(data: string) {
  return parseDataMovimento(data)?.toLocaleString("pt-BR") ?? data;
}

export function mesMovimento(data: string): string | null {
  const dataValida = parseDataMovimento(data);
  if (!dataValida) return null;
  return `${dataValida.getFullYear()}-${String(dataValida.getMonth() + 1).padStart(2, "0")}`;
}

export function formatarMesToner(mes: string): string {
  const [ano, numeroMes] = mes.slice(0, 7).split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ano, numeroMes - 1, 1)));
}

export function formatarDataSaoPaulo(data: Date): string {
  return data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

function obterDataHoraSaoPaulo(data: Date) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((item) => item.type === tipo)?.value);

  return {
    ano: parte("year"),
    mes: parte("month"),
    dia: parte("day"),
    hora: parte("hour"),
  };
}

export function obterAvisoFechamentoMensal(dataAtual: Date | null) {
  if (!dataAtual) return null;
  const agoraSaoPaulo = obterDataHoraSaoPaulo(dataAtual);
  const dataFechamento = new Date(Date.UTC(
    agoraSaoPaulo.ano,
    agoraSaoPaulo.mes,
    1,
    9,
  ));
  const diaDaSemana = dataFechamento.getUTCDay();
  const diasAntecedencia = diaDaSemana === 0 || diaDaSemana === 6 ? 5 : 3;
  const dataAviso = new Date(dataFechamento);
  dataAviso.setUTCDate(dataAviso.getUTCDate() - diasAntecedencia);

  const hoje = Date.UTC(agoraSaoPaulo.ano, agoraSaoPaulo.mes - 1, agoraSaoPaulo.dia);
  const primeiroDiaAviso = Date.UTC(
    dataAviso.getUTCFullYear(),
    dataAviso.getUTCMonth(),
    dataAviso.getUTCDate(),
  );
  const primeiroDiaFechamento = Date.UTC(
    dataFechamento.getUTCFullYear(),
    dataFechamento.getUTCMonth(),
    dataFechamento.getUTCDate(),
  );
  if (hoje < primeiroDiaAviso || hoje >= primeiroDiaFechamento) {
    return null;
  }

  return {
    mes: `${agoraSaoPaulo.ano}-${String(agoraSaoPaulo.mes).padStart(2, "0")}`,
    dataFechamento,
    diasAntecedencia,
  };
}

export function chaveAtualizacaoFechamentos(dataAtual: Date | null): string {
  if (!dataAtual) return "";
  const agoraSaoPaulo = obterDataHoraSaoPaulo(dataAtual);
  const mesAtual = `${agoraSaoPaulo.ano}-${String(agoraSaoPaulo.mes).padStart(2, "0")}`;
  const antesDaAbertura =
    agoraSaoPaulo.dia === 1 && agoraSaoPaulo.hora < 9;
  return `${mesAtual}-${antesDaAbertura ? "aguardando" : "aberto"}`;
}
