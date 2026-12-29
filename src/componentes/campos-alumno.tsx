"use client";
import { useState } from "react";
import { importe, pesos } from "@/dominio/dinero";
import { mostrarDni, mostrarTelefono } from "@/dominio/identidad";
import { Campo, Selector } from "./ui";

type Plan = { id: string; nombre: string; precio: number };
type Alumno = { nombre: string; apellido: string; dni: string; telefono: string | null; email: string | null; planId: string };

export function CamposAlumno({ planes, alumno, mes }: { planes: Plan[]; alumno?: Alumno; mes?: string }) {
  const [planId, elegir] = useState(planes.find((p) => p.id === alumno?.planId)?.id ?? planes[0]!.id);
  const [cobrar, cambiarCobrar] = useState(true);
  const plan = planes.find((p) => p.id === planId)!;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre" name="nombre" defaultValue={alumno?.nombre} required maxLength={80} autoComplete="off" />
        <Campo etiqueta="Apellido" name="apellido" defaultValue={alumno?.apellido} required maxLength={80} autoComplete="off" />
        <Campo etiqueta="DNI" name="dni" inputMode="numeric" defaultValue={alumno && mostrarDni(alumno.dni)} required autoComplete="off" ayuda="Sirve para reconocer sus transferencias." />
        <Campo etiqueta="Celular (opcional)" name="telefono" type="tel" defaultValue={alumno?.telefono ? mostrarTelefono(alumno.telefono) : ""} autoComplete="off" ayuda="Con código de área: 11 2345-6789" />
        <Campo etiqueta="Email (opcional)" name="email" type="email" defaultValue={alumno?.email ?? ""} autoComplete="off" />
        <Selector etiqueta="Plan" name="planId" value={planId} onChange={(e) => elegir(e.target.value)}>
          {planes.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {pesos(p.precio)}</option>)}
        </Selector>
      </div>
      {mes && (
        <fieldset className="space-y-3 border-t border-linea pt-4">
          <label className="flex min-h-11 items-center gap-3 font-medium">
            <input type="checkbox" name="cobrar" value="si" checked={cobrar} onChange={(e) => cambiarCobrar(e.target.checked)} className="size-5 accent-marca" />
            Cobrarle la cuota de {mes}
          </label>
          {cobrar && <Campo key={planId} etiqueta={`Monto de ${mes}`} name="monto" inputMode="decimal" defaultValue={importe(plan.precio)} required ayuda="Cambialo si empieza a mitad de mes." />}
        </fieldset>
      )}
    </>
  );
}
