import { VERSAO_APP } from "@finan/shared";
import { NOVIDADES, ROTULO_TIPO } from "../novidades";

/** "2026-12-15" → "15 de dezembro de 2026". */
function dataPorExtenso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}

/** O que mudou em cada versão do app (decisão 57). Conteúdo fixo, vem junto com o app. */
export function Novidades() {
  return (
    <div className="pg junta">
      <div className="cab">
        <div>
          <h1>Novidades</h1>
          <p className="meta">
            Você está na versão <strong>{VERSAO_APP}</strong>.
          </p>
        </div>
      </div>
      <div className="versoes">
        {NOVIDADES.map((v) => (
          <section key={v.versao} aria-labelledby={`nov-${v.versao}`}>
            <div className="tit">
              <h2 id={`nov-${v.versao}`}>
                Versão {v.versao} {v.versao === VERSAO_APP ? <span className="tag v">atual</span> : null}
              </h2>
              <time className="meta" dateTime={v.data}>
                {dataPorExtenso(v.data)}
              </time>
            </div>
            {v.resumo ? <p className="resumo">{v.resumo}</p> : null}
            <ul>
              {v.itens.map((item) => (
                <li key={item.texto}>
                  <span className={`${item.tipo === "novo" ? "verde" : "t2"} mini`}>{ROTULO_TIPO[item.tipo]}</span>
                  <span>{item.texto}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
