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

/** Balão de conversa com telefone: lê-se "chamar no WhatsApp" sem copiar a marca. */
function IconeConversa() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        transform="translate(7.2 6.7) scale(0.4)"
        fill="currentColor"
        d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"
      />
    </svg>
  );
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  const ultima = partes.length > 1 ? partes[partes.length - 1]! : "";
  return (partes[0]!.charAt(0) + ultima.charAt(0)).toUpperCase();
}

/**
 * Contato do admin nos pontos em que a pessoa pode travar (login, convite, nova senha,
 * limite de acessos). Mostra uma pessoa, não um link: iniciais, nome e papel, e um botão
 * que abre o WhatsApp com a mensagem pronta. Nas telas públicas vira o rodapé do cartão
 * (`rodape`); dentro do app fica como um bloco solto. Sem contato no servidor, nada aparece.
 */
export function AjudaContato({
  assunto,
  texto = "Precisa de ajuda?",
  rodape = false,
}: {
  assunto?: string;
  texto?: string;
  rodape?: boolean;
}) {
  const s = useSuporte();
  if (!s) return null;
  const telefone = formatarTelefone(s.whatsapp);
  return (
    <section className={`ajuda${rodape ? " ajuda-rodape" : ""}`} aria-label="Ajuda">
      <p className="ajuda-pergunta">{texto}</p>
      <div className="ajuda-pessoa">
        <span className="ajuda-avatar" aria-hidden="true">
          {iniciais(s.nome)}
        </span>
        <span className="ajuda-quem">
          <strong>{s.nome}</strong>
          <span>Administrador</span>
        </span>
        <a
          className="ajuda-whats"
          href={linkWhatsapp(s, assunto)}
          title={`WhatsApp ${telefone}`}
          aria-label={`Abrir WhatsApp com ${s.nome}, ${telefone}`}
          {...externo}
        >
          <IconeConversa />
          Abrir WhatsApp
        </a>
      </div>
    </section>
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
