import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAcoes } from "../acoes";
import { api, ApiErro } from "../api";
import { contatoCasaBusca } from "../busca-contatos";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { Chave } from "../componentes/Escolha";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { Icone } from "../componentes/Icones";
import { Modal } from "../componentes/Modal";
import { useApi } from "../dados";
import { formatarDocumento, rotuloTipo } from "../formato";
import { useDinheiro } from "../privacidade";
import { useMe } from "../sessao";
import type { Contato } from "../tipos";

type FiltroContato = "todos" | "me_devem" | "eu_devo" | "clientes" | "fornecedores";

const FILTROS: { id: FiltroContato; nome: string; casa: (c: Contato) => boolean }[] = [
  { id: "todos", nome: "Todos", casa: () => true },
  { id: "me_devem", nome: "Me devem", casa: (c) => c.aReceber > 0 },
  { id: "eu_devo", nome: "Eu devo", casa: (c) => c.aPagar > 0 },
  { id: "clientes", nome: "Clientes", casa: (c) => c.papel !== "fornecedor" },
  { id: "fornecedores", nome: "Fornecedores", casa: (c) => c.papel !== "cliente" },
];

export function Contatos() {
  const { permissoes } = useMe();
  const { mudou, avisar } = useAcoes();
  const rs = useDinheiro();
  const { dados, erro } = useApi<{ contatos: Contato[] }>("/contatos", "Não foi possível carregar os contatos");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<FiltroContato>("todos");
  const [form, setForm] = useState<Contato | "novo" | null>(null);
  const [inativar, setInativar] = useState<Contato | null>(null);

  const lista = dados?.contatos ?? [];
  const casa = FILTROS.find((f) => f.id === filtro)!.casa;
  const filtrados = lista.filter((c) => casa(c) && contatoCasaBusca(c, busca));
  const pendencias = [
    { id: "me_devem" as const, nome: "Me devem", valor: lista.reduce((s, c) => s + c.aReceber, 0), quem: "a receber" },
    { id: "eu_devo" as const, nome: "Eu devo", valor: lista.reduce((s, c) => s + c.aPagar, 0), quem: "a pagar" },
  ];

  return (
    <div className="pg junta">
      <div className="cab">
        <div>
          <h1>Contatos</h1>
          <p className="meta">Quem paga você e quem você paga.</p>
        </div>
        {permissoes.contatos.cadastrar ? (
          <button type="button" className="btn" onClick={() => setForm("novo")}>
            Novo contato
          </button>
        ) : null}
      </div>
      <Erro>{erro}</Erro>

      {dados === null ? (
        erro ? null : <EsqueletoLista linhas={5} rotulo="Carregando contatos" />
      ) : lista.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum contato ainda"
          descricao="Cadastre clientes e fornecedores para saber quanto cada um pagou, recebeu e ainda falta."
        />
      ) : (
        <>
          <div className="resumo-contatos">
            {pendencias.map((x) => {
              const n = lista.filter(FILTROS.find((f) => f.id === x.id)!.casa).length;
              return (
                <button
                  key={x.id}
                  type="button"
                  className={filtro === x.id ? "on" : undefined}
                  aria-pressed={filtro === x.id}
                  onClick={() => setFiltro((f) => (f === x.id ? "todos" : x.id))}
                >
                  <span className="t2">{x.nome}</span>
                  <b>{rs(x.valor)}</b>
                  <span className="mini t2">
                    {n === 0 ? `Nada ${x.quem}` : `${n} ${n === 1 ? "contato" : "contatos"} com previsto ${x.quem}`}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="filtros">
            <label className="cpbusca">
              <Icone nome="buscar" />
              <input
                type="search"
                placeholder="Nome, documento ou observação"
                aria-label="Buscar contato"
                autoComplete="off"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </label>
            <div className="filtros rola" role="group" aria-label="Filtrar contatos">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`chip${filtro === f.id ? " on" : ""}`}
                  aria-pressed={filtro === f.id}
                  onClick={() => setFiltro(f.id)}
                >
                  {f.nome}
                </button>
              ))}
            </div>
          </div>
          {filtrados.length === 0 ? (
            <EstadoVazio titulo="Nenhum contato com este filtro" descricao="Mude a busca ou escolha outro grupo." />
          ) : (
            <ul className="ls">
              {filtrados.map((c) => (
                <li key={c.id} className="reg">
                  <span className="tx">
                    <b>{c.nome}</b>
                    <small>
                      {[rotuloTipo(c.papel), rotuloTipo(c.tipo).toLowerCase(), formatarDocumento(c.documento)]
                        .filter(Boolean)
                        .join(", ")}
                    </small>
                    {c.observacao ? <small>{c.observacao}</small> : null}
                  </span>
                  <dl className="contato-valores">
                    {[
                      { nome: "Me deve", valor: c.aReceber },
                      { nome: "Eu devo", valor: c.aPagar },
                      { nome: "Recebido", valor: c.recebido },
                      { nome: "Pago", valor: c.pago },
                    ]
                      .filter((x) => x.valor > 0)
                      .map((x) => (
                        <div key={x.nome}>
                          <dt>{x.nome}</dt>
                          <dd>{rs(x.valor)}</dd>
                        </div>
                      ))}
                  </dl>
                  <div className="acoes largo">
                    {permissoes.lancamentos.ver && c.totalLancamentos > 0 ? (
                      <Link to={`/lancamentos?contatoId=${c.id}&periodo=todos`} className="lk">
                        Lançamentos ({c.totalLancamentos})
                      </Link>
                    ) : null}
                    {permissoes.lancamentos.ver && c.aReceber + c.aPagar > 0 ? (
                      <Link to={`/lancamentos?contatoId=${c.id}&status=previsto&periodo=todos`} className="lk">
                        Ver pendentes
                      </Link>
                    ) : null}
                    {permissoes.contatos.alterar ? (
                      <button type="button" className="lk" aria-label={`Editar ${c.nome}`} onClick={() => setForm(c)}>
                        Editar
                      </button>
                    ) : null}
                    {permissoes.contatos.excluir ? (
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
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {form ? (
        <FormContato
          inicial={form === "novo" ? null : form}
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
          explicacao="O contato sai das listas. Os lançamentos com ele continuam como estão."
          perigo
          aoFechar={() => setInativar(null)}
          aoConfirmar={async (senha) => {
            await api(`/contatos/${inativar.id}/inativar`, { method: "POST", body: { senha } });
            setInativar(null);
            mudou();
            avisar(`${inativar.nome} foi para Inativos.`);
          }}
        />
      ) : null}
    </div>
  );
}

function FormContato({
  inicial,
  aoFechar,
  aoSalvo,
}: {
  inicial: Contato | null;
  aoFechar: () => void;
  aoSalvo: (texto: string) => void;
}) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [tipo, setTipo] = useState<Contato["tipo"]>(inicial?.tipo ?? "pj");
  const [papel, setPapel] = useState<Contato["papel"]>(inicial?.papel ?? "fornecedor");
  const [documento, setDocumento] = useState(
    inicial?.documento ? formatarDocumento(inicial.documento) : "",
  );
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const corpo = {
        nome,
        tipo,
        papel,
        documento: documento.trim() ? documento : null,
        observacao: observacao.trim() ? observacao : null,
      };
      if (inicial) await api(`/contatos/${inicial.id}`, { method: "PATCH", body: corpo });
      else await api("/contatos", { method: "POST", body: corpo });
      aoSalvo(inicial ? "Contato atualizado." : `${nome.trim()} cadastrado.`);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? "Editar contato" : "Novo contato"}
      rotuloSalvar={inicial ? "Salvar alterações" : "Criar contato"}
      dica="Escolha o contato ao lançar para acompanhar o que falta pagar e receber."
      enviando={enviando}
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      <label>
        Nome ou razão social
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: companhia de energia"
          required
          maxLength={120}
        />
      </label>
      <Chave
        rotulo="É"
        opcoes={[
          { id: "pj", nome: "Empresa" },
          { id: "pf", nome: "Pessoa" },
        ]}
        valor={tipo}
        aoMudar={setTipo}
      />
      <Chave
        rotulo="Papel"
        opcoes={[
          { id: "fornecedor", nome: "Fornecedor" },
          { id: "cliente", nome: "Cliente" },
          { id: "ambos", nome: "Os dois" },
        ]}
        valor={papel}
        aoMudar={setPapel}
      />
      <label>
        {tipo === "pf" ? "CPF (opcional)" : "CNPJ (opcional)"}
        <input
          inputMode="numeric"
          value={documento}
          onChange={(e) => setDocumento(e.target.value)}
          placeholder={tipo === "pf" ? "000.000.000-00" : "00.000.000/0000-00"}
          maxLength={20}
        />
      </label>
      <label>
        Observação (opcional)
        <textarea
          rows={2}
          maxLength={500}
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
          placeholder="Ex.: consultoria mensal, conta de luz da casa, serviço de manutenção"
        />
      </label>
    </Modal>
  );
}
