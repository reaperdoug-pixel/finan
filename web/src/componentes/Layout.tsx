import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { PrivacidadeProvider, usePrivacidade } from "../privacidade";
import { rotaInicial } from "../rotas";
import { useMe, useSessao } from "../sessao";
import { AssinaturaDegeHub } from "./AssinaturaDegeHub";
import { BuscaRapida } from "./BuscaRapida";
import { Icone, type NomeIcone } from "./Icones";
import { MarcaFinan, NomeFinan } from "./MarcaFinan";
import { TrocarSenha } from "./TrocarSenha";

interface ItemMenu {
  to: string;
  nome: string;
  icone: NomeIcone;
}

function itemAtivo(to: string, pathname: string, search: string): boolean {
  const [rota, qs] = to.split("?");
  if (pathname !== rota) return false;
  if (rota !== "/lancamentos") return true;
  const tipoAtual = new URLSearchParams(search).get("tipo");
  const tipoItem = qs ? new URLSearchParams(qs).get("tipo") : null;
  if (tipoItem) return tipoAtual === tipoItem;
  return tipoAtual !== "despesa" && tipoAtual !== "receita";
}

function nomeCurto(email: string): string {
  const local = email.split("@")[0] ?? email;
  const primeiro = local.split(/[._-]/)[0] || local;
  return primeiro.charAt(0).toUpperCase() + primeiro.slice(1);
}

export function Layout() {
  return (
    <PrivacidadeProvider>
      <LayoutConteudo />
    </PrivacidadeProvider>
  );
}

function LayoutConteudo() {
  const { usuario, permissoes } = useMe();
  const { sair } = useSessao();
  const { oculto, alternar: alternarPrivacidade } = usePrivacidade();
  const nav = useNavigate();
  const loc = useLocation();
  const [trocando, setTrocando] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    setMenuAberto(false);
  }, [loc.pathname, loc.search]);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBuscaAberta((v) => !v);
      } else if (e.key === "Escape" && menuAberto) {
        setMenuAberto(false);
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [menuAberto]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  async function encerrar() {
    await sair();
    nav("/login");
  }

  const inicio = rotaInicial(permissoes, usuario.papel);

  // Desktop: sidebar dividida em Principal e Configurações, sempre respeitando permissões.
  const principalDesktop: ItemMenu[] = [];
  if (permissoes.lancamentos.ver) {
    principalDesktop.push({ to: "/painel", nome: "Painel", icone: "painel" });
  }
  if (permissoes.contas.ver) {
    principalDesktop.push({ to: "/contas", nome: "Contas", icone: "contas" });
  }
  if (permissoes.lancamentos.ver) {
    principalDesktop.push(
      { to: "/lancamentos", nome: "Lançamentos", icone: "lancamentos" },
      { to: "/lancamentos?tipo=despesa", nome: "Despesas", icone: "despesa" },
      { to: "/lancamentos?tipo=receita", nome: "Receitas", icone: "receita" },
    );
  }
  if (permissoes.contatos.ver) {
    principalDesktop.push({ to: "/contatos", nome: "Contatos", icone: "contatos" });
  }
  if (permissoes.orcamentos.ver) {
    principalDesktop.push({ to: "/orcamentos", nome: "Orçamento", icone: "orcamento" });
  }
  if (permissoes.lancamentos.ver) {
    principalDesktop.push({ to: "/analises", nome: "Análises", icone: "analises" });
  }

  const configDesktop: ItemMenu[] = [];
  if (permissoes.categorias.ver) {
    configDesktop.push({ to: "/categorias", nome: "Categorias", icone: "categorias" });
  }
  configDesktop.push({ to: "/inativos", nome: "Inativos", icone: "inativos" });
  if (usuario.papel !== "vinculado") {
    configDesktop.push({ to: "/pessoas", nome: "Pessoas", icone: "pessoas" });
  }
  if (permissoes.log.ver) {
    configDesktop.push({ to: "/log", nome: "Log", icone: "log" });
  }
  if (usuario.papel === "admin") {
    configDesktop.push({ to: "/titulares", nome: "Titulares", icone: "titulares" });
  }
  configDesktop.push({ to: "/novidades", nome: "Novidades", icone: "novidades" });

  // Celular: barra inferior preserva os 5 atalhos diretos; demais seções vão para "Mais seções".
  const itensBaseMobile: ItemMenu[] = [];
  if (permissoes.lancamentos.ver) {
    itensBaseMobile.push({ to: "/painel", nome: "Painel", icone: "painel" });
    itensBaseMobile.push({ to: "/lancamentos", nome: "Lançamentos", icone: "lancamentos" });
  }
  if (permissoes.categorias.ver) {
    itensBaseMobile.push({ to: "/categorias", nome: "Categorias", icone: "categorias" });
  }
  if (permissoes.contas.ver) {
    itensBaseMobile.push({ to: "/contas", nome: "Contas", icone: "contas" });
  }
  itensBaseMobile.push({ to: "/inativos", nome: "Inativos", icone: "inativos" });
  if (permissoes.lancamentos.ver) {
    itensBaseMobile.push(
      { to: "/analises", nome: "Análises", icone: "analises" },
      { to: "/lancamentos?tipo=despesa", nome: "Despesas", icone: "despesa" },
      { to: "/lancamentos?tipo=receita", nome: "Receitas", icone: "receita" },
    );
  }
  if (permissoes.contatos.ver) {
    itensBaseMobile.push({ to: "/contatos", nome: "Contatos", icone: "contatos" });
  }
  if (permissoes.orcamentos.ver) {
    itensBaseMobile.push({ to: "/orcamentos", nome: "Orçamento", icone: "orcamento" });
  }
  if (usuario.papel !== "vinculado") {
    itensBaseMobile.push({ to: "/pessoas", nome: "Pessoas", icone: "pessoas" });
  }
  if (permissoes.log.ver) itensBaseMobile.push({ to: "/log", nome: "Log", icone: "log" });
  if (usuario.papel === "admin") {
    itensBaseMobile.push({ to: "/titulares", nome: "Titulares", icone: "titulares" });
  }
  itensBaseMobile.push({ to: "/novidades", nome: "Novidades", icone: "novidades" });

  const barraMobile = itensBaseMobile.slice(0, 5);
  const extrasMobile = itensBaseMobile.slice(5);
  const temMenuMais = extrasMobile.length > 0;

  return (
    <div className="app">
      <header className="cabeca">
        <p className="marca cabeca-marca">
          <NavLink to={inicio}>
            <MarcaFinan tamanho={24} />
            <NomeFinan altura={17} />
          </NavLink>
        </p>

        <button
          type="button"
          className="cabeca-busca"
          aria-label="Buscar (Ctrl K)"
          onClick={() => setBuscaAberta(true)}
        >
          <Icone nome="buscar" />
          <span className="cabeca-busca-txt">Buscar…</span>
          <kbd className="cabeca-kbd">Ctrl K</kbd>
        </button>

        <div className="quem">
          <NavLink
            to={inicio}
            className="cabeca-ico cabeca-desktop-ico"
            aria-label="Início"
            title="Ir para o início"
          >
            <Icone nome="casa" />
          </NavLink>
          <button
            type="button"
            className="cabeca-ico cabeca-busca-mob"
            aria-label="Buscar"
            onClick={() => setBuscaAberta(true)}
          >
            <Icone nome="buscar" />
          </button>
          <button
            type="button"
            className="cabeca-ico"
            aria-label={oculto ? "Mostrar saldos" : "Ocultar saldos"}
            title={oculto ? "Mostrar saldos" : "Ocultar saldos"}
            onClick={alternarPrivacidade}
          >
            <Icone nome={oculto ? "olho-fechado" : "olho"} />
          </button>
          <span className="cabeca-ola" title={usuario.email}>
            <span className="nav-avatar cabeca-avatar" aria-hidden="true">
              {usuario.email.charAt(0).toUpperCase()}
            </span>
            <span className="cabeca-ola-txt">{nomeCurto(usuario.email)}</span>
          </span>
          {temMenuMais ? (
            <button
              type="button"
              className={`sair cabeca-mais${menuAberto ? " ativo" : ""}`}
              aria-expanded={menuAberto}
              aria-label="Mais seções"
              onClick={() => setMenuAberto((v) => !v)}
            >
              <Icone nome="menu" />
            </button>
          ) : null}
          <button type="button" className="sair" onClick={() => setTrocando(true)}>
            Senha
          </button>
          <button type="button" className="sair" onClick={() => void encerrar()}>
            Sair
          </button>
        </div>
      </header>

      {menuAberto && temMenuMais ? (
        <div className="menu-mobile-fundo" onClick={() => setMenuAberto(false)}>
          <nav
            className="menu-mobile"
            aria-label="Mais seções"
            onClick={(e) => e.stopPropagation()}
          >
            {extrasMobile.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                data-nav={item.icone}
                className={itemAtivo(item.to, loc.pathname, loc.search) ? "ativo" : undefined}
              >
                <span className="nav-ico" aria-hidden="true">
                  <Icone nome={item.icone} />
                </span>
                <span className="nav-rotulo">{item.nome}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      ) : null}

      <nav className="nav-lado" aria-label="Seções">
        <p className="marca">
          <NavLink to={inicio}>
            <MarcaFinan tamanho={28} />
            <NomeFinan altura={20} />
          </NavLink>
        </p>

        {principalDesktop.length > 0 ? (
          <>
            <p className="nav-grupo">Principal</p>
            {principalDesktop.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                data-nav={item.icone}
                className={itemAtivo(item.to, loc.pathname, loc.search) ? "ativo" : undefined}
              >
                <span className="nav-ico" aria-hidden="true">
                  <Icone nome={item.icone} />
                </span>
                <span className="nav-rotulo">{item.nome}</span>
              </NavLink>
            ))}
          </>
        ) : null}

        {configDesktop.length > 0 ? (
          <>
            <p className="nav-grupo">Configurações</p>
            {configDesktop.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                data-nav={item.icone}
                className={itemAtivo(item.to, loc.pathname, loc.search) ? "ativo" : undefined}
              >
                <span className="nav-ico" aria-hidden="true">
                  <Icone nome={item.icone} />
                </span>
                <span className="nav-rotulo">{item.nome}</span>
              </NavLink>
            ))}
          </>
        ) : null}

        <div className="nav-usuario">
          <span className="nav-avatar" aria-hidden="true">
            {usuario.email.charAt(0).toUpperCase()}
          </span>
          <span className="nav-email" title={usuario.email}>
            {usuario.email}
          </span>
          <span className="nav-acoes">
            <button type="button" onClick={() => setTrocando(true)}>
              Alterar senha
            </button>
            <button type="button" onClick={() => void encerrar()}>
              Sair
            </button>
          </span>
        </div>
        <AssinaturaDegeHub className="assinatura-lado" curta linkNovidades />
      </nav>

      <main className="folha">
        <Outlet />
        <AssinaturaDegeHub className="assinatura-folha" linkNovidades />
      </main>

      <BuscaRapida aberto={buscaAberta} aoFechar={() => setBuscaAberta(false)} />

      {trocando ? (
        <TrocarSenha
          aoFechar={() => setTrocando(false)}
          aoTrocada={() => {
            setTrocando(false);
            setAviso("Senha alterada. Os outros aparelhos foram desconectados.");
          }}
        />
      ) : null}
      {aviso ? (
        <p className="toast" role="status">
          {aviso}
        </p>
      ) : null}

      <nav className="nav-baixo" aria-label="Seções">
        {barraMobile.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            data-nav={item.icone}
            className={itemAtivo(item.to, loc.pathname, loc.search) ? "ativo" : undefined}
          >
            <Icone nome={item.icone} />
            {item.nome}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
