import { parseBRLToCents } from "@finan/shared";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAcoes } from "../acoes";
import { api, ApiErro } from "../api";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { Chave } from "../componentes/Escolha";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { Modal } from "../componentes/Modal";
import { ValorGrande } from "../componentes/ValorGrande";
import { useApi } from "../dados";
import { hojeSP, leituraDaConta } from "../formato";
import { mesPorExtenso } from "../painel-alertas";
import { useDinheiro, usePrivacidade } from "../privacidade";
import { podeTransferir } from "../rotas";
import { useMe } from "../sessao";
import type { Conta, MovimentoDaConta, Painel } from "../tipos";

export function Contas() {
  const { permissoes } = useMe();
  const { mudou, avisar, transferir } = useAcoes();
  const { oculto } = usePrivacidade();
  const rs = useDinheiro();
  const mes = hojeSP().slice(0, 7);
  const { dados, erro } = useApi<{ contas: Conta[] }>("/contas", "Não foi possível carregar as contas");
  const { dados: painel } = useApi<Painel>(permissoes.lancamentos.ver ? `/painel?mes=${mes}` : null);
  const [form, setForm] = useState<Conta | "nova" | null>(null);
  const [inativar, setInativar] = useState<Conta | null>(null);

  const contas = dados?.contas ?? [];
  const total = contas.reduce((s, c) => s + c.saldo, 0);
  const temFatura = contas.some((c) => c.tipo === "cartao" && c.saldo < 0);
  const transfere = podeTransferir(permissoes) && contas.length > 1;
  const criar = permissoes.contas.cadastrar ? (
    <button type="button" className={contas.length ? "sec" : "btn"} onClick={() => setForm("nova")}>
      Nova conta
    </button>
  ) : null;

  return (
    <div className="pg junta">
      <h1 className="so-leitor">Contas</h1>
      <Erro>{erro}</Erro>
      {dados === null ? (
        erro ? null : <EsqueletoLista rotulo="Carregando contas" />
      ) : contas.length === 0 ? (
        <EstadoVazio
          titulo="Nenhuma conta ainda"
          descricao="Crie a conta do banco, a carteira ou o cartão, com o saldo que tem hoje."
          acao={criar}
        />
      ) : (
        <>
          <div className="cab">
            <div className="medio">
              <ValorGrande centavos={total} cor={total < 0 ? "verm" : ""} />
              <p className="sub-grande">
                em todas as contas{temFatura ? ", já descontada a fatura do cartão" : ""}
              </p>
            </div>
            <div className="cab-acoes">
              {transfere ? (
                <button type="button" className="sec" onClick={() => transferir()}>
                  Transferir entre contas
                </button>
              ) : null}
              {criar}
            </div>
          </div>
          <div className="contas">
            {contas.map((c) => {
              const x = leituraDaConta(c);
              const mov = painel?.movimentoPorConta?.find((m) => m.id === c.id);
              return (
                <section key={c.id} className="conta" aria-labelledby={`conta-${c.id}`}>
                  <div className="conta-cab">
                    <h2 id={`conta-${c.id}`} className="quebra">
                      {c.nome}
                    </h2>
                    <span className="mini t2">{x.rotulo}</span>
                  </div>
                  <p className={`s ${x.negativo && !oculto ? "verm" : ""}`}>{rs(x.valor)}</p>
                  {painel?.movimentoPorConta ? (
                    <p className="meta">{movimento(c, mov, mesPorExtenso(mes), rs)}</p>
                  ) : null}
                  <div className="acoes">
                    {c.tipo === "cartao" && c.saldo < 0 && transfere ? (
                      <button
                        type="button"
                        className="btn"
                        aria-label={`Pagar fatura de ${c.nome}`}
                        onClick={() => transferir({ paraId: c.id, valor: -c.saldo })}
                      >
                        Pagar fatura
                      </button>
                    ) : null}
                    {permissoes.lancamentos.ver ? (
                      <Link
                        to={`/lancamentos?contaId=${c.id}`}
                        className="sec"
                        aria-label={`Lançamentos de ${c.nome}`}
                      >
                        Lançamentos
                      </Link>
                    ) : null}
                    {permissoes.contas.alterar ? (
                      <button type="button" className="lk" aria-label={`Editar ${c.nome}`} onClick={() => setForm(c)}>
                        Editar
                      </button>
                    ) : null}
                    {permissoes.contas.excluir ? (
                      <button
                        type="button"
                        className="lk verm"
                        aria-label={`Inativar ${c.nome}`}
                        onClick={() => setInativar(c)}
                      >
                        Inativar
                      </button>
                    ) : null}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}

      {form ? (
        <FormConta
          inicial={form === "nova" ? null : form}
          aoFechar={() => setForm(null)}
          aoSalvo={(texto) => {
            setForm(null);
            mudou();
            avisar(texto);
          }}
        />
      ) : null}
      {inativar ? (
        <DialogoSenha
          titulo={`Inativar ${inativar.nome}`}
          explicacao="A conta sai das listas e do total. O histórico dela continua guardado."
          perigo
          aoFechar={() => setInativar(null)}
          aoConfirmar={async (senha) => {
            await api(`/contas/${inativar.id}/inativar`, { method: "POST", body: { senha } });
            setInativar(null);
            mudou();
            avisar(`${inativar.nome} foi para Inativos.`);
          }}
        />
      ) : null}
    </div>
  );
}

/** O que passou pela conta no mês, transferências incluídas: é o que explica o saldo. */
function movimento(
  c: Conta,
  m: MovimentoDaConta | undefined,
  mes: string,
  rs: (centavos: number) => string,
): string {
  const entrou = (m?.receitas ?? 0) + (m?.transferenciasRecebidas ?? 0);
  const saiu = (m?.despesas ?? 0) + (m?.transferenciasEnviadas ?? 0);
  if (entrou + saiu === 0) return `Sem movimento em ${mes}`;
  if (c.tipo === "cartao") return `Em ${mes}: ${rs(saiu)} em compras e ${rs(entrou)} pagos`;
  return `Em ${mes}: entraram ${rs(entrou)} e saíram ${rs(saiu)}`;
}

function FormConta({
  inicial,
  aoFechar,
  aoSalvo,
}: {
  inicial: Conta | null;
  aoFechar: () => void;
  aoSalvo: (texto: string) => void;
}) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [tipo, setTipo] = useState<Conta["tipo"]>(inicial?.tipo ?? "banco");
  const [saldoTxt, setSaldoTxt] = useState(
    inicial ? (inicial.saldoInicial / 100).toFixed(2).replace(".", ",") : "0,00",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const saldoInicial = parseBRLToCents(saldoTxt);
    if (saldoInicial === null) {
      setErro("Informe o saldo inicial usando vírgula, como 0,00 ou 150,50.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      const corpo = { nome, tipo, saldoInicial };
      if (inicial) await api(`/contas/${inicial.id}`, { method: "PATCH", body: corpo });
      else await api("/contas", { method: "POST", body: corpo });
      aoSalvo(inicial ? "Conta atualizada." : `${nome.trim()} criada.`);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? "Editar conta" : "Nova conta"}
      rotuloSalvar={inicial ? "Salvar alterações" : "Criar conta"}
      enviando={enviando}
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      <label>
        Nome
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder={tipo === "cartao" ? "Ex.: cartão azul" : "Ex.: conta do dia a dia"}
          required
          maxLength={80}
          autoComplete="off"
        />
      </label>
      <Chave
        rotulo="Tipo"
        opcoes={[
          { id: "banco", nome: "Banco" },
          { id: "carteira", nome: "Carteira" },
          { id: "cartao", nome: "Cartão" },
        ]}
        valor={tipo}
        aoMudar={setTipo}
      />
      <label>
        Saldo inicial
        <input inputMode="text" autoComplete="off" value={saldoTxt} onChange={(e) => setSaldoTxt(e.target.value)} />
        <span className="meta">
          {tipo === "cartao"
            ? "Já tem fatura em aberto? Informe com sinal de menos, como -350,00."
            : "Quanto havia na conta antes do primeiro lançamento no app."}
        </span>
      </label>
    </Modal>
  );
}
