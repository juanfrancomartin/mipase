"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import {
  dniZ, emailOpcionalZ, fechaZ, idZ, leer, pesosZ, responder, telefonoZ, texto, type Estado,
} from "@/lib/accion";
import { ErrorUsuario } from "@/lib/errores";
import { exigirDueno, usuarioActual } from "@/lib/sesion";
import * as A from "@/servicios/alumnos";
import * as C from "@/servicios/cuotas";
import * as D from "@/servicios/demo";
import * as G from "@/servicios/gimnasio";

const gimnasioZ = z.object({
  nombre: texto("Escribí el nombre del gimnasio."),
  alias: z.string().trim().regex(/^[A-Za-z0-9.-]{6,20}$/, "Revisá el alias: tiene entre 6 y 20 letras, números, puntos o guiones."),
  titular: z.string().trim().max(80).optional().transform((t) => t || null),
  diaVencimiento: z.coerce.number().int().min(1, "Elegí un día entre 1 y 28.").max(28, "Elegí un día entre 1 y 28."),
});
const planZ = z.object({ nombre: texto("Escribí el nombre del plan.", 60), precio: pesosZ });
const alumnoZ = z.object({
  nombre: texto("Falta el nombre."), apellido: texto("Falta el apellido."), dni: dniZ,
  telefono: telefonoZ, email: emailOpcionalZ, planId: z.uuid("Elegí un plan."),
});

/** Acción del dueño: valida la sesión, ejecuta y refresca las pantallas. */
const delDueno = (fn: (autor: Awaited<ReturnType<typeof exigirDueno>>) => Promise<string | void>) =>
  responder(async () => {
    const ok = await fn(await exigirDueno());
    revalidatePath("/", "layout");
    return ok;
  });

export async function crearGimnasio(_: Estado, f: FormData): Promise<Estado> {
  return responder(async () => {
    const u = await usuarioActual();
    if (!u) redirect("/ingresar");
    const gimnasio = leer(gimnasioZ, f);
    const plan = planZ.parse({ nombre: f.get("planNombre"), precio: f.get("planPrecio") });
    await G.crearGimnasio(db(), u.id, gimnasio, plan);
    redirect("/panel");
  });
}

export const guardarGimnasio = async (_: Estado, f: FormData) => delDueno(async (a) => {
  await G.guardarGimnasio(db(), a.gimnasioId, leer(gimnasioZ, f));
  return "Cambios guardados.";
});

export const guardarPlan = async (_: Estado, f: FormData) => delDueno(async (a) => {
  const id = f.get("id");
  await G.guardarPlan(db(), a.gimnasioId, { ...leer(planZ, f), id: id ? idZ.parse(id) : undefined });
  return id ? "Plan guardado. El precio nuevo rige desde la próxima cuota." : "Plan agregado.";
});

export const quitarPlan = async (_: Estado, f: FormData) => delDueno((a) => G.quitarPlan(db(), a.gimnasioId, idZ.parse(f.get("id"))));

export const crearAlumno = async (_: Estado, f: FormData) => delDueno(async (a) => {
  const d = leer(alumnoZ, f);
  const id = await A.crearAlumno(db(), a, d, f.get("cobrar") === "si" ? { cobrar: true, monto: pesosZ.parse(f.get("monto")) } : { cobrar: false });
  revalidatePath("/", "layout");
  redirect(`/panel/alumnos/${id}`);
});

export const editarAlumno = async (_: Estado, f: FormData) => delDueno(async (a) => {
  const id = idZ.parse(f.get("id"));
  await A.editarAlumno(db(), a, id, leer(alumnoZ, f));
  revalidatePath("/", "layout");
  redirect(`/panel/alumnos/${id}`);
});

export const darDeBaja = async (_: Estado, f: FormData) =>
  delDueno((a) => A.darDeBaja(db(), a, idZ.parse(f.get("id")), f.get("anular") === "si"));
export const reactivar = async (_: Estado, f: FormData) => delDueno((a) => A.reactivar(db(), a, idZ.parse(f.get("id"))));
export const renovarLink = async (_: Estado, f: FormData) => delDueno(async (a) => {
  await A.renovarLink(db(), a, idZ.parse(f.get("id")));
  return "El link anterior ya no sirve. Enviale el nuevo.";
});

export const registrarCobro = async (_: Estado, f: FormData) => delDueno((a) => C.registrarCobro(db(), a, leer(z.object({
  id: idZ, cuotaId: idZ, monto: pesosZ, medio: z.enum(["efectivo", "otro"]), fecha: fechaZ,
}), f)));
export const anularCobro = async (_: Estado, f: FormData) => delDueno((a) => C.anularCobro(db(), a, idZ.parse(f.get("id"))));
export const editarCuota = async (_: Estado, f: FormData) => delDueno(async (a) => {
  await C.editarCuota(db(), a, idZ.parse(f.get("id")), leer(z.object({ monto: pesosZ, vencimiento: fechaZ }), f));
  return "Cuota guardada.";
});
export const anularCuota = async (_: Estado, f: FormData) =>
  delDueno((a) => C.anularCuota(db(), a, idZ.parse(f.get("id")), f.get("anular") === "si"));

export const cargarDemo = async (_: Estado, __: FormData) => delDueno((a) => D.cargarDemo(db(), a));
export const borrarDemo = async (_: Estado, __: FormData) => delDueno(async (a) => { await D.borrarDemo(db(), a); });

const filasZ = z.array(z.object({
  nombre: texto("Falta el nombre."), apellido: texto("Falta el apellido."), dni: dniZ,
  telefono: telefonoZ.or(z.null()), email: emailOpcionalZ.or(z.null()), plan: z.string().max(200).nullable(),
})).min(1, "No hay alumnos para importar.").max(2000, "Importá hasta 2.000 alumnos por vez.");

export const importarAlumnos = async (_: Estado, f: FormData) => delDueno(async (a) => {
  let filas: unknown;
  try { filas = JSON.parse(String(f.get("filas"))); } catch { throw new ErrorUsuario("No pudimos leer la planilla."); }
  const r = await A.importarAlumnos(db(), a, filasZ.parse(filas), idZ.parse(f.get("planId")), f.get("cobrar") === "si");
  return `Se agregaron ${r.nuevos} alumnos.${r.existentes ? ` ${r.existentes} ya estaban cargados y no se modificaron.` : ""}`;
});
