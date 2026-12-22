import { useState } from "react";
import { useAcoes } from "../acoes";
import { api } from "../api";
import { caminhoDaCategoria } from "../categorias";
import { useApi } from "../dados";
import { formatarData } from "../formato";
import { useDinheiro } from "../privacidade";
import { useMe } from "../sessao";
import type { Recorrencia } from "../tipos";
import { Camada } from "./Camada";
import { DialogoSenha } from "./DialogoSenha";
import { Erro, EsqueletoLista, EstadoVazio } from "./Estados";
import { Icone } from "./Icones";

/** O que se repete todo mês ou todo ano. */
export function Recorrencias({ aoFechar }: { aoFechar: () => void }) {
  const { permissoes } = useMe();
  const { cadastros, mudou, avisar } = useAcoes();
  const rs = useDinheiro();
  const { dados, erro } = useApi<{ recorrencias: Recorrencia[] }>(
    "/recorrencias",
    "Não foi possível carregar as recorrências",
  );
  const [inativar, setInativar] = useState<Recorrencia | null>(null);

  return (
    <>
      <Camada rotulo="Recorrências" aoFechar={aoFechar}>
        <section className="gav">
          <header>
            <h2>Recorrências</h2>
            <button type="button" className="ico" aria-label="Fechar" data-foco onClick={aoFechar}>
              <Icone nome="fechar" />
            </button>
          </header>
          <div className="cor">
            <Erro>{erro}</Erro>
            {dados === null ? (
              erro ? null : <EsqueletoLista rotulo="Carregando recorrências" />
            ) : dados.recorrencias.length === 0 ? (
              <EstadoVazio
                titulo="Nada se repete por enquanto"
                descricao="Ao lançar, escolha “Todo mês” ou “Todo ano” em Repete?."
              />
            ) : (
              <>
                <p className="meta">
                  Para mudar o valor ou a categoria, abra um lançamento da recorrência e escolha “Este e os
                  próximos”.
                </p>
                <ul className="ls">
                  {dados.recorrencias.map((r) => (
                    <li key={r.id} className="reg">
                      <span className="tx">
                        <b>{r.descricao}</b>
                        <small>
                          {[
                            r.frequencia === "mensal" ? "Todo mês" : "Todo ano",
                            caminhoDaCategoria(cadastros.arvore, r.categoriaId),
                            cadastros.contas.find((c) => c.id === r.contaId)?.nome,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </small>
                        <small>
                          Desde {formatarData(r.inicio)}
                          {r.fim ? `, até ${formatarData(r.fim)}` : ""}
                        </small>
                      </span>
                      <span className="vl">{rs(r.valor)}</span>
                      {permissoes.lancamentos.excluir ? (
                        <button
                          type="button"
                          className="lk verm"
                          aria-label={`Inativar recorrência de ${r.descricao}`}
                          onClick={() => setInativar(r)}
                        >
                          Inativar
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>
      </Camada>
      {inativar ? (
        <DialogoSenha
          titulo={`Inativar recorrência de ${inativar.descricao}`}
          explicacao="Ela para de criar previstos e vai para Inativos."
          perigo
          aoFechar={() => setInativar(null)}
          aoConfirmar={async (senha) => {
            await api(`/recorrencias/${inativar.id}/inativar`, { method: "POST", body: { senha } });
            setInativar(null);
            mudou();
            avisar(`Recorrência de ${inativar.descricao} foi para Inativos.`);
          }}
        />
      ) : null}
    </>
  );
}
