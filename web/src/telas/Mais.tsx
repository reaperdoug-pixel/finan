import { Link } from "react-router-dom";
import { Icone } from "../componentes/Icones";
import { secoes } from "../secoes";
import { useMe } from "../sessao";

/** Tudo que não é do dia a dia: cadastros, acesso e histórico. */
export function Mais() {
  const { usuario, permissoes } = useMe();
  return (
    <div className="pg junta">
      <h1>Mais</h1>
      <ul className="hub">
        {secoes(permissoes, usuario.papel).outras.map((s) => (
          <li key={s.para}>
            <Link to={s.para} className="lin">
              <Icone nome={s.icone} />
              <span className="tx">
                <b>{s.nome}</b>
                <small>{s.descricao}</small>
              </span>
              <Icone nome="seta-dir" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
