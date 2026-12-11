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
 * Linha de ajuda para os pontos em que a pessoa pode travar (login, convite, redefinição,
 * limite de acessos). Sem contato configurado no servidor, não mostra nada.
 */
export function AjudaContato({ assunto, texto = "Precisa de ajuda?" }: { assunto?: string; texto?: string }) {
  const s = useSuporte();
  if (!s) return null;
  return (
    <p className="meta ajuda-contato">
      {texto} Fale com {s.nome} (administrador) no{" "}
      <a href={linkWhatsapp(s, assunto)} {...externo}>
        WhatsApp {formatarTelefone(s.whatsapp)}
      </a>
    </p>
  );
}

/**
 * Entrada única de "Ajuda": no topo (computador) ou no menu "Mais" (celular, com ícone,
 * no formato dos outros itens). Abre a conversa no WhatsApp.
 */
export function LinkAjuda({ className, comIcone = false }: { className?: string; comIcone?: boolean }) {
  const s = useSuporte();
  if (!s) return null;
  return (
    <a
      className={className}
      href={linkWhatsapp(s)}
      title={`Falar com ${s.nome} (administrador) no WhatsApp ${formatarTelefone(s.whatsapp)}`}
      {...externo}
    >
      {comIcone ? (
        <>
          <span className="nav-ico" aria-hidden="true">
            <Icone nome="info" />
          </span>
          <span className="nav-rotulo">Ajuda</span>
        </>
      ) : (
        "Ajuda"
      )}
    </a>
  );
}
