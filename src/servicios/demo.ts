import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { alumnos, asignaciones, cobrosManuales, cuotas, planes } from "@/db/esquema";
import { hoy, periodoDe, sumarDias, sumarMeses } from "@/dominio/fechas";
import { ErrorUsuario } from "@/lib/errores";
import type { Autor } from "./cuotas";

const PERSONAS = [
  "Martina Acosta", "Lautaro Benítez", "Camila Cabrera", "Joaquín Domínguez", "Sofía Escobar", "Tomás Ferreyra",
  "Valentina Giménez", "Bruno Herrera", "Julieta Ibarra", "Nicolás Juárez", "Agustina Ledesma", "Franco Medina",
];

/** Doce alumnos ficticios: unos al día, otros que deben y otros vencidos. */
export async function cargarDemo(bd: Db, autor: Autor) {
  const { gimnasioId } = autor;
  await bd.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${gimnasioId}, 1))`);
    if (await tx.query.alumnos.findFirst({ where: eq(alumnos.gimnasioId, gimnasioId) }))
      throw new ErrorUsuario("Los datos de demostración solo se cargan en un gimnasio sin alumnos.");
    const plan = await tx.query.planes.findFirst({ where: and(eq(planes.gimnasioId, gimnasioId), eq(planes.activo, true)) });
    if (!plan) throw new ErrorUsuario("Primero creá un plan.");
    const hoyEs = hoy(), este = periodoDe(hoyEs), anterior = sumarMeses(este, -1);
    for (const [i, persona] of PERSONAS.entries()) {
      const [nombre, apellido] = persona.split(" ") as [string, string];
      const [a] = await tx.insert(alumnos).values({
        gimnasioId, nombre, apellido, dni: String(30_100_200 + i * 713_311), planId: plan.id, cobrarDesde: anterior, esDemo: true,
      }).returning({ id: alumnos.id });
      const situacion = i % 4; // 0 y 1: al día · 2: debe este mes · 3: debe también el anterior
      for (const periodo of [anterior, este]) {
        const [q] = await tx.insert(cuotas).values({
          gimnasioId, alumnoId: a!.id, periodo, concepto: plan.nombre, monto: plan.precio,
          vencimiento: periodo === anterior ? sumarDias(anterior, 9) : sumarDias(hoyEs, 5),
        }).returning({ id: cuotas.id });
        if (plan.precio === 0 || situacion === 3 || (situacion === 2 && periodo === este)) continue;
        const [c] = await tx.insert(cobrosManuales).values({
          gimnasioId, alumnoId: a!.id, medio: i % 3 ? "efectivo" : "otro", monto: plan.precio,
          fecha: periodo === anterior ? sumarDias(anterior, 4) : hoyEs,
        }).returning({ id: cobrosManuales.id });
        await tx.insert(asignaciones).values({ gimnasioId, cuotaId: q!.id, cobroManualId: c!.id, monto: plan.precio });
      }
    }
  });
}

export const borrarDemo = (bd: Db, autor: Autor) =>
  bd.delete(alumnos).where(and(eq(alumnos.gimnasioId, autor.gimnasioId), eq(alumnos.esDemo, true)));
