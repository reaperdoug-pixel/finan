import { Link } from "react-router-dom";
import { largurasDoF, type ResumoDoMes } from "../mes";
import { useDinheiro } from "../privacidade";

const pct = (v: number) => ({ width: `${v.toFixed(2)}%` });

/**
 * O mês desenhado como o F da marca (decisões 50 e 58): a barra de cima é o que entra, a do
 * meio é o que sai, e o canto verde é o que sobra. Hachura é o que ainda não aconteceu.
 */
export function FDoMes({
  r,
  saldo,
}: {
  r: ResumoDoMes;
  saldo: { rotulo: string; valor: number } | null;
}) {
  const rs = useDinheiro();
  const l = largurasDoF(r);
  const falta = r.sobra < 0;
  const nomeDaSobra = falta ? "Falta" : "Sobra";
  const temPrevisto = r.aindaEntra + r.aindaSai > 0;

  return (
    <>
      <div className="efe">
        <p className="so-leitor">
          {`Entrou ${rs(r.entrou)}, ainda entra ${rs(r.aindaEntra)}. Saiu ${rs(r.saiu)}, ainda sai ${rs(r.aindaSai)}. ${nomeDaSobra} ${rs(Math.abs(r.sobra))}.`}
        </p>
        <div className="haste" aria-hidden="true" />
        <div className="barra b1" style={pct(l.linhaDeCima)} aria-hidden="true">
          <div className="seg tin" style={{ flex: "1 1 auto" }}>
            <div className="rot i1">
              Entrou<b>{rs(r.entrou)}</b>
            </div>
          </div>
          {r.aindaEntra > 0 ? (
            <div className="seg pre" style={{ width: `${((r.aindaEntra / (r.entrou + r.aindaEntra)) * 100).toFixed(2)}%` }}>
              <div className="rot">
                <span>
                  Ainda entra<b>{rs(r.aindaEntra)}</b>
                </span>
              </div>
            </div>
          ) : null}
        </div>
        <div className="barra" aria-hidden="true">
          <div className="seg tin" style={pct(l.saiu)}>
            <div className="rot i1">
              Saiu<b>{rs(r.saiu)}</b>
            </div>
          </div>
          {r.aindaSai > 0 ? (
            <div className="seg pre" style={pct(l.aindaSai)}>
              <div className="rot">
                <span>
                  Ainda sai<b>{rs(r.aindaSai)}</b>
                </span>
              </div>
            </div>
          ) : null}
          {r.sobra !== 0 ? (
            <div className={`seg ${falta ? "fal" : "sob"}`} style={pct(l.sobra)}>
              <div className="rot">
                {nomeDaSobra}
                <b>{rs(Math.abs(r.sobra))}</b>
              </div>
            </div>
          ) : null}
        </div>
        <div className="pe">
          <div className="leg">
            {temPrevisto ? (
              <>
                <span className="lg">
                  <i className="c-d" aria-hidden="true" />
                  Já aconteceu
                </span>
                <span className="lg">
                  <i className="hachura" aria-hidden="true" />
                  Previsto
                </span>
              </>
            ) : null}
            {saldo ? (
              <span>
                {saldo.rotulo} <b>{rs(saldo.valor)}</b>
              </span>
            ) : null}
          </div>
          {saldo ? (
            <Link to="/contas" className="lk">
              Ver contas
            </Link>
          ) : null}
        </div>
      </div>
      <dl className="quatro" aria-hidden="true">
        {[
          { nome: "Entrou", valor: r.entrou, cls: "c-d" },
          { nome: "Ainda entra", valor: r.aindaEntra, cls: "hachura" },
          { nome: "Saiu", valor: r.saiu, cls: "c-d" },
          { nome: "Ainda sai", valor: r.aindaSai, cls: "hachura" },
        ].map((x) => (
          <div key={x.nome}>
            <dt>
              <i className={x.cls} />
              {x.nome}
            </dt>
            <dd>{rs(x.valor)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
