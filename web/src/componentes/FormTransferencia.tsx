import { parseBRLToCents } from "@finan/shared";
import { useState, type FormEvent } from "react";
import { api, ApiErro } from "../api";
import { hojeSP, rotuloTipo } from "../formato";
import type { Conta, Transferencia } from "../tipos";
import { Modal } from "./Modal";

export function FormTransferencia({
  inicial,
  contas,
  aoCancelar,
  aoSalvo,
}: {
  inicial: Transferencia | null;
  contas: Conta[];
  aoCancelar: () => void;
  aoSalvo: () => Promise<void>;
}) {
  const [origemId, setOrigemId] = useState(
    inicial?.contaOrigemId ?? contas.find((c) => c.tipo === "banco")?.id ?? contas[0]?.id ?? "",
  );
  const [destinoId, setDestinoId] = useState(
    inicial?.contaDestinoId ?? contas.find((c) => c.id !== origemId)?.id ?? "",
  );
  const [valorTxt, setValorTxt] = useState(
    inicial ? (inicial.valor / 100).toFixed(2).replace(".", ",") : "",
  );
  const [data, setData] = useState(inicial?.data ?? hojeSP());
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const valor = parseBRLToCents(valorTxt);
    if (valor === null || valor <= 0) {
      setErro("Informe um valor maior que zero usando vírgula, como 100,00");
      return;
    }
    if (!origemId || !destinoId) {
      setErro("Escolha a conta de origem e a conta de destino");
      return;
    }
    if (origemId === destinoId) {
      setErro("A conta de origem e a conta de destino precisam ser diferentes");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      const corpo = {
        contaOrigemId: origemId,
        contaDestinoId: destinoId,
        valor,
        data,
        descricao,
        observacao,
      };
      if (inicial) await api(`/transferencias/${inicial.id}`, { method: "PATCH", body: corpo });
      else await api("/transferencias", { method: "POST", body: corpo });
      await aoSalvo();
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? "Editar transferência" : "Nova transferência"}
      icone={inicial ? "editar" : "transferencia"}
      dica="Transferência entre contas não é receita nem despesa: só muda o saldo de cada conta. Para pagar a fatura do cartão, escolha o banco como origem e o cartão como destino."
      enviando={enviando}
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoCancelar}
    >
      <div className="modal-grade">
        <label>
          Conta de origem
          <select value={origemId} onChange={(e) => setOrigemId(e.target.value)} required>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} ({rotuloTipo(c.tipo)})
              </option>
            ))}
          </select>
        </label>
        <label>
          Conta de destino
          <select value={destinoId} onChange={(e) => setDestinoId(e.target.value)} required>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} ({rotuloTipo(c.tipo)})
              </option>
            ))}
          </select>
        </label>
        <label className="campo-valor">
          Valor
          <input
            inputMode="decimal"
            placeholder="0,00"
            value={valorTxt}
            onChange={(e) => setValorTxt(e.target.value)}
            required
          />
        </label>
        <label>
          Data
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} required />
        </label>
        <label className="largo">
          Descrição
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex.: Pagamento da fatura, aporte na carteira"
            required
            maxLength={120}
          />
        </label>
        <label className="largo">
          Observação (opcional)
          <textarea
            rows={2}
            maxLength={500}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
        </label>
      </div>
    </Modal>
  );
}
