/**
 * Gera um arquivo .xlsx (Excel) no navegador, sem bibliotecas: o formato é um ZIP com
 * alguns XMLs. Os arquivos vão sem compressão ("stored"), o que todo leitor aceita.
 */

export type ValorCelula = string | number | boolean | null;

export type Aba = {
  nome: string;
  cabecalho: string[];
  linhas: ValorCelula[][];
};

/** Limite de caracteres de uma célula no Excel. */
const LIMITE_CELULA = 32_767;

const codificador = new TextEncoder();

function escaparXml(texto: string): string {
  return texto
    // Caracteres de controle não são permitidos em XML.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 0 → A, 25 → Z, 26 → AA. */
function letraColuna(indice: number): string {
  let letra = "";
  for (let n = indice + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letra = String.fromCharCode(65 + ((n - 1) % 26)) + letra;
  }
  return letra;
}

function celula(valor: ValorCelula, referencia: string, estilo?: number): string {
  const s = estilo ? ` s="${estilo}"` : "";
  if (valor === null || valor === "") return "";
  if (typeof valor === "number" && Number.isFinite(valor)) return `<c r="${referencia}"${s}><v>${valor}</v></c>`;
  if (typeof valor === "boolean") return `<c r="${referencia}" t="b"${s}><v>${valor ? 1 : 0}</v></c>`;
  let texto = String(valor);
  if (texto.length > LIMITE_CELULA) {
    const aviso = "… (cortado; veja o arquivo JSON)";
    texto = texto.slice(0, LIMITE_CELULA - aviso.length) + aviso;
  }
  return `<c r="${referencia}" t="inlineStr"${s}><is><t xml:space="preserve">${escaparXml(texto)}</t></is></c>`;
}

function xmlAba(aba: Aba): string {
  const linhas = [aba.cabecalho, ...aba.linhas].map((valores, i) => {
    const celulas = valores.map((valor, j) => celula(valor, `${letraColuna(j)}${i + 1}`, i === 0 ? 1 : undefined)).join("");
    return `<row r="${i + 1}">${celulas}</row>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultColWidth="22" defaultRowHeight="15"/>' +
    `<sheetData>${linhas.join("")}</sheetData></worksheet>`
  );
}

/** Nome de aba válido no Excel: até 31 caracteres, sem []:*?/\ e sem repetir. */
function nomesDeAba(nomes: string[]): string[] {
  const usados = new Set<string>();
  return nomes.map((nome) => {
    const base = nome.replace(/[[\]:*?/\\]/g, " ").trim().slice(0, 31) || "Aba";
    let final = base;
    for (let n = 2; usados.has(final.toLowerCase()); n += 1) final = `${base.slice(0, 28)} ${n}`;
    usados.add(final.toLowerCase());
    return final;
  });
}

const tabelaCrc = (() => {
  const tabela = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabela[n] = c >>> 0;
  }
  return tabela;
})();

function crc32(dados: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of dados) crc = tabelaCrc[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** ZIP sem compressão. Nomes em UTF-8 (bit 11). */
function zipar(arquivos: { nome: string; conteudo: string }[]): Blob {
  const partes: Uint8Array<ArrayBuffer>[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  let deslocamento = 0;

  for (const arquivo of arquivos) {
    const nome = codificador.encode(arquivo.nome);
    const dados = codificador.encode(arquivo.conteudo);
    const crc = crc32(dados);

    const local = new Uint8Array(30 + nome.length);
    const vl = new DataView(local.buffer);
    vl.setUint32(0, 0x04034b50, true);
    vl.setUint16(4, 20, true);
    vl.setUint16(6, 0x0800, true);
    vl.setUint16(8, 0, true);
    vl.setUint16(10, 0, true);
    vl.setUint16(12, 0x21, true); // 01/01/1980
    vl.setUint32(14, crc, true);
    vl.setUint32(18, dados.length, true);
    vl.setUint32(22, dados.length, true);
    vl.setUint16(26, nome.length, true);
    local.set(nome, 30);
    partes.push(local, dados);

    const registro = new Uint8Array(46 + nome.length);
    const vc = new DataView(registro.buffer);
    vc.setUint32(0, 0x02014b50, true);
    vc.setUint16(4, 20, true);
    vc.setUint16(6, 20, true);
    vc.setUint16(8, 0x0800, true);
    vc.setUint16(10, 0, true);
    vc.setUint16(12, 0, true);
    vc.setUint16(14, 0x21, true);
    vc.setUint32(16, crc, true);
    vc.setUint32(20, dados.length, true);
    vc.setUint32(24, dados.length, true);
    vc.setUint16(28, nome.length, true);
    vc.setUint32(42, deslocamento, true);
    registro.set(nome, 46);
    central.push(registro);

    deslocamento += local.length + dados.length;
  }

  const tamanhoCentral = central.reduce((total, parte) => total + parte.length, 0);
  const fim = new Uint8Array(22);
  const vf = new DataView(fim.buffer);
  vf.setUint32(0, 0x06054b50, true);
  vf.setUint16(8, arquivos.length, true);
  vf.setUint16(10, arquivos.length, true);
  vf.setUint32(12, tamanhoCentral, true);
  vf.setUint32(16, deslocamento, true);

  return new Blob([...partes, ...central, fim], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/** Monta o .xlsx com uma aba por item. O cabeçalho fica em negrito e congelado. */
export function gerarXlsx(abas: Aba[]): Blob {
  const nomes = nomesDeAba(abas.map((aba) => aba.nome));
  const arquivos = [
    {
      nome: "[Content_Types].xml",
      conteudo:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") +
        "</Types>",
    },
    {
      nome: "_rels/.rels",
      conteudo:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        "</Relationships>",
    },
    {
      nome: "xl/workbook.xml",
      conteudo:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets>${nomes.map((nome, i) => `<sheet name="${escaparXml(nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>` +
        "</workbook>",
    },
    {
      nome: "xl/_rels/workbook.xml.rels",
      conteudo:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
        `<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        "</Relationships>",
    },
    {
      nome: "xl/styles.xml",
      conteudo:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
        "</styleSheet>",
    },
    ...abas.map((aba, i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, conteudo: xmlAba(aba) })),
  ];
  return zipar(arquivos);
}
