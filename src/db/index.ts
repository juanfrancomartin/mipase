import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as esquema from "./esquema";

export type Db = PostgresJsDatabase<typeof esquema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Conexion = Db | Tx;

export function opcionesPostgres(url: string) {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  // `prepare: false`: el pooler de Supabase en modo transacción no admite sentencias preparadas.
  return { prepare: false, ssl: local ? false : ("require" as const), idle_timeout: 20 };
}

const global_ = globalThis as unknown as { __db?: Db };

/** Conexión perezosa: `next build` no necesita la base para compilar. */
export function db(): Db {
  if (!global_.__db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Falta la variable DATABASE_URL");
    global_.__db = drizzle(postgres(url, { ...opcionesPostgres(url), max: 5 }), { schema: esquema });
  }
  return global_.__db;
}
