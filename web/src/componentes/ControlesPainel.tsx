import { useEffect, useState } from "react";
import { api, ApiErro } from "../api";
import { deslocarMes, formatarMes, hojeSP } from "../formato";
import { usePrivacidade } from "../privacidade";
import type { Painel as DadosPainel } from "../tipos";
import { Icone } from "./Icones";

/** Carrega GET /painel com mês e conta opcional. */
export function useDadosPainel() {
  const [mes, setMes] = useState(hojeSP().slice(0, 7));
  const [contaId, setContaId] = useState("");
  const [dados, setDados] = useState<DadosPainel | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [recarregarSeq, setRecarregarSeq] = useState(0);

  useEffect(() => {
    let ativo = true;
    setErro(null);
    const qs = new URLSearchParams({ mes });
    if (contaId) qs.set("contaId", contaId);
    api<DadosPainel>(`/painel?${qs.toString()}`)
      .then((d) => {
        if (ativo) setDados(d);
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof ApiErro ? e.message : "Não foi possível carregar os dados");
      });
    return () => {
      ativo = false;
    };
  }, [mes, contaId, recarregarSeq]);

  return {
    mes,
    setMes,
    contaId,
    setContaId,
    dados,
    erro,
    setErro,
    recarregar: () => setRecarregarSeq((n) => n + 1),
  };
}

/** Faixa de controles compartilhada por Painel e Análises: Visão por conta, Ocultar e Mês. */
export function ControlesVisao({
  mes,
  aoMudarMes,
  contaId,
  aoMudarConta,
  contas,
}: {
  mes: string;
  aoMudarMes: (novoMes: string) => void;
  contaId: string;
  aoMudarConta: (novaContaId: string) => void;
  contas: NonNullable<DadosPainel["contas"]>["itens"] | null | undefined;
}) {
  const { oculto, alternar } = usePrivacidade();
  const mesAtualReal = hojeSP().slice(0, 7);

  return (
    <div className="pn-controles">
      <div className="pn-controles-esq">
        {contas ? (
          <label className="pn-visao">
            <span>Visão</span>
            <select
              aria-label="Visão por conta"
              value={contaId}
              onChange={(e) => aoMudarConta(e.target.value)}
            >
              <option value="">Consolidada (todas as contas)</option>
              {contas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button
          type="button"
          className="btn-sec pn-ocultar"
          aria-pressed={oculto}
          onClick={alternar}
        >
          <Icone nome={oculto ? "olho-fechado" : "olho"} />
          <span>{oculto ? "Mostrar" : "Ocultar"}</span>
        </button>
      </div>

      <div className="mes-nav">
        <button
          type="button"
          className="btn-sec"
          aria-label="Mês anterior"
          onClick={() => aoMudarMes(deslocarMes(mes, -1))}
        >
          ‹
        </button>
        <p className="mes-atual">{formatarMes(mes)}</p>
        <button
          type="button"
          className="btn-sec"
          aria-label="Próximo mês"
          disabled={mes >= mesAtualReal}
          onClick={() => aoMudarMes(deslocarMes(mes, 1))}
        >
          ›
        </button>
      </div>
    </div>
  );
}
