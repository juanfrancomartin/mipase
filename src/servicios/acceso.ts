import { and, count, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { alumnos, codigosIngreso, sesiones, usuarios } from "@/db/esquema";
import { hashCodigo, hashIp, hashToken, idDeToken, iguales, nuevoCodigo, nuevoToken, tokenValido } from "@/lib/cripto";
import { ErrorUsuario } from "@/lib/errores";

const MINUTO = 60_000, DIA = 86_400_000;
const enTiempo = (ms: number) => new Date(Date.now() + ms);
export const DIAS_SESION = { dueno: 90, alumno: 365 };

export async function pedirCodigo(bd: Db, email: string, ip: string, enviar: (codigo: string) => Promise<void>) {
  const ipHash = hashIp(ip), haceUnaHora = enTiempo(-60 * MINUTO);
  const codigo = nuevoCodigo();
  const id = await bd.transaction(async (tx) => {
    // El bloqueo por email evita saltearse el límite con pedidos simultáneos.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${email}, 0))`);
    const [porEmail] = await tx.select({ n: count() }).from(codigosIngreso)
      .where(and(eq(codigosIngreso.email, email), gt(codigosIngreso.creadoEn, haceUnaHora)));
    const [porIp] = await tx.select({ n: count() }).from(codigosIngreso)
      .where(and(eq(codigosIngreso.ipHash, ipHash), gt(codigosIngreso.creadoEn, haceUnaHora)));
    if (porEmail!.n >= 5 || porIp!.n >= 20) throw new ErrorUsuario("Pediste muchos códigos. Esperá un rato y probá de nuevo.");
    const [fila] = await tx.insert(codigosIngreso)
      .values({ email, ipHash, codigoHash: hashCodigo(email, codigo), venceEn: enTiempo(10 * MINUTO) }).returning({ id: codigosIngreso.id });
    return fila!.id;
  });
  try { await enviar(codigo); }
  catch (e) { await bd.delete(codigosIngreso).where(eq(codigosIngreso.id, id)); throw e; }
}

/** Devuelve el token de sesión si el código es correcto. Cada código admite 5 intentos y un solo uso. */
export async function ingresarConCodigo(bd: Db, email: string, codigo: string) {
  const [ultimo] = await bd.select({ id: codigosIngreso.id }).from(codigosIngreso)
    .where(and(eq(codigosIngreso.email, email), isNull(codigosIngreso.usadoEn), gt(codigosIngreso.venceEn, new Date())))
    .orderBy(sql`${codigosIngreso.creadoEn} desc`).limit(1);
  const [intento] = ultimo
    ? await bd.update(codigosIngreso).set({ intentos: sql`${codigosIngreso.intentos} + 1` })
        .where(and(eq(codigosIngreso.id, ultimo.id), lt(codigosIngreso.intentos, 5))).returning()
    : [];
  if (!intento) throw new ErrorUsuario("El código venció. Pedí uno nuevo.");
  if (!iguales(intento.codigoHash, hashCodigo(email, codigo))) throw new ErrorUsuario("El código no es correcto.");
  return bd.transaction(async (tx) => {
    const usado = await tx.update(codigosIngreso).set({ usadoEn: new Date() })
      .where(and(eq(codigosIngreso.id, intento.id), isNull(codigosIngreso.usadoEn))).returning({ id: codigosIngreso.id });
    if (!usado.length) throw new ErrorUsuario("El código venció. Pedí uno nuevo.");
    const [usuario] = await tx.insert(usuarios).values({ email })
      .onConflictDoUpdate({ target: usuarios.email, set: { email } }).returning({ id: usuarios.id });
    const token = nuevoToken();
    await tx.insert(sesiones).values({ tokenHash: hashToken(token), usuarioId: usuario!.id, venceEn: enTiempo(DIAS_SESION.dueno * DIA) });
    return token;
  });
}

/** El alumno al que pertenece un link vigente, o null. */
export async function alumnoDelLink(bd: Db, token: string) {
  const id = idDeToken(token);
  if (!id) return null;
  const alumno = await bd.query.alumnos.findFirst({ where: eq(alumnos.id, id) });
  return alumno && alumno.estado === "activo" && tokenValido(token, alumno.id, alumno.versionLink) ? alumno : null;
}

/** El link solo no alcanza en un celular nuevo: también pide los últimos 4 números del DNI. */
export async function ingresarAlumno(bd: Db, token: string, ultimos4: string) {
  const alumno = await alumnoDelLink(bd, token);
  if (!alumno) throw new ErrorUsuario("Este link ya no sirve. Pedile uno nuevo a tu gimnasio.");
  const ahora = new Date();
  // Cuenta el intento antes de comparar, para que pedidos simultáneos no eludan el límite.
  const [intento] = await bd.update(alumnos).set({
    intentosDni: sql`case when ${alumnos.bloqueadoHasta} is not null then 1 else ${alumnos.intentosDni} + 1 end`,
    bloqueadoHasta: sql`case when ${alumnos.bloqueadoHasta} is null and ${alumnos.intentosDni} >= 4 then now() + interval '1 hour' end`,
  }).where(and(eq(alumnos.id, alumno.id), or(isNull(alumnos.bloqueadoHasta), lt(alumnos.bloqueadoHasta, ahora)))).returning({ id: alumnos.id });
  if (!intento) throw new ErrorUsuario("Hubo varios intentos fallidos. Probá de nuevo en una hora.");
  if (!iguales(alumno.dni.slice(-4), ultimos4)) throw new ErrorUsuario("Esos números no coinciden con tu DNI.");
  await bd.update(alumnos).set({ intentosDni: 0, bloqueadoHasta: null }).where(eq(alumnos.id, alumno.id));
  const sesion = nuevoToken();
  await bd.insert(sesiones).values({ tokenHash: hashToken(sesion), alumnoId: alumno.id, venceEn: enTiempo(DIAS_SESION.alumno * DIA) });
  return sesion;
}

export async function usuarioDeSesion(bd: Db, token: string) {
  const [u] = await bd.select({ id: usuarios.id, email: usuarios.email, gimnasioId: usuarios.gimnasioId }).from(sesiones)
    .innerJoin(usuarios, eq(usuarios.id, sesiones.usuarioId))
    .where(and(eq(sesiones.tokenHash, hashToken(token)), gt(sesiones.venceEn, new Date())));
  return u ?? null;
}

export async function alumnoDeSesion(bd: Db, token: string) {
  const [a] = await bd.select({ id: alumnos.id, gimnasioId: alumnos.gimnasioId, nombre: alumnos.nombre }).from(sesiones)
    .innerJoin(alumnos, eq(alumnos.id, sesiones.alumnoId))
    .where(and(eq(sesiones.tokenHash, hashToken(token)), gt(sesiones.venceEn, new Date()), eq(alumnos.estado, "activo")));
  return a ?? null;
}

export const cerrarSesion = (bd: Db, token: string) => bd.delete(sesiones).where(eq(sesiones.tokenHash, hashToken(token)));

export async function limpiarVencidos(bd: Db) {
  await bd.delete(sesiones).where(lt(sesiones.venceEn, new Date()));
  await bd.delete(codigosIngreso).where(lt(codigosIngreso.creadoEn, enTiempo(-DIA)));
}
