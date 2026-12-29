import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

export const URL_TEST = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/mipase_test";

/** Borra y recrea la base de tests. Se niega a tocar una base que no sea de tests. */
export default async function preparar() {
  if (!/_test(\?|$)/.test(URL_TEST)) throw new Error("TEST_DATABASE_URL tiene que apuntar a una base terminada en _test");
  const c = postgres(URL_TEST, { max: 1, onnotice: () => {} });
  await c`drop schema if exists drizzle cascade`;
  await c`drop schema public cascade`;
  await c`create schema public`;
  await migrate(drizzle(c), { migrationsFolder: "./migraciones" });
  await c.end();
}
