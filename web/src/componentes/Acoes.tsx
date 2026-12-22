import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AcoesCtx, type Acoes, type Cadastros, type NovaTransferencia } from "../acoes";
import { api, ApiErro } from "../api";
import { hojeSP } from "../formato";
import { podeLancar } from "../rotas";
import { useMe } from "../sessao";
import type { Categoria, Conta, Contato, Lancamento, MesDaRegua, Transferencia } from "../tipos";
import { DetalheLancamento, DetalheTransferencia } from "./Detalhe";
import { FormLancamento } from "./FormLancamento";
import { FormTransferencia } from "./FormTransferencia";

type Aberta =
  | { tipo: "novo"; de?: "receita" | "despesa" }
  | { tipo: "editar" | "detalhe"; l: Lancamento }
  | { tipo: "transferir"; dados?: NovaTransferencia }
  | { tipo: "editar-transferencia" | "detalhe-transferencia"; t: Transferencia };

const VAZIO: Cadastros = { arvore: [], contas: [], contatos: [], carregado: false };

/**
 * O que dá para fazer de qualquer tela: lançar, ver o detalhe, confirmar, transferir. As
 * gavetas moram aqui, uma vez só, e cada escrita avisa as telas abertas para se atualizarem.
 */
export function AcoesProvider({ children }: { children: ReactNode }) {
  const { permissoes } = useMe();
  const [revisao, setRevisao] = useState(0);
  const [cadastros, setCadastros] = useState<Cadastros>(VAZIO);
  const [mes, setMes] = useState(() => hojeSP().slice(0, 7));
  const [contaId, setContaId] = useState("");
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const [brinde, setBrinde] = useState<{ id: number; texto: string; desfazer?: () => Promise<void> } | null>(null);
  const reguaEmMemoria = useRef(new Map<string, MesDaRegua[]>());

  const mudou = useCallback(() => setRevisao((n) => n + 1), []);
  const fechar = useCallback(() => setAberta(null), []);
  const avisar = useCallback(
    (texto: string, desfazer?: () => Promise<void>) => setBrinde({ id: Date.now(), texto, desfazer }),
    [],
  );

  useEffect(() => {
    if (!brinde) return;
    const t = setTimeout(() => setBrinde(null), brinde.desfazer ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [brinde]);

  // Só pede o que a pessoa pode ver: vinculado com acesso parcial não leva 403.
  const verCats = permissoes.categorias.ver;
  const verContas = permissoes.contas.ver;
  const verContatos = permissoes.contatos.ver;
  useEffect(() => {
    let ativo = true;
    void Promise.all([
      verCats ? api<{ arvore: Categoria[] }>("/categorias") : { arvore: [] },
      verContas ? api<{ contas: Conta[] }>("/contas") : { contas: [] },
      verContatos ? api<{ contatos: Contato[] }>("/contatos") : { contatos: [] },
    ])
      .then(([a, b, c]) => {
        if (ativo) setCadastros({ ...a, ...b, ...c, carregado: true });
      })
      .catch(() => {
        /* cada tela mostra o próprio erro; aqui só faltam os nomes */
      });
    return () => {
      ativo = false;
    };
  }, [verCats, verContas, verContatos, revisao]);

  const confirmar = useCallback(
    async (l: Lancamento) => {
      const marcar = (status: Lancamento["status"]) =>
        api(`/lancamentos/${l.id}`, { method: "PATCH", body: { status } });
      try {
        await marcar("realizado");
        mudou();
        avisar(`${l.descricao}: ${l.tipo === "receita" ? "recebido" : "pago"}.`, async () => {
          await marcar("previsto");
          mudou();
        });
      } catch (e) {
        avisar(e instanceof ApiErro ? e.message : "Não foi possível confirmar");
      }
    },
    [avisar, mudou],
  );

  const valor = useMemo<Acoes>(
    () => ({
      revisao,
      mudou,
      avisar,
      cadastros,
      mes,
      setMes,
      contaId,
      setContaId,
      reguaEmMemoria,
      lancar: (de) => setAberta({ tipo: "novo", de }),
      detalhar: (l) => setAberta({ tipo: "detalhe", l }),
      confirmar,
      transferir: (dados) => setAberta({ tipo: "transferir", dados }),
      detalharTransferencia: (t) => setAberta({ tipo: "detalhe-transferencia", t }),
    }),
    [revisao, mudou, avisar, cadastros, mes, contaId, confirmar],
  );

  const salvo = (texto: string) => {
    fechar();
    mudou();
    avisar(texto);
  };

  async function desfazer() {
    const b = brinde;
    setBrinde(null);
    try {
      await b?.desfazer?.();
    } catch (e) {
      avisar(e instanceof ApiErro ? e.message : "Não foi possível desfazer");
    }
  }

  return (
    <AcoesCtx.Provider value={valor}>
      {children}

      {aberta?.tipo === "novo" && podeLancar(permissoes) ? (
        <FormLancamento inicial={null} tipoPadrao={aberta.de} aoFechar={fechar} aoSalvo={salvo} />
      ) : null}
      {aberta?.tipo === "editar" ? (
        <FormLancamento inicial={aberta.l} aoFechar={fechar} aoSalvo={salvo} />
      ) : null}
      {aberta?.tipo === "detalhe" ? (
        <DetalheLancamento
          l={aberta.l}
          aoFechar={fechar}
          aoEditar={() => setAberta({ tipo: "editar", l: aberta.l })}
          aoInativado={salvo}
        />
      ) : null}
      {aberta?.tipo === "transferir" ? (
        <FormTransferencia inicial={null} dados={aberta.dados} aoFechar={fechar} aoSalvo={salvo} />
      ) : null}
      {aberta?.tipo === "editar-transferencia" ? (
        <FormTransferencia inicial={aberta.t} aoFechar={fechar} aoSalvo={salvo} />
      ) : null}
      {aberta?.tipo === "detalhe-transferencia" ? (
        <DetalheTransferencia
          t={aberta.t}
          aoFechar={fechar}
          aoEditar={() => setAberta({ tipo: "editar-transferencia", t: aberta.t })}
          aoInativado={salvo}
        />
      ) : null}

      {/* O contêiner fica sempre na página para o leitor de tela anunciar a mensagem. */}
      <div role="status">
        {brinde ? (
          <div className="brinde" key={brinde.id}>
            <span className="quebra">{brinde.texto}</span>
            {brinde.desfazer ? (
              <button type="button" onClick={() => void desfazer()}>
                Desfazer
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </AcoesCtx.Provider>
  );
}
