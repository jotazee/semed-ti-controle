"use client";

import { Trash2 } from "lucide-react";
import { Fragment, useEffect, useEffectEvent, useState } from "react";
import { chamarApi } from "@/components/auth/chamar-api";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { areasSistema, niveisAcesso, resumoAcessos } from "@/lib/controle-ti/acessos";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import { definirAcessosUsuarioTI, listarUsuariosTI } from "@/services/supabase";
import type { AcessosUsuario, AreaSistema, NivelAcesso, UsuarioComAcessos } from "@/types/controle-ti";

type UsuariosAcessosProps = {
  sessao: SessaoTI;
  setMensagem: Notificar;
  setErro: Notificar;
};

const mesmosAcessos = (a: AcessosUsuario, b: AcessosUsuario) =>
  areasSistema.every((area) => a[area.id] === b[area.id]);

function semRascunho(rascunhos: Record<string, AcessosUsuario>, userId: string) {
  const restantes = { ...rascunhos };
  delete restantes[userId];
  return restantes;
}

/** Administração: o que cada usuário pode fazer no Estoque, na Distribuição e na Manutenção. */
export function UsuariosAcessos({ sessao, setMensagem, setErro }: UsuariosAcessosProps) {
  const [usuarios, setUsuarios] = useState<UsuarioComAcessos[]>([]);
  /** Alterações ainda não salvas, por usuário. */
  const [rascunhos, setRascunhos] = useState<Record<string, AcessosUsuario>>({});
  const [carregando, setCarregando] = useState(false);
  const [erroLista, setErroLista] = useState("");
  const [salvando, setSalvando] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  /** Usuário com a exclusão aguardando confirmação. */
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<string | null>(null);

  async function carregarUsuarios() {
    const client = sessao.client;
    if (!client || sessao.perfil?.papel !== "admin") {
      setErroLista("Somente uma conta administradora pode ver os usuários.");
      return;
    }
    setCarregando(true);
    setErroLista("");
    try {
      setUsuarios(await listarUsuariosTI(client));
      setRascunhos({});
    } catch (requestError) {
      setErroLista(mensagemErro(requestError, "Não foi possível carregar os usuários."));
    } finally {
      setCarregando(false);
    }
  }

  const carregarAoExibir = useEffectEvent(() => {
    void carregarUsuarios();
  });
  useEffect(() => {
    const timeout = window.setTimeout(carregarAoExibir, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  function mudar(usuario: UsuarioComAcessos, area: AreaSistema, nivel: NivelAcesso) {
    setRascunhos((atuais) => {
      const novo = { ...(atuais[usuario.userId] ?? usuario.acessos), [area]: nivel };
      return mesmosAcessos(novo, usuario.acessos)
        ? semRascunho(atuais, usuario.userId)
        : { ...atuais, [usuario.userId]: novo };
    });
  }

  async function salvar(usuario: UsuarioComAcessos) {
    const client = sessao.client;
    const acessos = rascunhos[usuario.userId];
    if (!client || !acessos) return;
    setSalvando(usuario.userId);
    setErro("");
    try {
      await definirAcessosUsuarioTI(client, usuario.userId, acessos);
      setUsuarios((atuais) => atuais.map((item) => (item.userId === usuario.userId ? { ...item, acessos } : item)));
      setRascunhos((atuais) => semRascunho(atuais, usuario.userId));
      setMensagem(`Acessos de ${usuario.nome} salvos. Valem quando a pessoa abrir ou atualizar o sistema.`);
    } catch (requestError) {
      setErro(mensagemErro(requestError, "Não foi possível salvar os acessos."));
    } finally {
      setSalvando(null);
    }
  }

  async function excluir(usuario: UsuarioComAcessos) {
    const client = sessao.client;
    if (!client) return;
    setSalvando(usuario.userId);
    setErro("");
    try {
      const { data } = await client.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Sessão expirada. Entre novamente.");
      await chamarApi("/api/usuarios/excluir", { userId: usuario.userId }, token);
      setUsuarios((atuais) => atuais.filter((item) => item.userId !== usuario.userId));
      setRascunhos((atuais) => semRascunho(atuais, usuario.userId));
      setMensagem(`${usuario.nome} foi excluído. O histórico do que ele registrou continua com o nome.`);
    } catch (requestError) {
      setErro(mensagemErro(requestError, "Não foi possível excluir o usuário."));
    } finally {
      setSalvando(null);
      setConfirmandoExclusao(null);
    }
  }

  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = usuarios.filter((usuario) =>
    !termo || `${usuario.nome} ${usuario.matricula}`.toLocaleLowerCase("pt-BR").includes(termo),
  );

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Acesso administrativo</span>
          <h2>Usuários e acessos</h2>
        </div>
        <button
          className="button secondary compact"
          type="button"
          disabled={carregando || salvando !== null}
          onClick={() => void carregarUsuarios()}
        >
          Atualizar
        </button>
      </div>
      <p className="admin-help">
        Escolha o que cada pessoa pode fazer em cada área. <b>Sem acesso</b>: a aba some do sistema.{" "}
        <b>Só ver</b>: consulta, mas não registra nem edita. <b>Ver e alterar</b>: uso completo.
        Administradores sempre têm acesso total. A lixeira exclui o usuário: ele perde o acesso, mas o histórico continua com o nome dele.
      </p>
      <div className="field usuarios-busca">
        <label htmlFor="buscaUsuarios">Buscar nome ou matrícula</label>
        <input id="buscaUsuarios" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Digite para buscar" />
      </div>
      {erroLista && <p className="admin-error" role="alert">{erroLista}</p>}
      <TableWrap>
        <table className="tabela-acessos tabela-cartoes">
          <thead>
            <tr>
              <th>Usuário</th>
              {areasSistema.map((area) => <th key={area.id} title={area.descricao}>{area.rotulo}</th>)}
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            {carregando ? (
              <EmptyRow colSpan={areasSistema.length + 2} text="Carregando usuários..." />
            ) : filtrados.length === 0 ? (
              <EmptyRow colSpan={areasSistema.length + 2} text={usuarios.length ? "Nenhum usuário encontrado." : "Nenhum usuário cadastrado."} />
            ) : filtrados.map((usuario) => {
              const ehAdmin = usuario.papel === "admin";
              const acessos = rascunhos[usuario.userId] ?? usuario.acessos;
              const alterado = Boolean(rascunhos[usuario.userId]);
              const confirmando = confirmandoExclusao === usuario.userId;
              return (
                <Fragment key={usuario.userId}>
                <tr className={alterado || confirmando ? "linha-alterada" : undefined}>
                  <td className="cartao-titulo">
                    <strong>{usuario.nome}</strong>
                    <small className="usuario-detalhe">
                      Matrícula {usuario.matricula}
                      {" · "}
                      {ehAdmin ? "Administrador" : resumoAcessos(usuario.acessos)}
                    </small>
                  </td>
                  {ehAdmin ? (
                    <td colSpan={areasSistema.length}>
                      <span className="badge acesso-total">Acesso total</span>
                    </td>
                  ) : areasSistema.map((area) => (
                    <td key={area.id} data-label={area.rotulo}>
                      <select
                        className={`nivel-acesso nivel-${acessos[area.id]}`}
                        value={acessos[area.id]}
                        disabled={salvando !== null}
                        aria-label={`${area.rotulo} de ${usuario.nome}`}
                        onChange={(event) => mudar(usuario, area.id, event.target.value as NivelAcesso)}
                      >
                        {niveisAcesso.map((nivel) => <option key={nivel.id} value={nivel.id}>{nivel.rotulo}</option>)}
                      </select>
                    </td>
                  ))}
                  <td className="cartao-acoes">
                    {!ehAdmin && (
                      <div className="admin-actions">
                        {alterado && (
                          <>
                            <button
                              className="button success compact"
                              type="button"
                              disabled={salvando !== null}
                              onClick={() => void salvar(usuario)}
                            >
                              {salvando === usuario.userId ? "Salvando..." : "Salvar"}
                            </button>
                            <button
                              className="button secondary compact"
                              type="button"
                              disabled={salvando !== null}
                              onClick={() => setRascunhos((atuais) => semRascunho(atuais, usuario.userId))}
                            >
                              Desfazer
                            </button>
                          </>
                        )}
                        <button
                          className="icon-button excluir-usuario"
                          type="button"
                          disabled={salvando !== null}
                          onClick={() => setConfirmandoExclusao(usuario.userId)}
                          title="Excluir usuário"
                          aria-label={`Excluir o usuário ${usuario.nome}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
                {confirmando && (
                  <tr className="linha-confirmar-exclusao">
                    <td colSpan={areasSistema.length + 2}>
                      <div className="confirmar-exclusao">
                        <p>
                          Excluir <b>{usuario.nome}</b> (matrícula {usuario.matricula})? A conta de login é apagada e a
                          pessoa perde o acesso. O histórico do que ela registrou continua com o nome dela. Para voltar,
                          ela precisa se cadastrar de novo.
                        </p>
                        <div className="admin-actions">
                          <button
                            className="button danger compact"
                            type="button"
                            disabled={salvando !== null}
                            onClick={() => void excluir(usuario)}
                          >
                            <Trash2 size={14} />{salvando === usuario.userId ? "Excluindo..." : "Confirmar exclusão"}
                          </button>
                          <button
                            className="button secondary compact"
                            type="button"
                            disabled={salvando !== null}
                            onClick={() => setConfirmandoExclusao(null)}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}
