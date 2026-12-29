import type { Metadata } from "next";
import Link from "next/link";
import { ListaAlumnos } from "@/componentes/lista-alumnos";
import { db } from "@/db";
import { exigirDueno } from "@/lib/sesion";
import { listarBajas } from "@/servicios/alumnos";
import { datosDelPanel } from "../datos";

export const metadata: Metadata = { title: "Alumnos" };

export default async function Alumnos() {
  const { gimnasioId } = await exigirDueno();
  const [{ filas }, bajas] = await Promise.all([datosDelPanel(gimnasioId), listarBajas(db(), gimnasioId)]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Alumnos</h1>
        <div className="flex gap-2">
          <Link href="/panel/alumnos/importar" className="boton-secundario">Importar</Link>
          <Link href="/panel/alumnos/nuevo" className="boton-principal">Agregar</Link>
        </div>
      </div>
      {filas.length ? <ListaAlumnos filas={[...filas].sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es"))} />
        : <p className="panel text-suave">Todavía no hay alumnos activos. Agregá uno o importá tu planilla.</p>}
      {bajas.length > 0 && (
        <details className="panel">
          <summary className="boton-texto">Dados de baja ({bajas.length})</summary>
          <ul className="divide-y divide-linea">{bajas.map((a) => (
            <li key={a.id}><Link href={`/panel/alumnos/${a.id}`} className="block py-3 font-medium hover:underline">{a.apellido}, {a.nombre}</Link></li>))}</ul>
        </details>
      )}
    </>
  );
}
