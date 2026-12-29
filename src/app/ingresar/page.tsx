import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Enviar, Formulario } from "@/componentes/cliente";
import { Campo, Logo } from "@/componentes/ui";
import { usuarioActual } from "@/lib/sesion";
import { accionIngresar, accionPedirCodigo } from "../acciones";

export const metadata: Metadata = { title: "Ingresar" };

export default async function Ingresar({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  if (await usuarioActual()) redirect("/panel");
  const { email } = await searchParams;
  return (
    <main className="mx-auto max-w-md space-y-6 px-5 py-10 sm:pt-20">
      <Logo />
      {typeof email === "string" ? (
        <Formulario key="codigo" accion={accionIngresar} className="panel space-y-4">
          <h1 className="titulo">Revisá tu email</h1>
          <p className="text-suave">Mandamos un código de 6 números a <b className="break-all text-tinta">{email}</b>. Si no aparece, mirá en correo no deseado.</p>
          <input type="hidden" name="email" value={email} />
          <Campo etiqueta="Código" name="codigo" inputMode="numeric" autoComplete="one-time-code" required autoFocus maxLength={9} />
          <Enviar>Ingresar</Enviar>
          <Link href="/ingresar" className="boton-texto">Usar otro email o pedir otro código</Link>
        </Formulario>
      ) : (
        <Formulario key="email" accion={accionPedirCodigo} className="panel space-y-4">
          <h1 className="titulo">Administrá tu gimnasio</h1>
          <p className="text-suave">Escribí tu email y te mandamos un código. Si es la primera vez, creamos tu cuenta.</p>
          <Campo etiqueta="Email" name="email" type="email" autoComplete="email" required />
          <Enviar>Enviarme el código</Enviar>
        </Formulario>
      )}
      <p className="text-suave">¿Sos alumno? Entrá con el link que te mandó tu gimnasio.</p>
    </main>
  );
}
