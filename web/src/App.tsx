import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { BotaoSuporte } from "./componentes/Ajuda";
import type { EstadoLogin } from "./destino";
import { Layout } from "./componentes/Layout";
import { rotaInicial } from "./rotas";
import { useMe, useSessao } from "./sessao";
import { Categorias } from "./telas/Categorias";
import { Analises } from "./telas/Analises";
import { Contas } from "./telas/Contas";
import { Contatos } from "./telas/Contatos";
import { Inativos } from "./telas/Inativos";
import { Lancamentos } from "./telas/Lancamentos";
import { Log } from "./telas/Log";
import { Login } from "./telas/Login";
import { Novidades } from "./telas/Novidades";
import { PainelGeral } from "./telas/Painel";
import { Orcamentos } from "./telas/Orcamentos";
import { Pessoas } from "./telas/Pessoas";
import { Convite, Redefinicao } from "./telas/Publicas";
import { Titulares } from "./telas/Titulares";

function ExigirLogin() {
  const { me, carregando, expirou } = useSessao();
  const local = useLocation();
  if (carregando) return <p className="vazio">Carregando…</p>;
  if (!me) {
    // Guarda a rota atual para voltar a ela depois do login.
    const estado: EstadoLogin = { de: local.pathname + local.search, expirou };
    return <Navigate to="/login" replace state={estado} />;
  }
  return <Outlet />;
}

function Inicio() {
  const { usuario, permissoes } = useMe();
  return <Navigate to={rotaInicial(permissoes, usuario.papel)} replace />;
}

export function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/convite/:token" element={<Convite />} />
        <Route path="/redefinicao/:token" element={<Redefinicao />} />
        <Route element={<ExigirLogin />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Inicio />} />
            <Route path="/painel" element={<PainelGeral />} />
            <Route path="/analises" element={<Analises />} />
            <Route path="/lancamentos" element={<Lancamentos />} />
            <Route path="/categorias" element={<Categorias />} />
            <Route path="/contas" element={<Contas />} />
            <Route path="/contatos" element={<Contatos />} />
            <Route path="/orcamentos" element={<Orcamentos />} />
            <Route path="/inativos" element={<Inativos />} />
            <Route path="/pessoas" element={<Pessoas />} />
            <Route path="/log" element={<Log />} />
            <Route path="/titulares" element={<Titulares />} />
            <Route path="/novidades" element={<Novidades />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BotaoSuporte />
    </>
  );
}
