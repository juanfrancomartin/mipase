import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Conexion, Db } from "@/db";
import { alumnos, asignaciones, auditoria, cobrosManuales, cuotas } from "@/db/esquema";
import { pesos } from "@/dominio/dinero";
import { estadoCuota } from "@/dominio/cuota";
import { hoy as hoyAr, nombrePeriodo, periodoDe } from "@/dominio/fechas";
import { ErrorUsuario } from "@/lib/errores";

export type Autor = { gimnasioId: string; usuarioId: string | null };

export const auditar = (c: Conexion, a: Autor, accion: string, detalle: Record<string, unknown>) =>
  c.insert(auditoria).values({ gimnasioId: a.gimnasioId, usuarioId: a.usuarioId, accion, detalle });

/**
 * Crea las cuotas del mes que falten. Se puede ejecutar las veces que haga falta:
 * cada alumno tiene como máximo una cuota por mes.
 */
export async function generarCuotas(c: Conexion, opciones: { hoy?: string; gimnasioId?: string; alumnoIds?: string[] } = {}) {
  if (opciones.alumnoIds?.length === 0) return 0;
  const hoy = opciones.hoy ?? hoyAr();
  const periodo = periodoDe(hoy);
  const filtros = [
    opciones.gimnasioId ? sql`and a.gimnasio_id = ${opciones.gimnasioId}` : sql``,
    opciones.alumnoIds ? sql`and ${inArray(sql`a.id`, opciones.alumnoIds)}` : sql``,
  ];
  const r = await c.execute(sql`
    insert into cuotas (gimnasio_id, alumno_id, periodo, concepto, monto, vencimiento)
    select a.gimnasio_id, a.id, ${periodo}::date, p.nombre, p.precio,
           greatest(${periodo}::date + (g.dia_vencimiento - 1), ${hoy}::date)
    from alumnos a
    join planes p on p.id = a.plan_id
    join gimnasios g on g.id = a.gimnasio_id
    where a.estado = 'activo' and a.cobrar_desde <= ${periodo}::date ${filtros[0]} ${filtros[1]}
    on conflict (alumno_id, periodo) do nothing`);
  return r.count;
}

// "cuotas"."id" va literal: Drizzle omite la tabla en consultas simples y dentro de la subconsulta sería ambiguo.
const pagadoSql = sql<number>`coalesce((select sum(x.monto) from asignaciones x where x.cuota_id = "cuotas"."id" and x.deshecha_en is null), 0)`.mapWith(Number);

async function bloquearCuota(tx: Conexion, gimnasioId: string, cuotaId: string) {
  const [cuota] = await tx.select().from(cuotas).where(and(eq(cuotas.id, cuotaId), eq(cuotas.gimnasioId, gimnasioId))).for("update");
  if (!cuota) throw new ErrorUsuario("No encontramos esa cuota.");
  const [suma] = await tx.select({ pagado: sql<number>`coalesce(sum(${asignaciones.monto}), 0)`.mapWith(Number) })
    .from(asignaciones).where(and(eq(asignaciones.cuotaId, cuotaId), isNull(asignaciones.deshechaEn)));
  return { ...cuota, pagado: suma!.pagado };
}

/** `id` lo genera la pantalla: si el pedido llega dos veces, se registra una sola. */
export async function registrarCobro(bd: Db, autor: Autor, d: { id: string; cuotaId: string; monto: number; medio: "efectivo" | "otro"; fecha: string }) {
  if (d.monto <= 0) throw new ErrorUsuario("El monto tiene que ser mayor a cero.");
  if (d.fecha > hoyAr()) throw new ErrorUsuario("La fecha no puede ser futura.");
  await bd.transaction(async (tx) => {
    const cuota = await bloquearCuota(tx, autor.gimnasioId, d.cuotaId);
    const previo = await tx.query.cobrosManuales.findFirst({ where: and(eq(cobrosManuales.id, d.id), eq(cobrosManuales.gimnasioId, autor.gimnasioId)) });
    if (previo) return;
    if (cuota.anuladaEn) throw new ErrorUsuario("Esa cuota está anulada.");
    const saldo = cuota.monto - cuota.pagado;
    if (saldo <= 0) throw new ErrorUsuario("Esa cuota ya está pagada.");
    if (d.monto > saldo) throw new ErrorUsuario(`El monto supera lo que falta pagar (${pesos(saldo)}).`);
    await tx.insert(cobrosManuales).values({ id: d.id, gimnasioId: autor.gimnasioId, alumnoId: cuota.alumnoId, medio: d.medio, monto: d.monto, fecha: d.fecha });
    await tx.insert(asignaciones).values({ gimnasioId: autor.gimnasioId, cuotaId: cuota.id, cobroManualId: d.id, monto: d.monto });
    await auditar(tx, autor, "cobro_registrado", { cobroId: d.id, cuotaId: cuota.id, monto: d.monto });
  });
}

export async function anularCobro(bd: Db, autor: Autor, cobroId: string) {
  await bd.transaction(async (tx) => {
    const [cobro] = await tx.update(cobrosManuales).set({ anuladoEn: new Date() })
      .where(and(eq(cobrosManuales.id, cobroId), eq(cobrosManuales.gimnasioId, autor.gimnasioId), isNull(cobrosManuales.anuladoEn))).returning();
    if (!cobro) return;
    await tx.update(asignaciones).set({ deshechaEn: new Date() }).where(and(eq(asignaciones.cobroManualId, cobroId), isNull(asignaciones.deshechaEn)));
    await auditar(tx, autor, "cobro_anulado", { cobroId });
  });
}

export async function editarCuota(bd: Db, autor: Autor, cuotaId: string, d: { monto: number; vencimiento: string }) {
  await bd.transaction(async (tx) => {
    const cuota = await bloquearCuota(tx, autor.gimnasioId, cuotaId);
    if (cuota.anuladaEn) throw new ErrorUsuario("Esa cuota está anulada.");
    if (d.monto < cuota.pagado) throw new ErrorUsuario(`Ya se pagaron ${pesos(cuota.pagado)}: el monto no puede ser menor.`);
    await tx.update(cuotas).set(d).where(eq(cuotas.id, cuotaId));
    await auditar(tx, autor, "cuota_editada", { cuotaId, antes: { monto: cuota.monto, vencimiento: cuota.vencimiento }, despues: d });
  });
}

export async function anularCuota(bd: Db, autor: Autor, cuotaId: string, anular: boolean) {
  await bd.transaction(async (tx) => {
    const cuota = await bloquearCuota(tx, autor.gimnasioId, cuotaId);
    if (anular && cuota.pagado > 0) throw new ErrorUsuario("Esa cuota tiene pagos. Anulá primero los cobros.");
    await tx.update(cuotas).set({ anuladaEn: anular ? new Date() : null }).where(eq(cuotas.id, cuotaId));
    await auditar(tx, autor, anular ? "cuota_anulada" : "cuota_restaurada", { cuotaId });
  });
}

export async function cuotasDelAlumno(c: Conexion, gimnasioId: string, alumnoId: string) {
  const hoy = hoyAr();
  const filas = await c.select({
    id: cuotas.id, periodo: cuotas.periodo, concepto: cuotas.concepto, monto: cuotas.monto,
    vencimiento: cuotas.vencimiento, anuladaEn: cuotas.anuladaEn, pagado: pagadoSql,
  }).from(cuotas).where(and(eq(cuotas.gimnasioId, gimnasioId), eq(cuotas.alumnoId, alumnoId))).orderBy(desc(cuotas.periodo));
  return filas.map(({ anuladaEn, ...f }) => ({
    ...f, titulo: nombrePeriodo(f.periodo), saldo: anuladaEn ? 0 : f.monto - f.pagado,
    estado: estadoCuota({ ...f, anulada: !!anuladaEn }, hoy),
  }));
}
export type CuotaVista = Awaited<ReturnType<typeof cuotasDelAlumno>>[number];

export async function pagosDelAlumno(c: Conexion, gimnasioId: string, alumnoId: string) {
  return c.select({
    id: cobrosManuales.id, monto: asignaciones.monto, fecha: cobrosManuales.fecha, medio: cobrosManuales.medio, periodo: cuotas.periodo,
  }).from(asignaciones)
    .innerJoin(cobrosManuales, eq(cobrosManuales.id, asignaciones.cobroManualId))
    .innerJoin(cuotas, eq(cuotas.id, asignaciones.cuotaId))
    .where(and(eq(cuotas.gimnasioId, gimnasioId), eq(cuotas.alumnoId, alumnoId), isNull(asignaciones.deshechaEn)))
    .orderBy(desc(cobrosManuales.fecha), desc(asignaciones.creadoEn));
}

/** Alumnos activos con su deuda, los más atrasados primero. */
export async function cuentasDelGimnasio(c: Conexion, gimnasioId: string) {
  const hoy = hoyAr();
  const deuda = sql<number>`coalesce(sum(s.saldo), 0)`.mapWith(Number);
  const vence = sql<string | null>`min(s.vencimiento) filter (where s.saldo > 0)`;
  const filas = await c.select({
    id: alumnos.id, nombre: alumnos.nombre, apellido: alumnos.apellido, telefono: alumnos.telefono, versionLink: alumnos.versionLink, deuda, vence,
  }).from(alumnos).leftJoin(sql`(
      select q.alumno_id, q.vencimiento,
             q.monto - coalesce(sum(x.monto) filter (where x.deshecha_en is null), 0) as saldo
      from cuotas q left join asignaciones x on x.cuota_id = q.id
      where q.gimnasio_id = ${gimnasioId} and q.anulada_en is null group by q.id) s`, sql`s.alumno_id = ${alumnos.id}`)
    .where(and(eq(alumnos.gimnasioId, gimnasioId), eq(alumnos.estado, "activo")))
    .groupBy(alumnos.id).orderBy(sql`${vence} nulls last`, alumnos.apellido, alumnos.nombre);
  return filas.map((f) => ({
    ...f, estado: f.deuda <= 0 ? ("al_dia" as const) : f.vence! < hoy ? ("vencido" as const) : ("debe" as const),
  }));
}

export async function resumenDelMes(c: Conexion, gimnasioId: string) {
  const [r] = await c.select({
    total: sql<number>`coalesce(sum(${cuotas.monto}), 0)`.mapWith(Number),
    pagado: sql<number>`coalesce(sum(${pagadoSql}), 0)`.mapWith(Number),
  }).from(cuotas).where(and(eq(cuotas.gimnasioId, gimnasioId), eq(cuotas.periodo, periodoDe(hoyAr())), isNull(cuotas.anuladaEn)));
  return r!;
}
