"use client";
import Link from "next/link";
import { useState } from "react";
import { importarAlumnos } from "@/app/panel/acciones";
import { pesos } from "@/dominio/dinero";
import { mostrarDni } from "@/dominio/identidad";
import { leerPlanilla, mismoNombre, type FilaLeida } from "@/dominio/planilla";
import { Enviar, Formulario } from "./cliente";
import { Selector } from "./ui";

async function leerCeldas(archivo: File): Promise<unknown[][]> {
  if (/\.xlsx$/i.test(archivo.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    return readSheet(archivo);
  }
  const bytes = await archivo.arrayBuffer();
  let texto: string;
  // Excel en Windows suele guardar los CSV en windows-1252.
  try { texto = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { texto = new TextDecoder("windows-1252").decode(bytes); }
  const Papa = (await import("papaparse")).default;
  return Papa.parse<string[]>(texto, { skipEmptyLines: false }).data;
}

export function Importador({ planes, mes }: { planes: { id: string; nombre: string; precio: number }[]; mes: string }) {
  const [error, avisar] = useState("");
  const [archivo, nombrar] = useState("");
  const [filas, cargar] = useState<FilaLeida[] | null>(null);

  async function elegir(f: File | undefined) {
    if (!f) return;
    cargar(null); avisar(""); nombrar(f.name);
    if (!/\.(xlsx|csv)$/i.test(f.name)) return avisar("Usá un archivo .xlsx o .csv. Si es un .xls viejo, abrilo y guardalo como .xlsx.");
    if (f.size > 5_000_000) return avisar("El archivo es muy grande. Dejá solo la hoja de alumnos.");
    try {
      const r = leerPlanilla(await leerCeldas(f));
      if ("error" in r) avisar(r.error); else cargar(r.filas);
    } catch { avisar("No pudimos leer el archivo. Probá guardarlo como .csv."); }
  }

  const validas = filas?.filter((f) => f.datos) ?? [];
  const conError = filas?.filter((f) => !f.datos) ?? [];
  const planDe = (n: string | null) => (n ? planes.find((p) => mismoNombre(p.nombre, n)) : undefined);
  const sinPlan = validas.filter((f) => !planDe(f.datos!.plan)).length;

  return (
    <>
      <section className="panel space-y-3">
        <p>La primera fila tiene que tener los títulos <b>Nombre</b>, <b>Apellido</b> y <b>DNI</b>. Si tenés <b>Celular</b>, <b>Email</b> y <b>Plan</b>, también los tomamos.</p>
        <a href="/plantilla-alumnos.csv" download className="boton-texto">Descargar planilla de ejemplo</a>
        <label className="boton-principal w-full cursor-pointer focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-marca sm:w-auto">
          {archivo ? "Elegir otro archivo" : "Elegir archivo"}
          <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => { void elegir(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <div aria-live="polite">
          {archivo && !error && filas && <p className="font-medium">{archivo}: {validas.length} para importar{conError.length ? `, ${conError.length} con problemas` : ""}.</p>}
          {error && <p className="rounded-lg bg-mal-tenue px-3 py-2 font-medium text-mal">{error}</p>}
        </div>
      </section>

      {conError.length > 0 && (
        <section className="panel">
          <h2 className="subtitulo">Estas filas no se importan</h2>
          <p className="text-suave">Corregilas en la planilla y volvé a elegirla, o seguí sin ellas.</p>
          <ul className="mt-2 max-h-64 divide-y divide-linea overflow-auto">{conError.map((f) => <li key={f.fila} className="py-2"><b>Fila {f.fila}</b>, {f.texto}: {f.errores.join(", ")}</li>)}</ul>
        </section>
      )}

      {validas.length > 0 && (
        <Formulario key={archivo} accion={importarAlumnos} className="panel space-y-4">
          <h2 className="subtitulo">Revisá y confirmá</h2>
          <ul className="max-h-80 divide-y divide-linea overflow-auto">{validas.map((f) => (
            <li key={f.fila} className="py-2"><b>{f.datos!.apellido}, {f.datos!.nombre}</b>
              <span className="block text-sm text-suave">DNI {mostrarDni(f.datos!.dni)}{planDe(f.datos!.plan) && ` · ${planDe(f.datos!.plan)!.nombre}`}</span>
              {f.avisos.length > 0 && <span className="block text-sm text-ojo">{f.avisos.join(" · ")}</span>}</li>))}</ul>
          <input type="hidden" name="filas" value={JSON.stringify(validas.map((f) => f.datos))} />
          {sinPlan > 0 ? (
            <Selector etiqueta={sinPlan === validas.length ? "Plan para todos" : `Plan para los ${sinPlan} sin un plan reconocido`} name="planId">
              {planes.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {pesos(p.precio)}</option>)}
            </Selector>
          ) : <input type="hidden" name="planId" value={planes[0]!.id} />}
          <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" name="cobrar" value="si" defaultChecked className="size-5 accent-marca" />Crearles la cuota de {mes}</label>
          <Enviar>Importar {validas.length} {validas.length === 1 ? "alumno" : "alumnos"}</Enviar>
          <Link href="/panel/alumnos" className="boton-texto">Ver alumnos</Link>
        </Formulario>
      )}
    </>
  );
}
