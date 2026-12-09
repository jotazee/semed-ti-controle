"use client";

import {
  Archive,
  ArrowDownToLine,
  Check,
  Eraser,
  Printer,
  School,
  Building2,
  PackageCheck,
  PenLine,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type {
  ControleData,
  PcEscola,
  PcSede,
  Recibo,
  SaidaCartucho,
  TabId,
} from "@/types/controle-ti";

const STORAGE_KEY = "semed_spa_ti";

const emptyData: ControleData = {
  cartuchos: [],
  saidas: [],
  pcEscolas: [],
  pcSede: [],
};

type AcaoPendente =
  | { tipo: "CARTUCHO"; dados: SaidaCartucho }
  | { tipo: "PC_ESCOLA"; id: number; pc: PcEscola }
  | { tipo: "PC_SEDE"; id: number; pc: PcSede };

export default function ControleTi() {
  const [aba, setAba] = useState<TabId>("cartuchos");
  const [dados, setDados] = useState<ControleData>(emptyData);
  const [carregado, setCarregado] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");

  const [cadCodigo, setCadCodigo] = useState("");
  const [cadModelo, setCadModelo] = useState("");
  const [cadImpressora, setCadImpressora] = useState("");
  const [cadQtd, setCadQtd] = useState(1);

  const [saidaCodigo, setSaidaCodigo] = useState("");
  const [saidaModelo, setSaidaModelo] = useState("");
  const [saidaLocalTipo, setSaidaLocalTipo] = useState("Escola Municipal");
  const [saidaDestino, setSaidaDestino] = useState("");
  const [saidaImpressoraUso, setSaidaImpressoraUso] = useState("");
  const [saidaQtd, setSaidaQtd] = useState(1);

  const [escNome, setEscNome] = useState("");
  const [escPatrimonio, setEscPatrimonio] = useState("");
  const [escDefeito, setEscDefeito] = useState("");

  const [sedeSetor, setSedeSetor] = useState("");
  const [sedePatrimonio, setSedePatrimonio] = useState("");
  const [sedeDefeito, setSedeDefeito] = useState("");

  const [modalAberto, setModalAberto] = useState(false);
  const [resumo, setResumo] = useState("");
  const [recebedor, setRecebedor] = useState("");
  const [documento, setDocumento] = useState("");
  const [acaoPendente, setAcaoPendente] = useState<AcaoPendente | null>(null);
  const [reciboImpressao, setReciboImpressao] = useState<Recibo | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const desenhandoRef = useRef(false);
  const assinaturaDesenhadaRef = useRef(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      try {
        const salvo = localStorage.getItem(STORAGE_KEY);
        if (salvo) setDados(JSON.parse(salvo) as ControleData);
      } catch {
        setErro("Não foi possível carregar os dados salvos neste navegador.");
      }
      setCarregado(true);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (carregado) localStorage.setItem(STORAGE_KEY, JSON.stringify(dados));
  }, [dados, carregado]);

  useEffect(() => {
    if (!mensagem && !erro) return;
    const timeout = window.setTimeout(() => {
      setMensagem("");
      setErro("");
    }, 4000);
    return () => window.clearTimeout(timeout);
  }, [mensagem, erro]);

  function agora() {
    return new Date().toLocaleString("pt-BR");
  }

  function salvarEntradaCartucho() {
    const codigo = cadCodigo.trim();
    const modelo = cadModelo.trim();
    const impressora = cadImpressora.trim();
    if (!codigo || !modelo || cadQtd < 1) {
      setErro("Preencha código de barras, modelo e quantidade.");
      return;
    }

    setDados((atual) => {
      const existente = atual.cartuchos.find((item) => item.codigo === codigo);
      if (existente) {
        return {
          ...atual,
          cartuchos: atual.cartuchos.map((item) =>
            item.codigo === codigo
              ? {
                  ...item,
                  estoque: item.estoque + cadQtd,
                  modelo,
                  impressora: impressora || item.impressora,
                  ultimaEntrada: agora(),
                }
              : item,
          ),
        };
      }
      return {
        ...atual,
        cartuchos: [
          ...atual.cartuchos,
          { codigo, modelo, impressora, estoque: cadQtd, ultimaEntrada: agora() },
        ],
      };
    });
    setCadCodigo("");
    setCadModelo("");
    setCadImpressora("");
    setCadQtd(1);
    setMensagem("Entrada de cartucho registrada.");
  }

  function buscarCartucho(codigo: string) {
    setSaidaCodigo(codigo);
    const item = dados.cartuchos.find((cartucho) => cartucho.codigo === codigo.trim());
    if (item) {
      setSaidaModelo(`${item.modelo} (Saldo: ${item.estoque})`);
      setSaidaImpressoraUso(item.impressora);
    } else {
      setSaidaModelo("");
      if (codigo.trim()) setErro("Código não cadastrado. Cadastre o cartucho na aba Estoque.");
    }
  }

  function prepararSaida() {
    const item = dados.cartuchos.find((cartucho) => cartucho.codigo === saidaCodigo.trim());
    if (!item) {
      setErro("Bipe um código de barras válido.");
      return;
    }
    if (item.estoque < saidaQtd) {
      setErro("Estoque insuficiente para essa quantidade.");
      return;
    }
    if (!saidaDestino.trim() || !saidaImpressoraUso.trim()) {
      setErro("Informe o destino e o modelo da impressora.");
      return;
    }

    const data = agora();
    const pendente: SaidaCartucho = {
      data,
      codigo: item.codigo,
      modelo: item.modelo,
      localTipo: saidaLocalTipo,
      destino: saidaDestino.trim(),
      impressoraUso: saidaImpressoraUso.trim(),
      qtd: saidaQtd,
      recebedor: "",
      documento: "",
      assinatura: "",
      recibo: {
        titulo: "COMPROVANTE DE ENTREGA DE CARTUCHO",
        data,
        linhas: [
          `Modelo: ${item.modelo} (${item.codigo})`,
          `Quantidade: ${saidaQtd}`,
          `Local: ${saidaLocalTipo}`,
          `Escola/Setor: ${saidaDestino.trim()}`,
          `Impressora: ${saidaImpressoraUso.trim()}`,
        ],
        recebedor: "",
        documento: "",
        assinatura: "",
      },
    };
    setAcaoPendente({ tipo: "CARTUCHO", dados: pendente });
    abrirAssinatura(
      `Retirada de ${saidaQtd}x ${item.modelo} (${item.codigo}) | Destino: ${saidaLocalTipo} - ${saidaDestino.trim()}`,
    );
  }

  function registrarPcEscola() {
    if (!escNome.trim() || !escDefeito.trim()) {
      setErro("Informe o nome da escola e o defeito.");
      return;
    }
    setDados((atual) => ({
      ...atual,
      pcEscolas: [
        {
          id: Date.now(),
          dataEntrada: agora(),
          escola: escNome.trim(),
          patrimonio: escPatrimonio.trim() || "S/N",
          defeito: escDefeito.trim(),
          status: "Em Reparo",
          comprovante: null,
        },
        ...atual.pcEscolas,
      ],
    }));
    setEscNome("");
    setEscPatrimonio("");
    setEscDefeito("");
    setMensagem("Entrada do computador registrada.");
  }

  function registrarPcSede() {
    if (!sedeSetor.trim() || !sedeDefeito.trim()) {
      setErro("Informe o setor da sede e o defeito.");
      return;
    }
    setDados((atual) => ({
      ...atual,
      pcSede: [
        {
          id: Date.now(),
          dataEntrada: agora(),
          setor: sedeSetor.trim(),
          patrimonio: sedePatrimonio.trim() || "S/N",
          defeito: sedeDefeito.trim(),
          status: "Em Manutenção",
          comprovante: null,
        },
        ...atual.pcSede,
      ],
    }));
    setSedeSetor("");
    setSedePatrimonio("");
    setSedeDefeito("");
    setMensagem("Chamado do computador registrado.");
  }

  function prepararDevolucaoEscola(pc: PcEscola | PcSede) {
    const escola = pc as PcEscola;
    setAcaoPendente({ tipo: "PC_ESCOLA", id: escola.id, pc: escola });
    abrirAssinatura(
      `Devolução de PC — Escola: ${escola.escola} | Patrimônio: ${escola.patrimonio} | Defeito: ${escola.defeito}`,
    );
  }

  function prepararDevolucaoSede(pc: PcEscola | PcSede) {
    const sede = pc as PcSede;
    setAcaoPendente({ tipo: "PC_SEDE", id: sede.id, pc: sede });
    abrirAssinatura(
      `Devolução de PC Locado — Setor: ${sede.setor} | ID: ${sede.patrimonio} | Defeito: ${sede.defeito}`,
    );
  }

  function pontoAssinatura(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function iniciarAssinatura(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    desenhandoRef.current = true;
    const ponto = pontoAssinatura(event);
    ctx.beginPath();
    ctx.moveTo(ponto.x, ponto.y);
  }

  function desenharAssinatura(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhandoRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const ponto = pontoAssinatura(event);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#151b24";
    ctx.lineTo(ponto.x, ponto.y);
    ctx.stroke();
    assinaturaDesenhadaRef.current = true;
  }

  function limparAssinatura() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    assinaturaDesenhadaRef.current = false;
  }

  function abrirAssinatura(texto: string) {
    setResumo(texto);
    setRecebedor("");
    setDocumento("");
    setModalAberto(true);
  }

  useEffect(() => {
    if (modalAberto) window.setTimeout(limparAssinatura, 0);
  }, [modalAberto]);

  function fecharAssinatura() {
    setModalAberto(false);
    setAcaoPendente(null);
  }

  function confirmarEntrega() {
    if (!recebedor.trim()) {
      setErro("Informe o nome de quem está retirando.");
      return;
    }
    if (!assinaturaDesenhadaRef.current) {
      setErro("Colete a assinatura do recebedor.");
      return;
    }
    if (!acaoPendente) return;

    const assinatura = canvasRef.current?.toDataURL("image/png") || "";

    if (acaoPendente.tipo === "CARTUCHO") {
      const saida = acaoPendente.dados;
      const recibo: Recibo = {
        ...saida.recibo,
        recebedor: recebedor.trim(),
        documento: documento.trim(),
        assinatura,
      };
      const registro: SaidaCartucho = {
        ...saida,
        recebedor: recebedor.trim(),
        documento: documento.trim(),
        assinatura,
        recibo,
      };
      setDados((atual) => ({
        ...atual,
        cartuchos: atual.cartuchos.map((item) =>
          item.codigo === saida.codigo ? { ...item, estoque: item.estoque - saida.qtd } : item,
        ),
        saidas: [registro, ...atual.saidas],
      }));
      setSaidaCodigo("");
      setSaidaModelo("");
      setSaidaDestino("");
      setSaidaImpressoraUso("");
      setSaidaQtd(1);
      setReciboImpressao(recibo);
    }

    if (acaoPendente.tipo === "PC_ESCOLA") {
      const pc = acaoPendente.pc;
      const data = agora();
      const recibo: Recibo = {
        titulo: "COMPROVANTE DE DEVOLUÇÃO DE COMPUTADOR",
        data,
        linhas: [
          `Data Entrada: ${pc.dataEntrada}`,
          `Escola: ${pc.escola}`,
          `Patrimônio: ${pc.patrimonio}`,
          `Defeito Informado: ${pc.defeito}`,
        ],
        recebedor: recebedor.trim(),
        documento: documento.trim(),
        assinatura,
      };
      setDados((atual) => ({
        ...atual,
        pcEscolas: atual.pcEscolas.map((item) =>
          item.id === acaoPendente.id
            ? { ...item, status: `Entregue em ${data}`, comprovante: recibo }
            : item,
        ),
      }));
      setReciboImpressao(recibo);
    }

    if (acaoPendente.tipo === "PC_SEDE") {
      const pc = acaoPendente.pc;
      const data = agora();
      const recibo: Recibo = {
        titulo: "DEVOLUÇÃO DE COMPUTADOR LOCADO (SEDE)",
        data,
        linhas: [
          `Data Entrada: ${pc.dataEntrada}`,
          `Setor da Sede: ${pc.setor}`,
          `Identificação: ${pc.patrimonio}`,
          `Defeito Informado: ${pc.defeito}`,
        ],
        recebedor: recebedor.trim(),
        documento: documento.trim(),
        assinatura,
      };
      setDados((atual) => ({
        ...atual,
        pcSede: atual.pcSede.map((item) =>
          item.id === acaoPendente.id
            ? { ...item, status: `Devolvido em ${data}`, comprovante: recibo }
            : item,
        ),
      }));
      setReciboImpressao(recibo);
    }

    setModalAberto(false);
    setAcaoPendente(null);
    setMensagem("Entrega confirmada e comprovante pronto.");
  }

  function reimprimir(recibo: Recibo) {
    setReciboImpressao(recibo);
  }

  useEffect(() => {
    if (!reciboImpressao) return;
    const timeout = window.setTimeout(() => window.print(), 150);
    return () => window.clearTimeout(timeout);
  }, [reciboImpressao]);

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "cartuchos", label: "Estoque", icon: <Archive size={18} /> },
    { id: "saidas", label: "Saída", icon: <ArrowDownToLine size={18} /> },
    { id: "pcs-escolas", label: "PCs das Escolas", icon: <School size={18} /> },
    { id: "pcs-sede", label: "PCs da Sede", icon: <Building2 size={18} /> },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-mark">SEMED</div>
        <div>
          <h1>Prefeitura Municipal de São Pedro da Aldeia</h1>
          <p>Secretaria Municipal de Educação — Controle do Setor de TI</p>
        </div>
      </header>

      <nav className="tabs" aria-label="Seções do sistema">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={aba === item.id ? "tab active" : "tab"}
            onClick={() => setAba(item.id)}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      {(mensagem || erro) && (
        <div className={`toast ${erro ? "toast-error" : ""}`} role="status">
          {erro ? <X size={18} /> : <Check size={18} />}
          <span>{erro || mensagem}</span>
        </div>
      )}

      <main className="main-content">
        {aba === "cartuchos" && (
          <section className="panel">
            <div className="card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Entradas</span>
                  <h2>Cadastrar modelo ou registrar entrada</h2>
                </div>
                <PackageCheck size={24} />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="cadCodigo">Código de barras</label>
                  <input id="cadCodigo" value={cadCodigo} onChange={(e) => setCadCodigo(e.target.value)} placeholder="Passe o leitor aqui" autoFocus />
                </div>
                <div className="field">
                  <label htmlFor="cadModelo">Modelo do cartucho / toner</label>
                  <input id="cadModelo" value={cadModelo} onChange={(e) => setCadModelo(e.target.value)} placeholder="Ex.: HP 85A" />
                </div>
                <div className="field">
                  <label htmlFor="cadImpressora">Impressoras compatíveis</label>
                  <input id="cadImpressora" value={cadImpressora} onChange={(e) => setCadImpressora(e.target.value)} placeholder="Ex.: HP LaserJet P1102w" />
                </div>
                <div className="field field-small">
                  <label htmlFor="cadQtd">Quantidade</label>
                  <input id="cadQtd" type="number" min={1} value={cadQtd} onChange={(e) => setCadQtd(Number(e.target.value))} />
                </div>
              </div>
              <button className="button primary" type="button" onClick={salvarEntradaCartucho}>Salvar entrada</button>
            </div>

            <div className="card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Inventário</span>
                  <h2>Saldo atual no setor de TI</h2>
                </div>
              </div>
              <TableWrap>
                <table>
                  <thead><tr><th>Código</th><th>Modelo</th><th>Impressora compatível</th><th>Saldo</th><th>Última entrada</th></tr></thead>
                  <tbody>
                    {dados.cartuchos.length === 0 ? <EmptyRow colSpan={5} text="Nenhum cartucho cadastrado." /> : dados.cartuchos.map((item) => (
                      <tr key={item.codigo}>
                        <td>{item.codigo}</td><td><strong>{item.modelo}</strong></td><td>{item.impressora || "-"}</td>
                        <td><span className={item.estoque > 0 ? "badge ok" : "badge pending"}>{item.estoque} un.</span></td><td>{item.ultimaEntrada}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>
          </section>
        )}

        {aba === "saidas" && (
          <section className="panel">
            <div className="card">
              <div className="card-heading">
                <div><span className="eyebrow">Entrega</span><h2>Saída por código de barras</h2></div>
                <PenLine size={24} />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="saidaCodigo">Código do cartucho</label>
                  <input id="saidaCodigo" value={saidaCodigo} onChange={(e) => buscarCartucho(e.target.value)} placeholder="Bipe o cartucho" />
                </div>
                <div className="field">
                  <label htmlFor="saidaModelo">Modelo identificado</label>
                  <input id="saidaModelo" value={saidaModelo} readOnly placeholder="Preenchido automaticamente" />
                </div>
                <div className="field">
                  <label htmlFor="saidaLocal">Destino</label>
                  <select id="saidaLocal" value={saidaLocalTipo} onChange={(e) => setSaidaLocalTipo(e.target.value)}>
                    <option>Escola Municipal</option><option>Sede da SEMED</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="saidaDestino">Escola ou setor</label>
                  <input id="saidaDestino" value={saidaDestino} onChange={(e) => setSaidaDestino(e.target.value)} placeholder="Ex.: E.M. Dulcinda / RH" />
                </div>
                <div className="field">
                  <label htmlFor="saidaImpressora">Impressora</label>
                  <input id="saidaImpressora" value={saidaImpressoraUso} onChange={(e) => setSaidaImpressoraUso(e.target.value)} placeholder="Ex.: HP P1102" />
                </div>
                <div className="field field-small">
                  <label htmlFor="saidaQtd">Quantidade</label>
                  <input id="saidaQtd" type="number" min={1} value={saidaQtd} onChange={(e) => setSaidaQtd(Number(e.target.value))} />
                </div>
              </div>
              <button className="button success" type="button" onClick={prepararSaida}>Registrar saída e coletar assinatura</button>
            </div>

            <div className="card">
              <div className="card-heading"><div><span className="eyebrow">Histórico</span><h2>Saídas registradas</h2></div></div>
              <TableWrap>
                <table>
                  <thead><tr><th>Data/Hora</th><th>Cartucho</th><th>Local</th><th>Escola / Setor</th><th>Impressora</th><th>Qtd.</th><th>Recebedor</th><th>Ação</th></tr></thead>
                  <tbody>
                    {dados.saidas.length === 0 ? <EmptyRow colSpan={8} text="Nenhuma saída registrada." /> : dados.saidas.map((saida, index) => (
                      <tr key={`${saida.data}-${index}`}><td>{saida.data}</td><td>{saida.modelo}</td><td>{saida.localTipo}</td><td>{saida.destino}</td><td>{saida.impressoraUso}</td><td>{saida.qtd}</td><td>{saida.recebedor}</td><td><button className="icon-button" type="button" onClick={() => reimprimir(saida.recibo)} title="Reimprimir"><Printer size={16} /></button></td></tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>
          </section>
        )}

        {aba === "pcs-escolas" && (
          <PcTable
            tipo="escola"
            dados={dados.pcEscolas}
            nome={escNome}
            patrimonio={escPatrimonio}
            defeito={escDefeito}
            setNome={setEscNome}
            setPatrimonio={setEscPatrimonio}
            setDefeito={setEscDefeito}
            registrar={registrarPcEscola}
            devolver={prepararDevolucaoEscola}
            reimprimir={reimprimir}
          />
        )}

        {aba === "pcs-sede" && (
          <PcTable
            tipo="sede"
            dados={dados.pcSede}
            nome={sedeSetor}
            patrimonio={sedePatrimonio}
            defeito={sedeDefeito}
            setNome={setSedeSetor}
            setPatrimonio={setSedePatrimonio}
            setDefeito={setSedeDefeito}
            registrar={registrarPcSede}
            devolver={prepararDevolucaoSede}
            reimprimir={reimprimir}
          />
        )}
      </main>

      {modalAberto && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="assinaturaTitulo">
          <div className="modal">
            <div className="modal-header"><div><span className="eyebrow">Comprovante</span><h2 id="assinaturaTitulo">Assinatura de recebimento</h2></div><button className="icon-button" type="button" onClick={fecharAssinatura} aria-label="Fechar"><X size={18} /></button></div>
            <p className="receipt-summary">{resumo}</p>
            <div className="form-grid modal-fields">
              <div className="field"><label htmlFor="recebedor">Nome completo</label><input id="recebedor" value={recebedor} onChange={(e) => setRecebedor(e.target.value)} placeholder="Quem está retirando" /></div>
              <div className="field"><label htmlFor="documento">Matrícula ou CPF</label><input id="documento" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Opcional" /></div>
            </div>
            <label className="signature-label">Assinatura</label>
            <canvas ref={canvasRef} className="signature-canvas" width={520} height={180} onPointerDown={iniciarAssinatura} onPointerMove={desenharAssinatura} onPointerUp={() => { desenhandoRef.current = false; }} onPointerCancel={() => { desenhandoRef.current = false; }} />
            <div className="modal-actions">
              <button className="button secondary" type="button" onClick={limparAssinatura}><Eraser size={16} />Limpar</button>
              <button className="button success" type="button" onClick={confirmarEntrega}><Printer size={16} />Confirmar e imprimir</button>
            </div>
          </div>
        </div>
      )}

      {reciboImpressao && (
        <div className="print-area">
          <div className="print-header"><div className="print-mark">SEMED</div><strong>PREFEITURA DE SÃO PEDRO DA ALDEIA</strong><p>Secretaria Municipal de Educação — Setor de TI</p></div>
          <hr />
          <p><strong>{reciboImpressao.titulo}</strong></p>
          <p>Data/Hora: {reciboImpressao.data}</p>
          <hr />
          {reciboImpressao.linhas.map((linha) => <p key={linha}>{linha}</p>)}
          <hr />
          <p><strong>Recebedor:</strong> {reciboImpressao.recebedor}</p>
          <p><strong>Matrícula/CPF:</strong> {reciboImpressao.documento || "-"}</p>
          <div className="print-signature"><Image src={reciboImpressao.assinatura} alt="Assinatura do recebedor" width={180} height={65} unoptimized /><p>Assinatura do recebedor</p></div>
        </div>
      )}
    </div>
  );
}

function TableWrap({ children }: { children: React.ReactNode }) {
  return <div className="table-wrap">{children}</div>;
}

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return <tr><td className="empty-row" colSpan={colSpan}>{text}</td></tr>;
}

type PcTableProps = {
  tipo: "escola" | "sede";
  dados: PcEscola[] | PcSede[];
  nome: string;
  patrimonio: string;
  defeito: string;
  setNome: (value: string) => void;
  setPatrimonio: (value: string) => void;
  setDefeito: (value: string) => void;
  registrar: () => void;
  devolver: (pc: PcEscola | PcSede) => void;
  reimprimir: (recibo: Recibo) => void;
};

function PcTable(props: PcTableProps) {
  const isEscola = props.tipo === "escola";
  return (
    <section className="panel">
      <div className="card">
        <div className="card-heading">
          <div><span className="eyebrow">Entrada</span><h2>{isEscola ? "Computador recebido para reparo" : "Computador locado na sede"}</h2></div>
          {isEscola ? <School size={24} /> : <Building2 size={24} />}
        </div>
        <div className="form-grid pc-grid">
          <div className="field"><label htmlFor="pcNome">{isEscola ? "Nome da escola" : "Setor da sede"}</label><input id="pcNome" value={props.nome} onChange={(e) => props.setNome(e.target.value)} placeholder={isEscola ? "Ex.: E.M. Dulcinda" : "Ex.: Contabilidade"} /></div>
          <div className="field"><label htmlFor="pcPatrimonio">{isEscola ? "Patrimônio / série" : "Etiqueta da locadora / série"}</label><input id="pcPatrimonio" value={props.patrimonio} onChange={(e) => props.setPatrimonio(e.target.value)} placeholder="Ex.: PAT-00482" /></div>
          <div className="field"><label htmlFor="pcDefeito">Defeito ou ocorrência</label><input id="pcDefeito" value={props.defeito} onChange={(e) => props.setDefeito(e.target.value)} placeholder="Descreva o problema" /></div>
        </div>
        <button className="button primary" type="button" onClick={props.registrar}>{isEscola ? "Registrar entrada" : "Registrar chamado"}</button>
      </div>

      <div className="card">
        <div className="card-heading"><div><span className="eyebrow">Histórico</span><h2>{isEscola ? "Computadores das escolas" : "Computadores locados da sede"}</h2></div></div>
        <TableWrap>
          <table>
            <thead><tr><th>Entrada</th><th>{isEscola ? "Escola" : "Setor"}</th><th>{isEscola ? "Patrimônio" : "Identificação"}</th><th>Defeito</th><th>Status</th><th>Ação</th></tr></thead>
            <tbody>
              {props.dados.length === 0 ? <EmptyRow colSpan={6} text={isEscola ? "Nenhum computador de escola registrado." : "Nenhum computador locado registrado."} /> : props.dados.map((pc) => {
                const nome = isEscola ? (pc as PcEscola).escola : (pc as PcSede).setor;
                return (
                  <tr key={pc.id}><td>{pc.dataEntrada}</td><td><strong>{nome}</strong></td><td>{pc.patrimonio}</td><td>{pc.defeito}</td><td><span className={pc.comprovante ? "badge ok" : "badge pending"}>{pc.status}</span></td>
                    <td>{pc.comprovante ? <button className="icon-button" type="button" onClick={() => props.reimprimir(pc.comprovante!)} title="Reimprimir"><Printer size={16} /></button> : <button className="button compact success" type="button" onClick={() => props.devolver(pc)}>{isEscola ? "Entregar" : "Devolver"}</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      </div>
    </section>
  );
}
