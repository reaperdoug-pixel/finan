import { useState, type ReactNode } from "react";
import { useAcoes } from "../acoes";
import { api } from "../api";
import { caminhoDaCategoria } from "../categorias";
import { formatarDiaGrupo, hojeSP } from "../formato";
import { useDinheiro } from "../privacidade";
import { useMe } from "../sessao";
import type { Lancamento, Transferencia } from "../tipos";
import { Camada } from "./Camada";
import { DialogoSenha } from "./DialogoSenha";
import { Icone } from "./Icones";

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function dataPorExtenso(iso: string): string {
  const texto = maiuscula(formatarDiaGrupo(iso));
  return iso.slice(0, 4) === hojeSP().slice(0, 4) ? texto : `${texto} de ${iso.slice(0, 4)}`;
}

function Fatos({ linhas }: { linhas: [string, ReactNode][] }) {
  return (
    <dl className="fatos">
      {linhas
        .filter(([, valor]) => valor)
        .flatMap(([nome, valor]) => [<dt key={nome}>{nome}</dt>, <dd key={`${nome}-v`}>{valor}</dd>])}
    </dl>
  );
}

function Gaveta({
  rotulo,
  selo,
  aoFechar,
  children,
  pe,
}: {
  rotulo: string;
  selo: ReactNode;
  aoFechar: () => void;
  children: ReactNode;
  pe: ReactNode;
}) {
  return (
    <Camada rotulo={rotulo} aoFechar={aoFechar}>
      <section className="gav">
        <header>
          {selo}
          <button type="button" className="ico" aria-label="Fechar" onClick={aoFechar}>
            <Icone nome="fechar" />
          </button>
        </header>
        <div className="cor">{children}</div>
        {pe}
      </section>
    </Camada>
  );
}

const EXPLICACAO = "Sai das somas e vai para Inativos. Nada é apagado, e dá para reativar depois.";

export function DetalheLancamento({
  l,
  aoFechar,
  aoEditar,
  aoInativado,
}: {
  l: Lancamento;
  aoFechar: () => void;
  aoEditar: () => void;
  aoInativado: (texto: string) => void;
}) {
  const { permissoes } = useMe();
  const { cadastros, confirmar } = useAcoes();
  const rs = useDinheiro();
  const [inativar, setInativar] = useState(false);
  const receita = l.tipo === "receita";
  const previsto = l.status === "previsto";
  const vencido = previsto && l.data < hojeSP();
  const podeAlterar = permissoes.lancamentos.alterar;
  const podeEditar = podeAlterar && permissoes.categorias.ver && permissoes.contas.ver;

  if (inativar) {
    return (
      <DialogoSenha
        titulo={`Inativar ${l.descricao}`}
        explicacao={EXPLICACAO}
        perigo
        aoFechar={aoFechar}
        aoConfirmar={async (senha) => {
          await api(`/lancamentos/${l.id}/inativar`, { method: "POST", body: { senha } });
          aoInativado(`${l.descricao} foi para Inativos.`);
        }}
      />
    );
  }

  return (
    <Gaveta
      rotulo={`Lançamento: ${l.descricao}`}
      selo={
        <span className={`tag ${vencido ? "r" : previsto ? "" : "v"}`}>
          {vencido ? "Venceu e não foi confirmado" : previsto ? "Previsto" : receita ? "Recebido" : "Pago"}
        </span>
      }
      aoFechar={aoFechar}
      pe={
        podeAlterar || permissoes.lancamentos.excluir ? (
          <footer>
            {previsto && podeAlterar ? (
              <button
                type="button"
                className="btn v g"
                onClick={() => {
                  aoFechar();
                  void confirmar(l);
                }}
              >
                {receita ? "Confirmar recebimento" : "Confirmar pagamento"}
              </button>
            ) : null}
            <div className="par">
              {podeEditar ? (
                <button type="button" className="sec" onClick={aoEditar}>
                  Editar
                </button>
              ) : null}
              {permissoes.lancamentos.excluir ? (
                <button type="button" className="sec verm" onClick={() => setInativar(true)}>
                  Inativar
                </button>
              ) : null}
            </div>
          </footer>
        ) : null
      }
    >
      <div>
        <h2 className="det-d">{l.descricao}</h2>
        <p className={`det-v ${receita ? "verde" : ""}`}>{rs(l.valor)}</p>
      </div>
      <Fatos
        linhas={[
          ["Data", dataPorExtenso(l.data)],
          ["Categoria", caminhoDaCategoria(cadastros.arvore, l.categoriaId)],
          ["Conta", cadastros.contas.find((c) => c.id === l.contaId)?.nome],
          [receita ? "Tipo de entrada" : "Tipo de gasto", l.natureza === "fixa" ? "Fixo" : "Variável"],
          [
            "Repetição",
            l.origem === "recorrencia"
              ? "Faz parte de uma recorrência"
              : l.numeroParcela && l.totalParcelas
                ? `Parcela ${l.numeroParcela} de ${l.totalParcelas}`
                : "Não se repete",
          ],
          ["Contato", cadastros.contatos.find((c) => c.id === l.contatoId)?.nome],
          ["Observação", l.observacao],
        ]}
      />
    </Gaveta>
  );
}

export function DetalheTransferencia({
  t,
  aoFechar,
  aoEditar,
  aoInativado,
}: {
  t: Transferencia;
  aoFechar: () => void;
  aoEditar: () => void;
  aoInativado: (texto: string) => void;
}) {
  const { permissoes } = useMe();
  const { cadastros } = useAcoes();
  const rs = useDinheiro();
  const [inativar, setInativar] = useState(false);
  const conta = (id: string) => cadastros.contas.find((c) => c.id === id)?.nome;

  if (inativar) {
    return (
      <DialogoSenha
        titulo={`Inativar ${t.descricao}`}
        explicacao={EXPLICACAO}
        perigo
        aoFechar={aoFechar}
        aoConfirmar={async (senha) => {
          await api(`/transferencias/${t.id}/inativar`, { method: "POST", body: { senha } });
          aoInativado(`${t.descricao} foi para Inativos.`);
        }}
      />
    );
  }

  return (
    <Gaveta
      rotulo={`Transferência: ${t.descricao}`}
      selo={<span className="tag">Transferência</span>}
      aoFechar={aoFechar}
      pe={
        permissoes.lancamentos.alterar || permissoes.lancamentos.excluir ? (
          <footer>
            <div className="par">
              {permissoes.lancamentos.alterar ? (
                <button type="button" className="sec" onClick={aoEditar}>
                  Editar
                </button>
              ) : null}
              {permissoes.lancamentos.excluir ? (
                <button type="button" className="sec verm" onClick={() => setInativar(true)}>
                  Inativar
                </button>
              ) : null}
            </div>
          </footer>
        ) : null
      }
    >
      <div>
        <h2 className="det-d">{t.descricao}</h2>
        <p className="det-v">{rs(t.valor)}</p>
      </div>
      <Fatos
        linhas={[
          ["Data", dataPorExtenso(t.data)],
          ["De", conta(t.contaOrigemId)],
          ["Para", conta(t.contaDestinoId)],
          ["Observação", t.observacao],
        ]}
      />
      <p className="meta">Só muda o saldo das contas: não conta como entrada nem como saída do mês.</p>
    </Gaveta>
  );
}
