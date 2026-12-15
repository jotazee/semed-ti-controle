import BarcodeLabel from "@/components/barcode-label";
import { demoBarcode } from "@/lib/controle-ti/constantes";
import type { ModoOperacao } from "@/lib/controle-ti/sessao";
import type { ControleData } from "@/types/controle-ti";

export function BannerModo({ modo }: { modo: ModoOperacao }) {
  if (modo === "demo") {
    return (
      <div className="demo-notice" role="status">
        <div>
          <strong>Modo de demonstração — nada é gravado.</strong>
          <p>As abas de estoque, distribuição e computadores funcionam para teste. Escaneie esta etiqueta para localizar um produto; alterações ficam só nesta sessão e são descartadas ao recarregar.</p>
        </div>
        <BarcodeLabel code={demoBarcode} />
      </div>
    );
  }
  if (modo === "local") {
    return (
      <div className="local-mode-banner" role="status">
        <strong>Modo local de demonstração</strong>
        <span>Você pode explorar e testar o sistema. Os dados ficam somente neste navegador e não são compartilhados.</span>
      </div>
    );
  }
  return null;
}

export function CartaoMigracao({
  candidato,
  importando,
  onImportar,
  onDispensar,
}: {
  candidato: ControleData;
  importando: boolean;
  onImportar: () => void;
  onDispensar: () => void;
}) {
  return (
    <div className="card migration-card">
      <div>
        <span className="eyebrow">Importação disponível</span>
        <h2>Encontramos dados salvos neste navegador</h2>
        <p>Importe os registros antigos para o banco compartilhado. A importação só será aceita se o banco estiver vazio, e não apagará a cópia local.</p>
        <p className="migration-count">
          {candidato.cartuchos.length} produtos · {candidato.entradasCartucho.length} entradas ·{" "}
          {candidato.ajustes.length} ajustes · {candidato.saidas.length} distribuições ·{" "}
          {candidato.pcEscolas.length + candidato.pcSede.length} computadores
        </p>
      </div>
      <div className="migration-actions">
        <button className="button primary" type="button" disabled={importando} onClick={onImportar}>
          {importando ? "Importando..." : "Importar dados"}
        </button>
        <button className="button secondary" type="button" disabled={importando} onClick={onDispensar}>Agora não</button>
      </div>
    </div>
  );
}
