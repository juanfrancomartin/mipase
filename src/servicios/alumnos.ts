import { and, asc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import type { Conexion, Db } from "@/db";
import { alumnos, cuotas, planes, sesiones } from "@/db/esquema";
import { hoy, periodoDe, sumarMeses } from "@/dominio/fechas";
import { mismoNombre, type FilaAlumno } from "@/dominio/planilla";
import { ErrorUsuario, esDuplicado } from "@/lib/errores";
import { auditar, generarCuotas, type Autor } from "./cuotas";

export type DatosAlumno = { nombre: string; apellido: string; dni: string; telefono: string | null; email: string | null; planId: string };

async function planDelGimnasio(c: Conexion, gimnasioId: string, planId: string) {
  // El bloqueo impide que otro pedido quite el plan mientras lo asignamos.
  const [plan] = await c.select().from(planes).where(and(eq(planes.id, planId), eq(planes.gimnasioId, gimnasioId), eq(planes.activo, true))).for("share");
  if (!plan) throw new ErrorUsuario("Elegí un plan.");
  return plan;
}

const dniRepetido = (e: unknown): never => {
  if (esDuplicado(e, "alumnos_gimnasio_dni")) throw new ErrorUsuario("Ya hay un alumno con ese DNI (puede estar dado de baja).");
  throw e;
};

export async function crearAlumno(bd: Db, autor: Autor, d: DatosAlumno, primeraCuota: { cobrar: false } | { cobrar: true; monto: number }) {
  return bd.transaction(async (tx) => {
    await planDelGimnasio(tx, autor.gimnasioId, d.planId);
    const periodo = periodoDe(hoy());
    const [a] = await tx.insert(alumnos).values({
      ...d, gimnasioId: autor.gimnasioId, cobrarDesde: primeraCuota.cobrar ? periodo : sumarMeses(periodo, 1),
    }).returning({ id: alumnos.id });
    if (primeraCuota.cobrar) {
      await generarCuotas(tx, { gimnasioId: autor.gimnasioId, alumnoIds: [a!.id] });
      await tx.update(cuotas).set({ monto: primeraCuota.monto }).where(eq(cuotas.alumnoId, a!.id));
    }
    return a!.id;
  }).catch(dniRepetido);
}

export async function editarAlumno(bd: Db, autor: Autor, alumnoId: string, d: DatosAlumno) {
  await bd.transaction(async (tx) => {
    await planDelGimnasio(tx, autor.gimnasioId, d.planId);
    await tx.update(alumnos).set(d).where(and(eq(alumnos.id, alumnoId), eq(alumnos.gimnasioId, autor.gimnasioId)));
  }).catch(dniRepetido);
}

/** La baja conserva el historial. Las cuotas sin ningún pago se pueden perdonar en el mismo paso. */
export async function darDeBaja(bd: Db, autor: Autor, alumnoId: string, anularPendientes: boolean) {
  await bd.transaction(async (tx) => {
    const [a] = await tx.update(alumnos).set({ estado: "baja" })
      .where(and(eq(alumnos.id, alumnoId), eq(alumnos.gimnasioId, autor.gimnasioId), eq(alumnos.estado, "activo"))).returning({ id: alumnos.id });
    if (!a) return;
    await tx.delete(sesiones).where(eq(sesiones.alumnoId, alumnoId));
    if (anularPendientes) {
      // Mismo bloqueo que usa registrarCobro: no se anula una cuota que se está cobrando.
      const pendientes = await tx.select({ id: cuotas.id }).from(cuotas)
        .where(and(eq(cuotas.alumnoId, alumnoId), isNull(cuotas.anuladaEn), gt(cuotas.monto, 0))).orderBy(cuotas.id).for("update");
      if (pendientes.length) await tx.update(cuotas).set({ anuladaEn: new Date() }).where(and(
        inArray(cuotas.id, pendientes.map((p) => p.id)),
        sql`not exists (select 1 from asignaciones x where x.cuota_id = "cuotas"."id" and x.deshecha_en is null)`));
    }
    await auditar(tx, autor, "alumno_baja", { alumnoId, anularPendientes });
  });
}

export async function reactivar(bd: Db, autor: Autor, alumnoId: string) {
  await bd.transaction(async (tx) => {
    const [a] = await tx.select().from(alumnos).where(and(eq(alumnos.id, alumnoId), eq(alumnos.gimnasioId, autor.gimnasioId))).for("update");
    if (!a || a.estado === "activo") return;
    const plan = await tx.query.planes.findFirst({ where: eq(planes.id, a.planId) });
    if (!plan?.activo) throw new ErrorUsuario("Su plan ya no existe. Editá al alumno y elegí otro antes de reactivarlo.");
    await tx.update(alumnos).set({ estado: "activo", cobrarDesde: periodoDe(hoy()) }).where(eq(alumnos.id, alumnoId));
    // Si la baja anuló la cuota de este mes, vuelve a deberla.
    await tx.update(cuotas).set({ anuladaEn: null }).where(and(eq(cuotas.alumnoId, alumnoId), eq(cuotas.periodo, periodoDe(hoy()))));
    await generarCuotas(tx, { gimnasioId: autor.gimnasioId, alumnoIds: [alumnoId] });
    await auditar(tx, autor, "alumno_reactivado", { alumnoId });
  });
}

export async function renovarLink(bd: Db, autor: Autor, alumnoId: string) {
  await bd.transaction(async (tx) => {
    const [a] = await tx.update(alumnos).set({ versionLink: sql`${alumnos.versionLink} + 1`, intentosDni: 0, bloqueadoHasta: null })
      .where(and(eq(alumnos.id, alumnoId), eq(alumnos.gimnasioId, autor.gimnasioId))).returning({ id: alumnos.id });
    if (!a) return;
    await tx.delete(sesiones).where(eq(sesiones.alumnoId, alumnoId));
    await auditar(tx, autor, "link_renovado", { alumnoId });
  });
}

export const obtenerAlumno = async (bd: Db, gimnasioId: string, alumnoId: string) => {
  const [a] = await bd.select({ alumno: alumnos, plan: { nombre: planes.nombre, precio: planes.precio } }).from(alumnos)
    .innerJoin(planes, eq(planes.id, alumnos.planId)).where(and(eq(alumnos.id, alumnoId), eq(alumnos.gimnasioId, gimnasioId)));
  return a ? { ...a.alumno, plan: a.plan } : null;
};

export const listarBajas = (bd: Db, gimnasioId: string) =>
  bd.select({ id: alumnos.id, nombre: alumnos.nombre, apellido: alumnos.apellido }).from(alumnos)
    .where(and(eq(alumnos.gimnasioId, gimnasioId), eq(alumnos.estado, "baja"))).orderBy(asc(alumnos.apellido), asc(alumnos.nombre));

/** Agrega los alumnos nuevos. Los que ya existen (mismo DNI) no se tocan. */
export async function importarAlumnos(bd: Db, autor: Autor, filas: FilaAlumno[], planPorDefecto: string, cobrarEsteMes: boolean) {
  return bd.transaction(async (tx) => {
    await planDelGimnasio(tx, autor.gimnasioId, planPorDefecto);
    const disponibles = await tx.select().from(planes).where(and(eq(planes.gimnasioId, autor.gimnasioId), eq(planes.activo, true))).for("share");
    const periodo = periodoDe(hoy());
    const nuevos: { id: string }[] = [];
    for (let i = 0; i < filas.length; i += 500)
      nuevos.push(...await tx.insert(alumnos).values(filas.slice(i, i + 500).map(({ plan, ...f }) => ({
        ...f, gimnasioId: autor.gimnasioId, cobrarDesde: cobrarEsteMes ? periodo : sumarMeses(periodo, 1),
        planId: (plan && disponibles.find((p) => mismoNombre(p.nombre, plan))?.id) || planPorDefecto,
      }))).onConflictDoNothing({ target: [alumnos.gimnasioId, alumnos.dni] }).returning({ id: alumnos.id }));
    if (cobrarEsteMes) await generarCuotas(tx, { gimnasioId: autor.gimnasioId, alumnoIds: nuevos.map((n) => n.id) });
    await auditar(tx, autor, "alumnos_importados", { nuevos: nuevos.length, recibidos: filas.length });
    return { nuevos: nuevos.length, existentes: filas.length - nuevos.length };
  });
}
