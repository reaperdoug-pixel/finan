import { useState, type FormEvent } from "react";
import { useAcoes, type NovaTransferencia } from "../acoes";
import { api, ApiErro } from "../api";
import { hojeSP } from "../formato";
import type { Transferencia } from "../tipos";
import { CampoValor } from "./CampoValor";
import { Escolha } from "./Escolha";
import { Modal } from "./Modal";

export function FormTransferencia({
  inicial,
  dados,
  aoFechar,
  aoSalvo,
}: {
  inicial: Transferencia | null;
  dados?: NovaTransferencia;
  aoFechar: () => void;
  aoSalvo: (mensagem: string) => void;
}) {
  const { contas } = useAcoes().cadastros;
  const [origemEscolhida, setOrigem] = useState(inicial?.contaOrigemId ?? dados?.deId ?? "");
  const [destinoEscolhido, setDestino] = useState(inicial?.contaDestinoId ?? dados?.paraId ?? "");
  const [centavos, setCentavos] = useState(inicial?.valor ?? dados?.valor ?? 0);
  const [data, setData] = useState(inicial?.data ?? hojeSP());
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const origemId =
    origemEscolhida || (contas.find((c) => c.tipo === "banco" && c.id !== destinoEscolhido)?.id ?? "");
  const origem = contas.find((c) => c.id === origemId);
  const destino = contas.find((c) => c.id === destinoEscolhido);
  const fatura = destino?.tipo === "cartao";
  const nomePadrao = fatura ? `Fatura de ${destino.nome}` : "Transferência";
  const verbo = fatura ? "Pagar fatura" : "Transferir";

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (centavos <= 0) return setErro("Digite o valor da transferência.");
    if (!origem || !destino) return setErro("Escolha de qual conta sai e para qual vai.");
    if (origem.id === destino.id) return setErro("Escolha duas contas diferentes.");
    setErro(null);
    setEnviando(true);
    try {
      const corpo = {
        contaOrigemId: origem.id,
        contaDestinoId: destino.id,
        valor: centavos,
        data,
        descricao: descricao.trim() || nomePadrao,
        observacao,
      };
      if (inicial) await api(`/transferencias/${inicial.id}`, { method: "PATCH", body: corpo });
      else await api("/transferencias", { method: "POST", body: corpo });
      aoSalvo(inicial ? "Transferência atualizada." : `Feito: de ${origem.nome} para ${destino.nome}.`);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? "Editar transferência" : fatura ? "Pagar fatura" : "Transferir entre contas"}
      rotuloSalvar={inicial ? "Salvar alterações" : verbo}
      dica="Não conta como entrada nem como saída do mês: só muda o saldo das contas."
      enviando={enviando}
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      <CampoValor centavos={centavos} aoMudar={setCentavos} />
      <Escolha rotulo="De" opcoes={contas} valor={origemId} aoMudar={setOrigem} />
      <Escolha rotulo="Para" opcoes={contas} valor={destinoEscolhido} aoMudar={setDestino} />
      <label className="campo">
        Data
        <input type="date" value={data} onChange={(e) => setData(e.target.value)} required />
      </label>
      <label className="campo">
        Descrição (opcional)
        <input
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder={nomePadrao}
          maxLength={120}
          autoComplete="off"
        />
      </label>
      <label className="campo">
        Observação (opcional)
        <textarea rows={2} maxLength={500} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
      </label>
    </Modal>
  );
}
