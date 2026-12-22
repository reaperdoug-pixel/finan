import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAcoes } from "../acoes";
import { PrivacidadeProvider, usePrivacidade } from "../privacidade";
import { podeLancar, rotaInicial } from "../rotas";
import { menuPrincipal, secoes } from "../secoes";
import { useMe, useSessao } from "../sessao";
import { AcoesProvider } from "./Acoes";
import { BotaoSuporte } from "./Ajuda";
import { AssinaturaDegeHub } from "./AssinaturaDegeHub";
import { BuscaRapida } from "./BuscaRapida";
import { Icone } from "./Icones";
import { MarcaFinan, NomeFinan } from "./MarcaFinan";
import { TrocarSenha } from "./TrocarSenha";

export function Layout() {
  return (
    <PrivacidadeProvider>
      <AcoesProvider>
        <LayoutConteudo />
      </AcoesProvider>
    </PrivacidadeProvider>
  );
}

const ativo = ({ isActive }: { isActive: boolean }) => (isActive ? "ativo" : undefined);

function LayoutConteudo() {
  const { usuario, permissoes } = useMe();
  const { sair } = useSessao();
  const { oculto, alternar } = usePrivacidade();
  const { avisar, lancar } = useAcoes();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [trocando, setTrocando] = useState(false);
  const [menu, setMenu] = useState(false);
  const [busca, setBusca] = useState(false);
  const areaDoMenu = useRef<HTMLDivElement>(null);
  const botaoDoMenu = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        // Com um formulário ou uma senha na tela, a busca não abre por cima.
        if (!document.querySelector("dialog[open]")) setBusca(true);
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const fora = (e: PointerEvent) => {
      if (!areaDoMenu.current?.contains(e.target as Node)) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(false);
      botaoDoMenu.current?.focus();
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);

  const podeCriar = podeLancar(permissoes);
  const doTopo = menuPrincipal(permissoes, usuario.papel, 5);
  const doPe = menuPrincipal(permissoes, usuario.papel, 4);
  const meio = Math.ceil(doPe.length / 2);
  // No celular, o que não coube no pé fica no menu da conta.
  const foraDoPe = secoes(permissoes, usuario.papel).principais.filter((s) => !doPe.some((d) => d.para === s.para));

  const itemDoPe = (s: (typeof doPe)[number]) => (
    <NavLink key={s.para} to={s.para} className={ativo}>
      <Icone nome={s.icone} />
      {s.nome}
    </NavLink>
  );

  return (
    <>
      <header className="topo">
        <Link to={rotaInicial(permissoes, usuario.papel)} className="logo" aria-label="finan, ir para o início">
          <MarcaFinan tamanho={28} />
          <NomeFinan altura={18} />
        </Link>
        <nav className="nav" aria-label="Seções">
          {doTopo.map((s) => (
            <NavLink key={s.para} to={s.para} className={ativo}>
              {s.nome}
            </NavLink>
          ))}
        </nav>
        <div className="vao" />
        <button type="button" className="busca-abrir" aria-label="Buscar ou fazer algo" onClick={() => setBusca(true)}>
          <Icone nome="buscar" />
          <span>Buscar</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button
          type="button"
          className="ico"
          aria-label={oculto ? "Mostrar valores" : "Ocultar valores"}
          title={oculto ? "Mostrar valores" : "Ocultar valores"}
          onClick={alternar}
        >
          <Icone nome={oculto ? "olho-fechado" : "olho"} />
        </button>
        <BotaoSuporte />
        <div ref={areaDoMenu}>
          <button
            ref={botaoDoMenu}
            type="button"
            className="ico"
            aria-label="Menu da conta"
            aria-expanded={menu}
            onClick={() => setMenu((v) => !v)}
          >
            <Icone nome="pf" />
          </button>
          {menu ? (
            <nav className="menu" aria-label="Menu da conta">
              <p className="meta">{usuario.email}</p>
              {foraDoPe.map((s) => (
                <Link key={s.para} to={s.para} className="so-cel">
                  {s.nome}
                </Link>
              ))}
              <Link to="/mais">Categorias, contatos e mais</Link>
              <Link to="/novidades">Novidades</Link>
              <hr />
              <button
                type="button"
                onClick={() => {
                  setMenu(false);
                  setTrocando(true);
                }}
              >
                Alterar senha
              </button>
              <button type="button" onClick={() => void sair().then(() => nav("/login"))}>
                Sair
              </button>
            </nav>
          ) : null}
        </div>
        {podeCriar ? (
          <button type="button" className="btn lancar" onClick={() => lancar()}>
            Lançar
          </button>
        ) : null}
      </header>

      <main>
        <Outlet />
      </main>
      <AssinaturaDegeHub className="no-app" linkNovidades />

      <nav className="baixo" aria-label="Atalhos">
        {doPe.slice(0, meio).map(itemDoPe)}
        {podeCriar ? (
          <button type="button" className="mais" aria-label="Novo lançamento" onClick={() => lancar()}>
            <Icone nome="somar" />
          </button>
        ) : null}
        {doPe.slice(meio).map(itemDoPe)}
      </nav>

      {busca ? <BuscaRapida aoFechar={() => setBusca(false)} /> : null}
      {trocando ? (
        <TrocarSenha
          aoFechar={() => setTrocando(false)}
          aoTrocada={() => {
            setTrocando(false);
            avisar("Senha alterada. Os outros aparelhos foram desconectados.");
          }}
        />
      ) : null}
    </>
  );
}
