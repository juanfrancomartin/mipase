import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CamposAlumno } from "@/componentes/campos-alumno";
import { Enviar, Formulario } from "@/componentes/cliente";
import { db } from "@/db";
import { exigirDueno } from "@/lib/sesion";
import { obtenerAlumno } from "@/servicios/alumnos";
import { planesActivos } from "@/servicios/gimnasio";
import { editarAlumno } from "../../../acciones";

export const metadata: Metadata = { title: "Editar alumno" };

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const { gimnasioId } = await exigirDueno();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [alumno, planes] = await Promise.all([obtenerAlumno(db(), gimnasioId, id), planesActivos(db(), gimnasioId)]);
  if (!alumno) notFound();
  return (
    <>
      <h1 className="titulo">Editar a {alumno.nombre} {alumno.apellido}</h1>
      <Formulario accion={editarAlumno} className="panel space-y-5">
        <input type="hidden" name="id" value={id} />
        <CamposAlumno planes={planes} alumno={{ nombre: alumno.nombre, apellido: alumno.apellido, dni: alumno.dni, telefono: alumno.telefono, email: alumno.email, planId: alumno.planId }} />
        <p className="text-suave">Si cambiás el plan, el precio nuevo rige desde la próxima cuota.</p>
        <Enviar>Guardar cambios</Enviar>
      </Formulario>
    </>
  );
}
