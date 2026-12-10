import { describe, expect, it } from "vitest";
import { convitesDeTitular, textoUso, type ConviteAdmin } from "./titulares";

const convite = (o: Partial<ConviteAdmin>): ConviteAdmin => ({
  id: Math.random().toString(36),
  email: "a@x.com",
  papel: "titular",
  nomeTitular: "Espaço",
  expiraEm: "2026-12-20T12:00:00Z",
  status: "pendente",
  ...o,
});

describe("convitesDeTitular", () => {
  it("deixa só convites de titular não usados, o mais recente de cada e-mail", () => {
    const lista = [
      convite({ id: "novo", email: "a@x.com", status: "pendente" }),
      convite({ id: "velho", email: "a@x.com", status: "expirado" }),
      convite({ id: "vinc", email: "b@x.com", papel: "vinculado" }),
      convite({ id: "aceito", email: "c@x.com", status: "usado" }),
      convite({ id: "aceito-antes", email: "c@x.com", status: "expirado" }),
      convite({ id: "cancelado", email: "d@x.com", status: "revogado" }),
    ];
    expect(convitesDeTitular(lista).map((c) => c.id)).toEqual(["novo", "cancelado"]);
  });
});

describe("textoUso", () => {
  it("mostra desde quando, o último acesso e os logins", () => {
    const t = textoUso({ usaDesde: "2026-12-01T15:00:00Z", ultimoLogin: "2026-12-10T17:30:00Z", totalLogins: 8 });
    expect(t).toMatch(/^Usa desde \d{2}\/\d{2}\/2026 · último acesso .+ · 8 logins$/);
  });
  it("avisa quem nunca entrou e usa singular para um login", () => {
    expect(textoUso({ usaDesde: "2026-12-01T15:00:00Z", ultimoLogin: null, totalLogins: 0 })).toMatch(/nunca entrou$/);
    expect(textoUso({ usaDesde: "2026-12-01T15:00:00Z", ultimoLogin: "2026-12-02T15:00:00Z", totalLogins: 1 })).toMatch(/1 login$/);
    expect(textoUso({ usaDesde: null, ultimoLogin: null, totalLogins: 0 })).toBe("Sem usuário dono");
  });
});
