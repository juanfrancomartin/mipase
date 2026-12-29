import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { accionSalir } from "@/app/acciones";
import { CamposGimnasio } from "@/componentes/campos-gimnasio";
import { Confirmar, Enviar, Formulario } from "@/componentes/cliente";
import { Campo } from "@/componentes/ui";
import { db } from "@/db";
import { alumnos } from "@/db/esquema";
import { importe, pesos } from "@/dominio/dinero";
import { exigirDueno } from "@/lib/sesion";
import { obtenerGimnasio, planesActivos } from "@/servicios/gimnasio";
import { borrarDemo, guardarGimnasio, guardarPlan, quitarPlan } from "../acciones";

export const metadata: Metadata = { title: "Ajustes" };

export default async function Ajustes() {
  const { gimnasioId, email } = await exigirDueno();
  const [gimnasio, planes, demo] = await Promise.all([
    obtenerGimnasio(db(), gimnasioId), planesActivos(db(), gimnasioId),
    db().query.alumnos.findFirst({ columns: { id: true }, where: and(eq(alumnos.gimnasioId, gimnasioId), eq(alumnos.esDemo, true)) }),
  ]);
  return (
    <>
      <h1 className="titulo">Ajustes</h1>
      <section className="panel">
        <h2 className="subtitulo">Planes</h2>
        <ul className="divide-y divide-linea">{planes.map((p) => (
          <li key={p.id} className="py-2">
            <details>
              <summary className="flex min-h-12 items-center justify-between gap-3">
                <span><b>{p.nombre}</b><span className="block text-sm text-suave">{p.alumnos} {p.alumnos === 1 ? "alumno" : "alumnos"}</span></span>
                <span className="flex items-center gap-4"><span className="font-semibold tabular-nums">{pesos(p.precio)}</span><span className="font-semibold text-marca">Editar</span></span>
              </summary>
              <Formulario accion={guardarPlan} className="mt-3 space-y-3">
                <input type="hidden" name="id" value={p.id} />
                <Campo etiqueta="Nombre" name="nombre" defaultValue={p.nombre} required maxLength={60} />
                <Campo etiqueta="Precio por mes" name="precio" inputMode="decimal" defaultValue={importe(p.precio)} required />
                <Enviar className="boton-principal">Guardar plan</Enviar>
              </Formulario>
              <Formulario accion={quitarPlan} className="mt-2"><input type="hidden" name="id" value={p.id} />
                <Confirmar texto="Quitar plan" className="boton-texto text-mal" pregunta={`¿Quitar el plan ${p.nombre}?`} si="Quitar plan" /></Formulario>
            </details>
          </li>))}</ul>
        <details className="border-t border-linea pt-2">
          <summary className="boton-texto">Agregar un plan</summary>
          <Formulario key={planes.length} accion={guardarPlan} className="mt-3 space-y-3">
            <Campo etiqueta="Nombre" name="nombre" required maxLength={60} />
            <Campo etiqueta="Precio por mes" name="precio" inputMode="decimal" required />
            <Enviar className="boton-principal">Agregar plan</Enviar>
          </Formulario>
        </details>
      </section>

      <Formulario accion={guardarGimnasio} className="panel space-y-4">
        <h2 className="subtitulo">Datos del gimnasio</h2>
        <CamposGimnasio g={gimnasio} />
        <p className="text-suave">El día de vencimiento nuevo rige desde las próximas cuotas.</p>
        <Enviar className="boton-principal">Guardar cambios</Enviar>
      </Formulario>

      {demo && (
        <section className="panel space-y-2">
          <h2 className="subtitulo">Datos de demostración</h2>
          <Formulario accion={borrarDemo}><Confirmar texto="Borrar alumnos ficticios" pregunta="Se borran los alumnos ficticios con sus cuotas y pagos. Los reales no se tocan." si="Borrar" /></Formulario>
        </section>
      )}

      <section className="panel">
        <h2 className="subtitulo">Tu cuenta</h2>
        <p className="break-all text-suave">{email}</p>
        <form action={accionSalir}><button className="boton-texto">Cerrar sesión</button></form>
      </section>
    </>
  );
}
