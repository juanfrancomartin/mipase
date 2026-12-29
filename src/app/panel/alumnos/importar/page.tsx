import type { Metadata } from "next";
import { Importador } from "@/componentes/importador";
import { db } from "@/db";
import { hoy, nombreMes } from "@/dominio/fechas";
import { exigirDueno } from "@/lib/sesion";
import { planesActivos } from "@/servicios/gimnasio";

export const metadata: Metadata = { title: "Importar alumnos" };

export default async function Importar() {
  const { gimnasioId } = await exigirDueno();
  return <><h1 className="titulo">Importar alumnos</h1><Importador planes={await planesActivos(db(), gimnasioId)} mes={nombreMes(hoy())} /></>;
}
