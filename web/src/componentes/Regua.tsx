import { useAcoes } from "../acoes";
import { useMesesDaRegua } from "../dados";
import { deslocarMes, formatarMes, hojeSP, mesCurto } from "../formato";
import { colunaDoMes, fimDaJanela, MESES_DA_REGUA, tetoDosMeses } from "../mes";
import { useDinheiro } from "../privacidade";
import { useMe } from "../sessao";
import { Icone } from "./Icones";

const ALTURA = 34;

/**
 * Régua de meses: troca o mês e mostra de relance quanto sobrou em cada um. Sem permissão para
 * ver lançamentos, fica só com os nomes dos meses.
 */
export function Regua({ mes, aoMudar, contaId = "" }: { mes: string; aoMudar: (mes: string) => void; contaId?: string }) {
  const { permissoes } = useMe();
  const rs = useDinheiro();
  const fim = fimDaJanela(mes, hojeSP().slice(0, 7));
  const comColunas = permissoes.lancamentos.ver;
  const dados = useMesesDaRegua(fim, contaId, comColunas);
  const teto = tetoDosMeses(dados);

  return (
    <div className="regua" role="group" aria-label="Escolher o mês">
      <button type="button" className="passo" aria-label="Mês anterior" onClick={() => aoMudar(deslocarMes(mes, -1))}>
        <span className="vira">
          <Icone nome="seta-dir" />
        </span>
      </button>
      {Array.from({ length: MESES_DA_REGUA }, (_, i) => deslocarMes(fim, i - MESES_DA_REGUA + 1)).map((m) => {
        const d = dados.find((x) => x.mes === m);
        const c = d ? colunaDoMes(d, teto, ALTURA) : null;
        const leitura =
          c && teto > 0 ? `, ${c.sobra < 0 ? "falta" : "sobra"} ${rs(Math.abs(c.sobra))}` : "";
        return (
          <button
            key={m}
            type="button"
            className={`mes${m === mes ? " on" : ""}${comColunas ? "" : " baixa"}`}
            aria-pressed={m === mes}
            aria-label={`${formatarMes(m)}${leitura}`}
            title={`${formatarMes(m)}${leitura}`}
            onClick={() => aoMudar(m)}
          >
            {comColunas ? (
              <span className="col" aria-hidden="true">
                {c?.falta ? <span className="c-f" style={{ height: c.falta }} /> : null}
                {c?.sobrou ? <span className="c-s" style={{ height: c.sobrou }} /> : null}
                {c?.saiu ? <span className="c-d" style={{ height: c.saiu }} /> : null}
              </span>
            ) : null}
            {mesCurto(m)}
          </button>
        );
      })}
      <button type="button" className="passo" aria-label="Próximo mês" onClick={() => aoMudar(deslocarMes(mes, 1))}>
        <Icone nome="seta-dir" />
      </button>
    </div>
  );
}

/** Escolha da conta em foco no Início e nas Análises. */
export function VisaoPorConta({ contas }: { contas: { id: string; nome: string }[] }) {
  const { contaId, setContaId } = useAcoes();
  if (contas.length < 2 && !contaId) return null;
  return (
    <select className="visao" aria-label="Visão por conta" value={contaId} onChange={(e) => setContaId(e.target.value)}>
      <option value="">Todas as contas</option>
      {contas.map((c) => (
        <option key={c.id} value={c.id}>
          {c.nome}
        </option>
      ))}
    </select>
  );
}
