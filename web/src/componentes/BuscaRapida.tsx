import { formatBRL } from "@finan/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { formatarData, rotuloTipo } from "../formato";
import { mascararValor, usePrivacidade } from "../privacidade";
import { podeLancar } from "../rotas";
import { useMe } from "../sessao";
import type { Conta, Contato, Lancamento } from "../tipos";
import { Icone, iconeConta, type NomeIcone } from "./Icones";

interface ItemResultado {
  id: string;
  grupo: string;
  titulo: string;
  detalhe?: string;
  icone: NomeIcone;
  para: string;
}

export function BuscaRapida({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { usuario, permissoes } = useMe();
  const { oculto } = usePrivacidade();
  const nav = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [termo, setTermo] = useState("");
  const [indiceAtivo, setIndiceAtivo] = useState(0);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [buscandoLanc, setBuscandoLanc] = useState(false);
  const [contas, setContas] = useState<Conta[]>([]);
  const [contatos, setContatos] = useState<Contato[]>([]);

  // Limpa e foca ao abrir; carrega contas e contatos sob demanda.
  useEffect(() => {
    if (!aberto) return;
    setTermo("");
    setIndiceAtivo(0);
    setLancamentos([]);
    const t = setTimeout(() => inputRef.current?.focus(), 10);

    let ativo = true;
    if (permissoes.contas.ver) {
      void api<{ contas: Conta[] }>("/contas")
        .then((r) => {
          if (ativo) setContas(r.contas);
        })
        .catch(() => {});
    }
    if (permissoes.contatos.ver) {
      void api<{ contatos: Contato[] }>("/contatos")
        .then((r) => {
          if (ativo) setContatos(r.contatos);
        })
        .catch(() => {});
    }
    return () => {
      ativo = false;
      clearTimeout(t);
    };
  }, [aberto, permissoes.contas.ver, permissoes.contatos.ver]);

  // Busca lançamentos na API com debounce a partir de 2 caracteres.
  useEffect(() => {
    if (!aberto || !permissoes.lancamentos.ver) return;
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
  }, [aberto, termo, permissoes.lancamentos.ver]);

  const telasEAtalhos = useMemo<ItemResultado[]>(() => {
    const itens: ItemResultado[] = [];
    if (podeLancar(permissoes)) {
      itens.push(
        {
          id: "acao-nova-despesa",
          grupo: "Ações rápidas",
          titulo: "Nova despesa",
          detalhe: "Registrar despesa no painel",
          icone: "despesa",
          para: "/painel?novo=despesa",
        },
        {
          id: "acao-nova-receita",
          grupo: "Ações rápidas",
          titulo: "Nova receita",
          detalhe: "Registrar receita no painel",
          icone: "receita",
          para: "/painel?novo=receita",
        },
      );
    }
    if (permissoes.lancamentos.ver) {
      itens.push(
        { id: "tela-painel", grupo: "Telas", titulo: "Painel", icone: "painel", para: "/painel" },
        {
          id: "tela-analises",
          grupo: "Telas",
          titulo: "Análises",
          detalhe: "Gráficos e indicadores",
          icone: "analises",
          para: "/analises",
        },
        {
          id: "tela-lancamentos",
          grupo: "Telas",
          titulo: "Lançamentos",
          icone: "lancamentos",
          para: "/lancamentos",
        },
        {
          id: "tela-despesas",
          grupo: "Telas",
          titulo: "Despesas",
          icone: "despesa",
          para: "/lancamentos?tipo=despesa",
        },
        {
          id: "tela-receitas",
          grupo: "Telas",
          titulo: "Receitas",
          icone: "receita",
          para: "/lancamentos?tipo=receita",
        },
      );
    }
    if (permissoes.contas.ver) {
      itens.push({ id: "tela-contas", grupo: "Telas", titulo: "Contas", icone: "contas", para: "/contas" });
    }
    if (permissoes.contatos.ver) {
      itens.push({
        id: "tela-contatos",
        grupo: "Telas",
        titulo: "Contatos",
        icone: "contatos",
        para: "/contatos",
      });
    }
    if (permissoes.orcamentos.ver) {
      itens.push({
        id: "tela-orcamentos",
        grupo: "Telas",
        titulo: "Orçamento",
        detalhe: "Limites mensais por categoria",
        icone: "orcamento",
        para: "/orcamentos",
      });
    }
    if (permissoes.categorias.ver) {
      itens.push({
        id: "tela-categorias",
        grupo: "Telas",
        titulo: "Categorias",
        icone: "categorias",
        para: "/categorias",
      });
    }
    itens.push({
      id: "tela-inativos",
      grupo: "Telas",
      titulo: "Inativos",
      icone: "inativos",
      para: "/inativos",
    });
    if (usuario.papel !== "vinculado") {
      itens.push({ id: "tela-pessoas", grupo: "Telas", titulo: "Pessoas", icone: "pessoas", para: "/pessoas" });
    }
    if (permissoes.log.ver) {
      itens.push({ id: "tela-log", grupo: "Telas", titulo: "Log de auditoria", icone: "log", para: "/log" });
    }
    if (usuario.papel === "admin") {
      itens.push({
        id: "tela-titulares",
        grupo: "Telas",
        titulo: "Titulares",
        icone: "titulares",
        para: "/titulares",
      });
    }
    itens.push({
      id: "tela-novidades",
      grupo: "Telas",
      titulo: "Novidades",
      detalhe: "O que mudou em cada versão",
      icone: "novidades",
      para: "/novidades",
    });
    return itens;
  }, [permissoes, usuario.papel]);

  const resultados = useMemo<ItemResultado[]>(() => {
    const q = termo.trim().toLowerCase();
    const out: ItemResultado[] = [];

    const telas = q
      ? telasEAtalhos.filter(
          (t) =>
            t.titulo.toLowerCase().includes(q) || (t.detalhe?.toLowerCase().includes(q) ?? false),
        )
      : telasEAtalhos;
    out.push(...telas);

    if (q) {
      for (const c of contas) {
        if (c.nome.toLowerCase().includes(q)) {
          out.push({
            id: `conta-${c.id}`,
            grupo: "Contas",
            titulo: c.nome,
            detalhe: `${rotuloTipo(c.tipo)} · ${mascararValor(formatBRL(c.saldo), oculto)}`,
            icone: iconeConta(c.tipo),
            para: `/lancamentos?contaId=${c.id}`,
          });
        }
      }
      for (const ct of contatos) {
        if (ct.nome.toLowerCase().includes(q)) {
          out.push({
            id: `contato-${ct.id}`,
            grupo: "Contatos",
            titulo: ct.nome,
            detalhe: rotuloTipo(ct.papel),
            icone: ct.tipo,
            para: `/lancamentos?contatoId=${ct.id}`,
          });
        }
      }
    }

    if (q.length >= 2 && permissoes.lancamentos.ver) {
      for (const l of lancamentos) {
        out.push({
          id: `lanc-${l.id}`,
          grupo: "Lançamentos",
          titulo: l.descricao,
          detalhe: `${formatarData(l.data)} · ${l.tipo === "despesa" ? "−" : "+"}${mascararValor(formatBRL(l.valor), oculto)}`,
          icone: l.tipo === "despesa" ? "despesa" : "receita",
          para: `/lancamentos?busca=${encodeURIComponent(termo.trim())}&periodo=todos`,
        });
      }
    }

    return out;
  }, [termo, telasEAtalhos, contas, contatos, lancamentos, oculto, permissoes.lancamentos.ver]);

  useEffect(() => {
    setIndiceAtivo(0);
  }, [resultados.length]);

  if (!aberto) return null;

  function ir(item: ItemResultado) {
    aoFechar();
    nav(item.para);
  }

  function aoTeclar(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      aoFechar();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (resultados.length > 0) setIndiceAtivo((i) => (i + 1) % resultados.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (resultados.length > 0) setIndiceAtivo((i) => (i - 1 + resultados.length) % resultados.length);
    } else if (e.key === "Enter") {
      const escolhido = resultados[indiceAtivo];
      if (escolhido) {
        e.preventDefault();
        ir(escolhido);
      }
    }
  }

  return (
    <div
      className="dialogo busca-fundo"
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida"
      onClick={aoFechar}
    >
      <div className="caixa busca-modal" onClick={(e) => e.stopPropagation()}>
        <div className="busca-topo">
          <Icone nome="buscar" />
          <input
            ref={inputRef}
            type="search"
            className="busca-input"
            placeholder="Buscar telas, lançamentos, contas ou contatos…"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            onKeyDown={aoTeclar}
          />
          <button type="button" className="modal-x" aria-label="Fechar busca" onClick={aoFechar}>
            <Icone nome="fechar" />
          </button>
        </div>

        <div className="busca-corpo">
          {buscandoLanc ? <p className="busca-status">Buscando lançamentos…</p> : null}
          {!buscandoLanc && resultados.length === 0 ? (
            <p className="busca-status">Nenhum resultado para “{termo.trim()}”.</p>
          ) : null}
          <ul className="busca-lista" role="listbox" aria-label="Resultados da busca">
            {resultados.map((item, idx) => {
              const anterior = resultados[idx - 1];
              const mostrarGrupo = !anterior || anterior.grupo !== item.grupo;
              return (
                <li key={item.id} className="busca-bloco">
                  {mostrarGrupo ? <p className="busca-grupo">{item.grupo}</p> : null}
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === indiceAtivo}
                    className={`busca-item${idx === indiceAtivo ? " ativo" : ""}`}
                    onMouseEnter={() => setIndiceAtivo(idx)}
                    onClick={() => ir(item)}
                  >
                    <span className="busca-ico" aria-hidden="true">
                      <Icone nome={item.icone} />
                    </span>
                    <span className="busca-txt">
                      <strong>{item.titulo}</strong>
                      {item.detalhe ? <small>{item.detalhe}</small> : null}
                    </span>
                    <span className="busca-seta" aria-hidden="true">
                      <Icone nome="seta-dir" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="busca-rodape">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> navegar
          </span>
          <span>
            <kbd>Enter</kbd> abrir
          </span>
          <span>
            <kbd>Esc</kbd> fechar
          </span>
        </div>
      </div>
    </div>
  );
}
