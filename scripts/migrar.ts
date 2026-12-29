import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { opcionesPostgres } from "../src/db/index";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL. Cargala en Vercel → Settings → Environment Variables (o en .env.local) y volvé a desplegar.");
  process.exit(1);
}
const cliente = postgres(url, { ...opcionesPostgres(url), max: 1, onnotice: () => {} });
await migrate(drizzle(cliente), { migrationsFolder: "./migraciones" });
await cliente.end();
console.log("Base de datos al día.");
