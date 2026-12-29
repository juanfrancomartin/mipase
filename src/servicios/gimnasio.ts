import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { alumnos, gimnasios, planes, usuarios } from "@/db/esquema";
import { ErrorUsuario, esDuplicado } from "@/lib/errores";

export type DatosGimnasio = { nombre: string; alias: string; titular: string | null; diaVencimiento: number };

export async function crearGimnasio(bd: Db, usuarioId: string, d: DatosGimnasio, plan: { nombre: string; precio: number }) {
  return bd.transaction(async (tx) => {
    const [u] = await tx.select().from(usuarios).where(eq(usuarios.id, usuarioId)).for("update");
    if (!u) throw new ErrorUsuario("Volvé a ingresar.");
    if (u.gimnasioId) return u.gimnasioId;
    const [g] = await tx.insert(gimnasios).values(d).returning({ id: gimnasios.id });
    await tx.update(usuarios).set({ gimnasioId: g!.id }).where(and(eq(usuarios.id, usuarioId), isNull(usuarios.gimnasioId)));
    await tx.insert(planes).values({ gimnasioId: g!.id, ...plan });
    return g!.id;
  });
}

export const obtenerGimnasio = async (bd: Db, id: string) => (await bd.query.gimnasios.findFirst({ where: eq(gimnasios.id, id) }))!;
export const guardarGimnasio = (bd: Db, id: string, d: DatosGimnasio) => bd.update(gimnasios).set(d).where(eq(gimnasios.id, id));

export const planesActivos = (bd: Db, gimnasioId: string) =>
  bd.select({
    id: planes.id, nombre: planes.nombre, precio: planes.precio,
    alumnos: sql<number>`(select count(*) from alumnos a where a.plan_id = "planes"."id" and a.estado = 'activo')`.mapWith(Number),
  }).from(planes).where(and(eq(planes.gimnasioId, gimnasioId), eq(planes.activo, true))).orderBy(asc(planes.precio), asc(planes.nombre));

export async function guardarPlan(bd: Db, gimnasioId: string, d: { id?: string; nombre: string; precio: number }) {
  try {
    if (d.id) await bd.update(planes).set({ nombre: d.nombre, precio: d.precio }).where(and(eq(planes.id, d.id), eq(planes.gimnasioId, gimnasioId)));
    else await bd.insert(planes).values({ gimnasioId, nombre: d.nombre, precio: d.precio });
  } catch (e) {
    if (esDuplicado(e, "planes_nombre_activo")) throw new ErrorUsuario("Ya tenés un plan con ese nombre.");
    throw e;
  }
}

export async function quitarPlan(bd: Db, gimnasioId: string, planId: string) {
  await bd.transaction(async (tx) => {
    const [plan] = await tx.select().from(planes).where(and(eq(planes.id, planId), eq(planes.gimnasioId, gimnasioId))).for("update");
    if (!plan) return;
    const [uso] = await tx.select({ n: count() }).from(alumnos).where(and(eq(alumnos.planId, planId), eq(alumnos.estado, "activo")));
    if (uso!.n) throw new ErrorUsuario("Hay alumnos con este plan. Pasalos a otro antes de quitarlo.");
    const [activos] = await tx.select({ n: count() }).from(planes).where(and(eq(planes.gimnasioId, gimnasioId), eq(planes.activo, true)));
    if (activos!.n <= 1) throw new ErrorUsuario("Tiene que quedar al menos un plan.");
    await tx.update(planes).set({ activo: false }).where(eq(planes.id, planId));
  });
}
