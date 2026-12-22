import { useId } from "react";

export interface Opcao<T extends string = string> {
  id: T;
  nome: string;
}

/** Acima disso, chips viram uma parede: a escolha passa a ser uma lista. */
const MAX_CHIPS = 8;

/** Escolha de uma opção: chips quando são poucas, lista suspensa quando são muitas. */
export function Escolha({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: Opcao[];
  valor: string;
  aoMudar: (id: string) => void;
}) {
  const nome = useId();
  if (opcoes.length > MAX_CHIPS) {
    return (
      <label className="campo">
        {rotulo}
        <select value={valor} onChange={(e) => aoMudar(e.target.value)} required>
          <option value="" disabled>
            Escolha
          </option>
          {opcoes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <fieldset className="cp">
      <legend>{rotulo}</legend>
      <div className="chips">
        {opcoes.map((o) => (
          <label key={o.id} className="chip">
            <input type="radio" name={nome} checked={valor === o.id} onChange={() => aoMudar(o.id)} />
            {o.nome}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Chave de duas a quatro posições. */
export function Chave<T extends string>({
  rotulo,
  mostrarRotulo = true,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  mostrarRotulo?: boolean;
  opcoes: Opcao<T>[];
  valor: T;
  aoMudar: (id: T) => void;
}) {
  const nome = useId();
  return (
    <fieldset className="cp">
      <legend className={mostrarRotulo ? undefined : "so-leitor"}>{rotulo}</legend>
      <div className="duo">
        {opcoes.map((o) => (
          <label key={o.id}>
            <input type="radio" name={nome} checked={valor === o.id} onChange={() => aoMudar(o.id)} />
            {o.nome}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
