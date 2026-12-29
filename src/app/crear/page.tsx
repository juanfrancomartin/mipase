import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CamposGimnasio } from "@/componentes/campos-gimnasio";
import { Enviar, Formulario } from "@/componentes/cliente";
import { Campo, Logo } from "@/componentes/ui";
import { usuarioActual } from "@/lib/sesion";
import { accionSalir } from "../acciones";
import { crearGimnasio } from "../panel/acciones";

export const metadata: Metadata = { title: "Creá tu gimnasio" };

export default async function Crear() {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar");
  if (u.gimnasioId) redirect("/panel");
  return (
    <main className="mx-auto max-w-md space-y-6 px-5 py-10">
      <Logo />
      <Formulario accion={crearGimnasio} className="panel space-y-5">
        <h1 className="titulo">Contanos de tu gimnasio</h1>
        <CamposGimnasio />
        <fieldset className="space-y-4 border-t border-linea pt-5">
          <legend className="sr-only">Tu primer plan</legend>
          <h2 className="subtitulo">Tu primer plan</h2>
          <Campo etiqueta="Nombre del plan" name="planNombre" placeholder="Pase libre" required maxLength={60} />
          <Campo etiqueta="Precio por mes" name="planPrecio" inputMode="decimal" placeholder="25.000" required ayuda="Después podés agregar más planes." />
        </fieldset>
        <Enviar>Crear gimnasio</Enviar>
      </Formulario>
      <form action={accionSalir}><button className="boton-texto">Salir de {u.email}</button></form>
    </main>
  );
}
