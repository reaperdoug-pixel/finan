import { useState, type ReactNode } from "react";
import { useAcoes } from "../acoes";
import { api } from "../api";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { useApi } from "../dados";
import { formatarData, rotuloTipo } from "../formato";
import { useDinheiro } from "../privacidade";
import { useMe } from "../sessao";
import type { ListaInativos } from "../tipos";

interface Linha {
  id: string;
  nome: string;
  detalhe?: ReactNode;
  /** Por que ainda não dá para reativar, como a API explicou. */
  impedimento: { mensagem: string } | null;
}

interface Grupo {
  titulo: string;
  /** Caminho da API: `/<rota>/<id>/reativar`. */
  rota: string;
  podeReativar: boolean;
  linhas: Linha[];
}

/** Tudo que saiu da vista. Reativar pede senha, como inativar. */
export function Inativos() {
  const { usuario, permissoes: p } = useMe();
  const { mudou, avisar } = useAcoes();
  const rs = useDinheiro();
  const { dados, erro } = useApi<ListaInativos>("/inativos", "Não foi possível carregar os inativos");
  const [alvo, setAlvo] = useState<{ rota: string; id: string; nome: string } | null>(null);

  const grupos: Grupo[] = dados
    ? [
        {
          titulo: "Lançamentos",
          rota: "lancamentos",
          podeReativar: p.lancamentos.excluir,
          linhas: dados.lancamentos.map((l) => ({
            ...l,
            nome: l.descricao,
            detalhe: `${rotuloTipo(l.tipo)} de ${rs(l.valor)}, em ${formatarData(l.data)}`,
          })),
        },
        {
          titulo: "Transferências",
          rota: "transferencias",
          podeReativar: p.lancamentos.excluir,
          linhas: dados.transferencias.map((t) => ({
            ...t,
            nome: t.descricao,
            detalhe: `${rs(t.valor)}, de ${t.contaOrigemNome} para ${t.contaDestinoNome}, em ${formatarData(t.data)}`,
          })),
        },
        {
          titulo: "Recorrências",
          rota: "recorrencias",
          podeReativar: p.lancamentos.excluir,
          linhas: dados.recorrencias.map((r) => ({
            ...r,
            nome: r.descricao,
            detalhe: `${rs(r.valor)} ${r.frequencia === "mensal" ? "todo mês" : "todo ano"}, desde ${formatarData(r.inicio)}${r.fim ? ` até ${formatarData(r.fim)}` : ""}`,
          })),
        },
        {
          titulo: "Orçamentos",
          rota: "orcamentos",
          podeReativar: p.orcamentos.excluir,
          linhas: dados.orcamentos.map((o) => ({
            ...o,
            nome: o.categoriaNome,
            detalhe: `Limite de ${rs(o.valorPadrao)} por mês`,
          })),
        },
        {
          titulo: "Categorias",
          rota: "categorias",
          podeReativar: p.categorias.excluir,
          linhas: dados.categorias,
        },
        {
          titulo: "Contas",
          rota: "contas",
          podeReativar: p.contas.excluir,
          linhas: dados.contas.map((c) => ({ ...c, detalhe: rotuloTipo(c.tipo) })),
        },
        {
          titulo: "Contatos",
          rota: "contatos",
          podeReativar: p.contatos.excluir,
          linhas: dados.contatos.map((c) => ({ ...c, detalhe: rotuloTipo(c.papel) })),
        },
        {
          titulo: "Pessoas",
          rota: "usuarios",
          podeReativar: usuario.papel !== "vinculado",
          linhas: usuario.papel === "vinculado" ? [] : dados.usuarios.map((u) => ({ ...u, nome: u.email })),
        },
      ].filter((g) => g.linhas.length > 0)
    : [];

  return (
    <div className="pg junta">
      <div className="cab">
        <div>
          <h1>Inativos</h1>
          <p className="meta">Nada aqui foi apagado. Para trazer de volta, confirme com a sua senha.</p>
        </div>
      </div>
      <Erro>{erro}</Erro>
      {dados === null ? (
        erro ? null : <EsqueletoLista rotulo="Carregando inativos" />
      ) : grupos.length === 0 ? (
        <EstadoVazio titulo="Nada inativo" descricao="O que você inativar aparece aqui e pode voltar." />
      ) : (
        grupos.map((g) => (
          <section key={g.rota} aria-labelledby={`inat-${g.rota}`}>
            <div className="tit">
              <h2 id={`inat-${g.rota}`}>{g.titulo}</h2>
              <span className="mini t2">{g.linhas.length}</span>
            </div>
            <ul className="ls">
              {g.linhas.map((l) => (
                <li key={l.id} className="reg">
                  <span className="tx">
                    <b>{l.nome}</b>
                    {l.detalhe ? <small>{l.detalhe}</small> : null}
                    {l.impedimento ? <span className="impede">{l.impedimento.mensagem}</span> : null}
                  </span>
                  {g.podeReativar ? (
                    <button
                      type="button"
                      className="sec"
                      aria-label={`Reativar ${l.nome}`}
                      disabled={Boolean(l.impedimento)}
                      onClick={() => setAlvo({ rota: g.rota, id: l.id, nome: l.nome })}
                    >
                      Reativar
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {alvo ? (
        <DialogoSenha
          titulo={`Reativar ${alvo.nome}`}
          aoFechar={() => setAlvo(null)}
          aoConfirmar={async (senha) => {
            await api(`/${alvo.rota}/${alvo.id}/reativar`, { method: "POST", body: { senha } });
            setAlvo(null);
            mudou();
            avisar(`${alvo.nome} voltou.`);
          }}
        />
      ) : null}
    </div>
  );
}
