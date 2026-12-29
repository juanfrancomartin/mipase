"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { EstadoCuenta } from "@/dominio/cuota";
import { pesos } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fechas";
import { Etiqueta, WhatsApp } from "./ui";

export type FilaCuenta = {
  id: string; nombre: string; apellido: string; telefono: string | null; estado: EstadoCuenta; deuda: number; vence: string | null; mensaje: string;
};

const FILTROS = [["todos", "Todos"], ["vencido", "Vencidos"], ["debe", "Deben"], ["al_dia", "Al día"]] as const;
const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function ListaAlumnos({ filas, inicial = "todos" }: { filas: FilaCuenta[]; inicial?: (typeof FILTROS)[number][0] }) {
  const [filtro, filtrar] = useState(inicial);
  const [busqueda, buscar] = useState("");
  const palabras = plano(busqueda).split(/\s+/).filter(Boolean);
  const visibles = filas.filter((f) =>
    (filtro === "todos" || f.estado === filtro) && palabras.every((p) => plano(`${f.nombre} ${f.apellido}`).includes(p)));
  return (
    <section className="space-y-3" aria-label="Alumnos">
      <label className="relative block">
        <span className="sr-only">Buscar alumno</span>
        <Search size={20} className="absolute top-1/2 left-3 -translate-y-1/2 text-suave" aria-hidden />
        <input type="search" className="campo mt-0 pl-10" placeholder="Buscar alumno" value={busqueda} onChange={(e) => buscar(e.target.value)} />
      </label>
      <div className="grid grid-cols-4 gap-1 rounded-lg bg-linea/60 p-1" role="group" aria-label="Filtrar por estado">
        {FILTROS.map(([valor, texto]) => (
          <button key={valor} type="button" aria-pressed={filtro === valor} onClick={() => filtrar(valor)}
            className={`min-h-12 rounded-md text-sm leading-tight font-semibold sm:text-base ${filtro === valor ? "bg-papel text-tinta" : "text-suave hover:text-tinta"}`}>
            {texto} <span className="block tabular-nums sm:inline">{valor === "todos" ? filas.length : filas.filter((f) => f.estado === valor).length}</span>
          </button>
        ))}
      </div>
      {visibles.length ? (
        <ul className="divide-y divide-linea overflow-hidden rounded-xl bg-papel">
          {visibles.map((f) => (
            <li key={f.id} className="flex items-center">
              <Link href={`/panel/alumnos/${f.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-3 py-3 pl-4 hover:bg-fondo/60">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{f.apellido}, {f.nombre}</span>
                  {f.deuda > 0 && <span className="block text-sm text-suave tabular-nums">{pesos(f.deuda)} · {f.estado === "vencido" ? "venció" : "vence"} {fechaCorta(f.vence!).slice(0, 5)}</span>}
                </span>
                <Etiqueta estado={f.estado} />
              </Link>
              <WhatsApp telefono={f.telefono} mensaje={f.mensaje} nombre={`${f.nombre} ${f.apellido}`}
                className="grid size-14 shrink-0 place-items-center text-marca hover:bg-fondo/60" />
            </li>
          ))}
        </ul>
      ) : <p className="panel text-suave">{busqueda ? "Ningún alumno coincide con la búsqueda." : "No hay alumnos en este grupo."}</p>}
    </section>
  );
}
