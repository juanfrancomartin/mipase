import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { leerPesos } from "@/dominio/dinero";
import { esFecha } from "@/dominio/fechas";
import { leerDni, leerTelefono } from "@/dominio/identidad";
import { emailValido } from "@/dominio/planilla";
import { ErrorUsuario } from "./errores";

export type Estado = { error?: string; ok?: string };

/** Convierte los errores esperables en un mensaje para la pantalla. */
export async function responder(fn: () => Promise<string | void>): Promise<Estado> {
  try {
    const ok = await fn();
    return ok ? { ok } : {};
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ErrorUsuario) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? "Revisá los datos." };
    console.error(e);
    return { error: "Algo falló de nuestro lado. Probá de nuevo." };
  }
}

export const leer = <T extends z.ZodType>(esquema: T, f: FormData): z.output<T> => esquema.parse(Object.fromEntries(f));

export const texto = (falta: string, max = 80) => z.string(falta).trim().min(1, falta).max(max, `Máximo ${max} caracteres.`);
const opcional = <T>(leerValor: (t: string) => T | null, error: string) =>
  z.string().trim().optional().transform((t, ctx): T | null => {
    if (!t) return null;
    const v = leerValor(t);
    if (v === null) ctx.addIssue({ code: "custom", message: error });
    return v;
  });
const requerido = <T>(leerValor: (t: string) => T | null, error: string) =>
  z.string(error).trim().transform((t, ctx): T => {
    const v = leerValor(t);
    if (v === null) { ctx.addIssue({ code: "custom", message: error }); return z.NEVER; }
    return v;
  });

export const idZ = z.uuid("Dato inválido.");
export const pesosZ = requerido(leerPesos, "Revisá el importe. Ejemplo: 25.000");
export const dniZ = requerido(leerDni, "Revisá el DNI: tienen que ser 7 u 8 números.");
export const telefonoZ = opcional(leerTelefono, "Escribí el celular con código de área. Ejemplo: 11 2345-6789");
export const emailZ = requerido((t) => (emailValido(t) ? t.toLowerCase() : null), "Revisá el email.");
export const emailOpcionalZ = opcional((t) => (emailValido(t) ? t.toLowerCase() : null), "Revisá el email.");
export const fechaZ = requerido((t) => (esFecha(t) ? t : null), "Revisá la fecha.");
