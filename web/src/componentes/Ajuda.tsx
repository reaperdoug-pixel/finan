import { useEffect, useState } from "react";
import { api } from "../api";
import { Icone } from "./Icones";
import { MarcaFinan } from "./MarcaFinan";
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
function IconeConversa({ tamanho = 16 }: { tamanho?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={tamanho} height={tamanho} aria-hidden="true">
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

/** Quadradinho com a marca do FINAN e o ponto verde do canal: quem atende é o admin do app. */
function SeloAdmin() {
  return (
    <span className="suporte-selo" aria-hidden="true">
      <MarcaFinan tamanho={30} />
    </span>
  );
}

/**
 * Contato do admin nos pontos em que a pessoa pode travar (decisão 43). `cartao`: o cartão
 * de suporte das telas públicas (login, convite, nova senha), abaixo do formulário. Sem
 * `cartao`: bloco compacto dentro do app (aviso de limite). Sem contato no servidor, nada aparece.
 */
export function AjudaContato({
  assunto,
  texto = "Precisa de ajuda com seu acesso?",
  cartao = false,
}: {
  assunto?: string;
  texto?: string;
  cartao?: boolean;
}) {
  const s = useSuporte();
  if (!s) return null;
  const telefone = formatarTelefone(s.whatsapp);
  const link = (
    <a
      className={cartao ? "suporte-btn" : "ajuda-whats"}
      href={linkWhatsapp(s, assunto)}
      aria-label={`${cartao ? "Suporte" : "Abrir"} via WhatsApp com o admin do FINAN, ${telefone}`}
      {...externo}
    >
      <IconeConversa tamanho={cartao ? 20 : 16} />
      {cartao ? "Suporte via WhatsApp" : "Abrir WhatsApp"}
    </a>
  );
  const quem = (
    <div className="suporte-quem">
      <SeloAdmin />
      <span className="suporte-quem-txt">
        <strong>Admin do FINAN</strong>
        <span className="suporte-tel">{telefone}</span>
      </span>
    </div>
  );

  if (!cartao) {
    return (
      <section className="ajuda" aria-label="Ajuda">
        <p className="ajuda-pergunta">{texto}</p>
        <div className="ajuda-pessoa">
          {quem}
          {link}
        </div>
      </section>
    );
  }
  return (
    <section className="suporte" aria-label="Suporte">
      {quem}
      <div className="suporte-caixa">
        <p className="suporte-pergunta">{texto}</p>
        {link}
        <span className="suporte-chip">Resposta rápida</span>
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
