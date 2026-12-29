import type { Metadata } from "next";
import { CamposAlumno } from "@/componentes/campos-alumno";
import { Enviar, Formulario } from "@/componentes/cliente";
import { db } from "@/db";
import { hoy, nombreMes } from "@/dominio/fechas";
import { exigirDueno } from "@/lib/sesion";
import { planesActivos } from "@/servicios/gimnasio";
import { crearAlumno } from "../../acciones";

export const metadata: Metadata = { title: "Agregar alumno" };

export default async function NuevoAlumno() {
  const { gimnasioId } = await exigirDueno();
  const planes = await planesActivos(db(), gimnasioId);
  return (
    <>
      <h1 className="titulo">Agregar alumno</h1>
      <Formulario accion={crearAlumno} className="panel space-y-5"><CamposAlumno planes={planes} mes={nombreMes(hoy())} /><Enviar>Agregar alumno</Enviar></Formulario>
    </>
  );
}
