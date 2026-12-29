import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { alumnoDeSesion, cerrarSesion, DIAS_SESION, usuarioDeSesion } from "@/servicios/acceso";

const COOKIE = { dueno: "mp_dueno", alumno: "mp_alumno" } as const;
type Tipo = keyof typeof COOKIE;

export async function guardarSesion(tipo: Tipo, token: string) {
  (await cookies()).set(COOKIE[tipo], token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DIAS_SESION[tipo] * 86_400,
  });
}

export async function salirDe(tipo: Tipo) {
  const c = await cookies();
  const token = c.get(COOKIE[tipo])?.value;
  if (token) await cerrarSesion(db(), token);
  c.delete(COOKIE[tipo]);
}

export const usuarioActual = cache(async () => {
  const token = (await cookies()).get(COOKIE.dueno)?.value;
  return token ? usuarioDeSesion(db(), token) : null;
});

export const alumnoActual = cache(async () => {
  const token = (await cookies()).get(COOKIE.alumno)?.value;
  return token ? alumnoDeSesion(db(), token) : null;
});

/** Toda pantalla y acción del dueño empieza acá: de esta función sale el único gimnasio que puede tocar. */
export async function exigirDueno() {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (!u.gimnasioId) redirect("/crear");
  return { usuarioId: u.id, gimnasioId: u.gimnasioId, email: u.email };
}

export async function ipCliente() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}
