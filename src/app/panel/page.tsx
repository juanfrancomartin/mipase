import Link from "next/link";
import { Enviar, Formulario } from "@/componentes/cliente";
import { ListaAlumnos } from "@/componentes/lista-alumnos";
import { db } from "@/db";
import { pesos } from "@/dominio/dinero";
import { hoy, nombreMes } from "@/dominio/fechas";
import { exigirDueno } from "@/lib/sesion";
import { resumenDelMes } from "@/servicios/cuotas";
import { cargarDemo } from "./acciones";
import { datosDelPanel } from "./datos";

export default async function Tablero() {
  const { gimnasioId } = await exigirDueno();
  const { gimnasio, filas } = await datosDelPanel(gimnasioId);

  if (!filas.length) return (
    <>
      <h1 className="titulo">{gimnasio.nombre} ya está creado</h1>
      <section className="panel space-y-4">
        <h2 className="subtitulo">Ahora sumá a tus alumnos</h2>
        <p className="text-suave">Al cargarlos se crea la cuota de este mes. Después le mandás a cada uno su link por WhatsApp.</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/panel/alumnos/importar" className="boton-principal">Importar una planilla</Link>
          <Link href="/panel/alumnos/nuevo" className="boton-secundario">Cargar uno a mano</Link>
        </div>
      </section>
      <section className="panel">
        <h2 className="subtitulo">¿Querés probar primero?</h2>
        <p className="mt-1 mb-3 text-suave">Cargamos 12 alumnos ficticios. Los borrás cuando quieras desde Ajustes.</p>
        <Formulario accion={cargarDemo}><Enviar className="boton-secundario">Usar datos de demostración</Enviar></Formulario>
      </section>
    </>
  );

  const { total, pagado } = await resumenDelMes(db(), gimnasioId);
  const vencidos = filas.filter((f) => f.estado === "vencido").length;
  const porcentaje = total ? Math.min(100, Math.round((pagado / total) * 100)) : 0;
  return (
    <>
      <h1 className="titulo">{gimnasio.nombre}</h1>
      <section className="panel" aria-label="Resumen del mes">
        <p className="font-semibold text-suave">Cobrado de las cuotas de {nombreMes(hoy())}</p>
        <p className="text-4xl font-bold tracking-tight tabular-nums">{pesos(pagado)}</p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-fondo" aria-hidden><div className="h-full bg-bien" style={{ width: `${porcentaje}%` }} /></div>
        <p className="mt-2 text-suave tabular-nums">{pesos(Math.max(0, total - pagado))} por cobrar de {pesos(total)}</p>
      </section>
      <ListaAlumnos filas={filas} inicial={vencidos ? "vencido" : "todos"} />
    </>
  );
}
