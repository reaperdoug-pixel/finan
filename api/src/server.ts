import { buildApp } from "./app.js";
import { createDb, createPool } from "./db/client.js";
import { loadEnv, requireEnv } from "./env.js";
import { lerSuporte } from "./suporte.js";
import { lerProxiesConfiaveis } from "./proxy.js";

loadEnv();

const port = Number(process.env.API_PORT ?? 3000);
const producao = process.env.NODE_ENV === "production";
const app = buildApp({
  db: createDb(createPool(requireEnv("DATABASE_URL"))),
  segredoSessao: requireEnv("SESSION_SECRET"),
  origemApp: process.env.APP_ORIGIN ?? "http://localhost:5173",
  producao,
  proxiesConfiaveis: lerProxiesConfiaveis(process.env.TRUST_PROXY),
  suporte: lerSuporte(process.env.SUPORTE_NOME, process.env.SUPORTE_WHATSAPP),
});

// Escuta só em loopback: o acesso externo passa pelo proxy (Caddy) com HTTPS.
app.listen({ port, host: "127.0.0.1" }).catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
