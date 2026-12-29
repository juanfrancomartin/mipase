"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { emailZ, leer, responder, type Estado } from "@/lib/accion";
import { enviarEmail } from "@/lib/email";
import { guardarSesion, ipCliente, salirDe } from "@/lib/sesion";
import { ingresarAlumno, ingresarConCodigo, pedirCodigo } from "@/servicios/acceso";

const codigoZ = z.string().transform((t) => t.replace(/\D/g, "")).pipe(z.string().length(6, "El código tiene 6 números."));

export async function accionPedirCodigo(_: Estado, f: FormData): Promise<Estado> {
  return responder(async () => {
    const { email } = leer(z.object({ email: emailZ }), f);
    await pedirCodigo(db(), email, await ipCliente(), (codigo) => enviarEmail({
      para: email, asunto: `${codigo} es tu código de MiPase`,
      texto: `Tu código para ingresar es ${codigo}. Vence en 10 minutos.\n\nSi no lo pediste, ignorá este mensaje.`,
    }));
    redirect(`/ingresar?email=${encodeURIComponent(email)}`);
  });
}

export async function accionIngresar(_: Estado, f: FormData): Promise<Estado> {
  return responder(async () => {
    const d = leer(z.object({ email: emailZ, codigo: codigoZ }), f);
    await guardarSesion("dueno", await ingresarConCodigo(db(), d.email, d.codigo));
    redirect("/panel");
  });
}

export async function accionIngresarAlumno(_: Estado, f: FormData): Promise<Estado> {
  return responder(async () => {
    const d = leer(z.object({ token: z.string().max(100), dni: z.string().regex(/^\d{4}$/, "Escribí los últimos 4 números.") }), f);
    await guardarSesion("alumno", await ingresarAlumno(db(), d.token, d.dni));
    redirect("/mi");
  });
}

export async function accionSalir() {
  await salirDe("dueno");
  redirect("/ingresar");
}
