import { useEffect, useState } from "react";
import { api } from "../api";
import { Icone } from "./Icones";
import { formatarTelefone, linkWhatsapp, type Suporte } from "../suporte";

// Uma busca por carregamento da página: o contato muda só quando o servidor é reconfigurado.
let pedido: Promise<Suporte | null> | null = null;
function buscarSuporte(): Promise<Suporte | null> {
  pedido ??= api<{ suporte: Suporte | null }>("/suporte")
    .then((r) => r.suporte)
    .catch(() => {
      pedido = null; // tenta de novo na próxima tela
      return null;
    });
  return pedido;
}

export function useSuporte(): Suporte | null {
  const [s, setS] = useState<Suporte | null>(null);
  useEffect(() => {
    let vivo = true;
    void buscarSuporte().then((r) => vivo && setS(r));
    return () => {
      vivo = false;
    };
  }, []);
  return s;
}

const externo = { target: "_blank", rel: "noopener noreferrer" } as const;

/**
 * Contato do admin nos pontos em que a pessoa pode travar (decisão 43): telas públicas e aviso
 * de limite. Sem contato no servidor, nada aparece.
 */
export function AjudaContato({
  assunto,
  texto = "Precisa de ajuda com seu acesso?",
}: {
  assunto?: string;
  texto?: string;
}) {
  const s = useSuporte();
  if (!s) return null;
  const telefone = formatarTelefone(s.whatsapp);
  return (
    <section className="ajuda" aria-label="Suporte">
      <span>{texto}</span>
      <a
        className="lk"
        href={linkWhatsapp(s, assunto)}
        aria-label={`Suporte via WhatsApp, ${telefone}`}
        {...externo}
      >
        <Icone nome="conversa" />
        Falar no WhatsApp
      </a>
    </section>
  );
}

/** Suporte sempre à mão no topo do app (decisões 45 e 58). */
export function BotaoSuporte() {
  const s = useSuporte();
  if (!s) return null;
  const telefone = formatarTelefone(s.whatsapp);
  return (
    <a
      className="ico"
      href={linkWhatsapp(s)}
      title={`Suporte no WhatsApp: ${telefone}`}
      aria-label={`Suporte no WhatsApp, ${telefone}`}
      {...externo}
    >
      <Icone nome="conversa" />
    </a>
  );
}
