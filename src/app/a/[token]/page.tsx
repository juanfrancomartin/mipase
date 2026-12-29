import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { accionIngresarAlumno } from "@/app/acciones";
import { Enviar, Formulario } from "@/componentes/cliente";
import { Campo, Logo } from "@/componentes/ui";
import { db } from "@/db";
import { alumnoActual } from "@/lib/sesion";
import { alumnoDelLink } from "@/servicios/acceso";
import { obtenerGimnasio } from "@/servicios/gimnasio";

export const metadata: Metadata = { title: "Tu cuenta" };

export default async function LinkAlumno({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const alumno = await alumnoDelLink(db(), token);
  if (!alumno) return (
    <main className="mx-auto max-w-md space-y-4 px-5 py-10">
      <Logo />
      <h1 className="titulo">Este link ya no sirve</h1>
      <p className="text-suave">Pedile uno nuevo a tu gimnasio.</p>
    </main>
  );
  if ((await alumnoActual())?.id === alumno.id) redirect("/mi");
  const gimnasio = await obtenerGimnasio(db(), alumno.gimnasioId);
  return (
    <main className="mx-auto max-w-md space-y-6 px-5 py-10">
      <Logo />
      <Formulario accion={accionIngresarAlumno} className="panel space-y-4">
        <h1 className="titulo">Entrá a tu cuenta de {gimnasio.nombre}</h1>
        <p className="text-suave">Es solo la primera vez en este celular.</p>
        <input type="hidden" name="token" value={token} />
        <Campo etiqueta="Últimos 4 números de tu DNI" name="dni" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" required autoFocus />
        <Enviar>Entrar</Enviar>
      </Formulario>
    </main>
  );
}
