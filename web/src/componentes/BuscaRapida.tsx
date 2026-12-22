import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAcoes } from "../acoes";
import { api } from "../api";
import { formatarData, rotuloTipo } from "../formato";
import { useDinheiro } from "../privacidade";
import { podeLancar, podeTransferir } from "../rotas";
import { secoes } from "../secoes";
import { useMe } from "../sessao";
import type { Lancamento } from "../tipos";
import { Camada } from "./Camada";
import { Icone } from "./Icones";

interface ItemResultado {
  id: string;
  grupo: string;
  titulo: string;
  detalhe?: string;
  valor?: string;
  cor?: string;
  ir: () => void;
}

/** Ctrl K: achar um lançamento, ir para uma tela ou começar uma ação. */
export function BuscaRapida({ aoFechar }: { aoFechar: () => void }) {
  const { usuario, permissoes } = useMe();
  const { cadastros, lancar, transferir, detalhar } = useAcoes();
  const rs = useDinheiro();
  const nav = useNavigate();
  const [termo, setTermo] = useState("");
  const [indiceAtivo, setIndiceAtivo] = useState(0);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [buscandoLanc, setBuscandoLanc] = useState(false);

  // Busca lançamentos na API com debounce a partir de 2 caracteres.
  useEffect(() => {
    if (!permissoes.lancamentos.ver) return;
    const limpo = termo.trim();
    if (limpo.length < 2) {
      setLancamentos([]);
      setBuscandoLanc(false);
      return;
    }

    let ativo = true;
    setBuscandoLanc(true);
    const timer = setTimeout(() => {
      void api<{ lancamentos: Lancamento[] }>(
        `/lancamentos?busca=${encodeURIComponent(limpo)}&limite=6`,
      )
        .then((r) => {
          if (ativo) setLancamentos(r.lancamentos);
        })
        .catch(() => {
          if (ativo) setLancamentos([]);
        })
        .finally(() => {
          if (ativo) setBuscandoLanc(false);
        });
    }, 250);

    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [termo, permissoes.lancamentos.ver]);

  const telasEAtalhos = useMemo<ItemResultado[]>(() => {
    const itens: ItemResultado[] = [];
    const acao = (id: string, titulo: string, ir: () => void) =>
      itens.push({ id: `acao-${id}`, grupo: "Fazer agora", titulo, ir });
    if (podeLancar(permissoes)) {
      acao("saida", "Nova saída (despesa)", () => lancar("despesa"));
      acao("entrada", "Nova entrada (receita)", () => lancar("receita"));
    }
    if (podeTransferir(permissoes)) acao("transferir", "Transferir entre contas", () => transferir());
    const { principais, outras } = secoes(permissoes, usuario.papel);
    for (const s of [...principais, ...outras]) {
      itens.push({
        id: `tela-${s.para}`,
        grupo: "Ir para",
        titulo: s.nome,
        detalhe: s.descricao,
        ir: () => nav(s.para),
      });
    }
    return itens;
  }, [permissoes, usuario.papel, lancar, transferir, nav]);

  const resultados = useMemo<ItemResultado[]>(() => {
    const q = termo.trim().toLowerCase();
    if (!q) return telasEAtalhos;
    const casa = (...textos: (string | undefined)[]) => textos.some((t) => t?.toLowerCase().includes(q));
    return [
      ...lancamentos.map((l) => ({
        id: `lanc-${l.id}`,
        grupo: "Lançamentos",
        titulo: l.descricao,
        detalhe: formatarData(l.data),
        valor: `${l.tipo === "receita" ? "+" : ""}${rs(l.valor)}`,
        cor: l.tipo === "receita" ? "verde" : "",
        ir: () => detalhar(l),
      })),
      ...telasEAtalhos.filter((t) => casa(t.titulo, t.detalhe)),
      ...cadastros.contas
        .filter((c) => casa(c.nome))
        .map((c) => ({
          id: `conta-${c.id}`,
          grupo: "Contas",
          titulo: c.nome,
          detalhe: rotuloTipo(c.tipo),
          valor: rs(c.saldo),
          ir: () => nav(permissoes.lancamentos.ver ? `/lancamentos?contaId=${c.id}` : "/contas"),
        })),
      ...cadastros.contatos
        .filter((c) => casa(c.nome))
        .map((c) => ({
          id: `contato-${c.id}`,
          grupo: "Contatos",
          titulo: c.nome,
          detalhe: rotuloTipo(c.papel),
          ir: () =>
            nav(permissoes.lancamentos.ver ? `/lancamentos?contatoId=${c.id}&periodo=todos` : "/contatos"),
        })),
    ];
  }, [termo, telasEAtalhos, cadastros, lancamentos, rs, detalhar, nav, permissoes.lancamentos.ver]);

  useEffect(() => {
    setIndiceAtivo(0);
  }, [termo, lancamentos]);

  function ir(item: ItemResultado) {
    aoFechar();
    item.ir();
  }

  function aoTeclar(e: React.KeyboardEvent<HTMLInputElement>) {
    const total = resultados.length;
    if (total === 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setIndiceAtivo((i) => (i + (e.key === "ArrowDown" ? 1 : total - 1)) % total);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const escolhido = resultados[indiceAtivo];
      if (escolhido) ir(escolhido);
    }
  }

  return (
    <Camada rotulo="Busca rápida" meio aoFechar={aoFechar}>
      <section className="cx busca">
        <div className="cpbusca">
          <Icone nome="buscar" />
          <input
            type="search"
            role="combobox"
            aria-expanded
            aria-controls="busca-lista"
            aria-activedescendant={resultados[indiceAtivo] ? `busca-${indiceAtivo}` : undefined}
            aria-label="Buscar"
            placeholder="Mercado, aluguel, nova saída"
            autoComplete="off"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            onKeyDown={aoTeclar}
          />
          <button type="button" className="ico" aria-label="Fechar busca" onClick={aoFechar}>
            <Icone nome="fechar" />
          </button>
        </div>
        <div role="listbox" id="busca-lista" aria-label="Resultados da busca">
          {resultados.map((item, i) => (
            <Fragment key={item.id}>
              {resultados[i - 1]?.grupo !== item.grupo ? <h3 role="presentation">{item.grupo}</h3> : null}
              <button
                type="button"
                role="option"
                id={`busca-${i}`}
                tabIndex={-1}
                ref={i === indiceAtivo ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
                aria-selected={i === indiceAtivo}
                className={`lin${i === indiceAtivo ? " on" : ""}`}
                onClick={() => ir(item)}
              >
                <span className="tx">
                  <b>{item.titulo}</b>
                  {item.detalhe ? <small>{item.detalhe}</small> : null}
                </span>
                {item.valor ? <span className={`vl ${item.cor ?? ""}`}>{item.valor}</span> : null}
              </button>
            </Fragment>
          ))}
        </div>
        {resultados.length === 0 ? (
          <p className="t2" style={{ padding: "16px 12px" }}>
            {buscandoLanc ? "Buscando lançamentos…" : `Nada encontrado para “${termo.trim()}”.`}
          </p>
        ) : null}
      </section>
    </Camada>
  );
}
