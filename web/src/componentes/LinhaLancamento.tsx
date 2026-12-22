import { useAcoes } from "../acoes";
import { caminhoDaCategoria } from "../categorias";
import { hojeSP, mesCurto, semanaCurta } from "../formato";
import { useDinheiro } from "../privacidade";
import { useMe } from "../sessao";
import type { Lancamento } from "../tipos";

/** O que a linha precisa avisar: venceu, vence hoje, previsto ou número da parcela. */
function Selo({ l }: { l: Lancamento }) {
  const hoje = hojeSP();
  if (l.status === "previsto") {
    if (l.data < hoje) return <span className="tag r">Venceu dia {Number(l.data.slice(8))}</span>;
    if (l.data === hoje) return <span className="tag a">Vence hoje</span>;
    return <span className="tag">Previsto</span>;
  }
  if (l.numeroParcela && l.totalParcelas) {
    return (
      <span className="tag">
        Parcela {l.numeroParcela}/{l.totalParcelas}
      </span>
    );
  }
  return null;
}

/** Linha de lançamento: toca para abrir o detalhe. `comDia` mostra a data à esquerda. */
export function LinhaLancamento({ l, comDia = false }: { l: Lancamento; comDia?: boolean }) {
  const { cadastros, detalhar } = useAcoes();
  const rs = useDinheiro();
  const receita = l.tipo === "receita";
  const sub = [
    caminhoDaCategoria(cadastros.arvore, l.categoriaId),
    cadastros.contas.find((c) => c.id === l.contaId)?.nome,
    cadastros.contatos.find((c) => c.id === l.contatoId)?.nome,
  ].filter(Boolean);
  return (
    <button type="button" className={`lin${l.status === "previsto" ? " prev" : ""}`} onClick={() => detalhar(l)}>
      {comDia ? <Dia data={l.data} /> : null}
      <span className="tx">
        <b>{l.descricao}</b>
        {sub.length ? <small>{sub.join(", ")}</small> : null}
      </span>
      <span className="fim">
        <Selo l={l} />
        <span className={`vl ${receita ? "verde" : ""}`}>
          {receita ? "+" : ""}
          {rs(l.valor)}
        </span>
      </span>
    </button>
  );
}

/** Previsto na lista do Início, com o botão que confirma sem sair da tela. */
export function LinhaPendente({ l }: { l: Lancamento }) {
  const { permissoes } = useMe();
  const { detalhar, confirmar } = useAcoes();
  const rs = useDinheiro();
  const receita = l.tipo === "receita";
  const hoje = hojeSP();
  return (
    <li className="pendente">
      <button type="button" className="lin" onClick={() => detalhar(l)}>
        <Dia data={l.data} />
        <span className="tx">
          <b>{l.descricao}</b>
          <small>
            <span className={receita ? "verde" : ""}>
              {receita ? "+" : ""}
              {rs(l.valor)}
            </span>{" "}
            {l.data <= hoje ? <Selo l={l} /> : null}
          </small>
        </span>
      </button>
      {permissoes.lancamentos.alterar ? (
        <button
          type="button"
          className="confirma"
          aria-label={`${receita ? "Recebi" : "Paguei"}: ${l.descricao}`}
          onClick={() => void confirmar(l)}
        >
          {receita ? "Recebi" : "Paguei"}
        </button>
      ) : null}
    </li>
  );
}

function Dia({ data }: { data: string }) {
  const outroMes = data.slice(0, 7) !== hojeSP().slice(0, 7);
  return (
    <span className="dia">
      <b>{Number(data.slice(8))}</b>
      {outroMes ? mesCurto(data.slice(0, 7)) : semanaCurta(data)}
    </span>
  );
}
