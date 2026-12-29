import type { Metadata } from "next";
import { Copiar } from "@/componentes/cliente";
import { Etiqueta, Logo } from "@/componentes/ui";
import { db } from "@/db";
import { importeParaCopiar, pesos } from "@/dominio/dinero";
import { fechaCorta, fechaLarga, nombrePeriodo } from "@/dominio/fechas";
import { alumnoActual } from "@/lib/sesion";
import { cuotasDelAlumno, pagosDelAlumno } from "@/servicios/cuotas";
import { obtenerGimnasio } from "@/servicios/gimnasio";

export const metadata: Metadata = { title: "Mi cuota" };

export default async function MiCuenta() {
  const alumno = await alumnoActual();
  if (!alumno) return (
    <main className="mx-auto max-w-md space-y-4 px-5 py-10">
      <Logo />
      <h1 className="titulo">Entrá con tu link</h1>
      <p className="text-suave">Buscá el link que te mandó tu gimnasio por WhatsApp, o pedile uno nuevo.</p>
    </main>
  );
  const [gimnasio, cuotas, pagos] = await Promise.all([
    obtenerGimnasio(db(), alumno.gimnasioId),
    cuotasDelAlumno(db(), alumno.gimnasioId, alumno.id),
    pagosDelAlumno(db(), alumno.gimnasioId, alumno.id),
  ]);
  const impagas = cuotas.filter((c) => c.saldo > 0).reverse();
  const deuda = impagas.reduce((s, c) => s + c.saldo, 0);
  const vencida = impagas.some((c) => c.estado === "vencida");
  const ultima = cuotas.find((c) => c.estado === "pagada");

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <header>
        <p className="font-semibold text-suave">{gimnasio.nombre}</p>
        <h1 className="titulo">Hola, {alumno.nombre}</h1>
      </header>

      {deuda > 0 ? (
        <section className="pase rounded-2xl bg-papel" style={{ "--corte": "9.25rem" } as React.CSSProperties} aria-label="Cuota a pagar">
          <div className={`h-37 px-6 pt-5 text-white ${vencida ? "bg-mal" : "bg-marca"}`}>
            <p className="font-semibold">{impagas.length === 1 ? `Cuota de ${impagas[0]!.titulo.toLowerCase()}` : `${impagas.length} cuotas pendientes`}</p>
            <p className="text-5xl leading-tight font-bold tracking-tight tabular-nums">{pesos(deuda)}</p>
            <p className="font-medium">{vencida ? "Venció" : "Vence"} el {fechaLarga(impagas[0]!.vencimiento)}</p>
          </div>
          <div className="space-y-4 px-6 pt-6 pb-6">
            <h2 className="subtitulo">Pagá por transferencia</h2>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><p className="text-sm text-suave">Alias</p><p className="text-lg font-semibold break-all">{gimnasio.alias}</p></div>
              <Copiar valor={gimnasio.alias} que="el alias" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><p className="text-sm text-suave">Monto exacto</p><p className="text-lg font-semibold tabular-nums">{pesos(deuda)}</p></div>
              <Copiar valor={importeParaCopiar(deuda)} que="el monto" />
            </div>
            {gimnasio.titular && <p className="text-suave">Titular: {gimnasio.titular}</p>}
            <p className="text-suave">Transferí desde tu banco o billetera.</p>
          </div>
        </section>
      ) : (
        <section className="pase rounded-2xl bg-bien px-6 py-7 text-white" style={{ "--corte": "50%" } as React.CSSProperties}>
          <p className="text-3xl font-bold">Estás al día</p>
          <p className="mt-1 font-medium">{ultima ? `Última cuota pagada: ${ultima.titulo.toLowerCase()}` : "No tenés cuotas pendientes"}</p>
        </section>
      )}

      <section className="panel">
        <h2 className="subtitulo">Mis cuotas</h2>
        {cuotas.length ? <ul className="divide-y divide-linea">{cuotas.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-3">
            <div><p className="font-semibold">{c.titulo}</p>
              <p className="text-sm text-suave">{pesos(c.monto)}{c.saldo > 0 && c.pagado > 0 ? ` · falta ${pesos(c.saldo)}` : ""} · vence {fechaCorta(c.vencimiento)}</p></div>
            <Etiqueta estado={c.estado} />
          </li>))}</ul> : <p className="mt-2 text-suave">Tu primera cuota va a aparecer acá.</p>}
      </section>

      <section className="panel">
        <h2 className="subtitulo">Mis pagos</h2>
        {pagos.length ? <ul className="divide-y divide-linea">{pagos.map((p) => (
          <li key={p.id} className="flex justify-between gap-3 py-3">
            <div><p className="font-semibold tabular-nums">{pesos(p.monto)}</p><p className="text-sm text-suave">{nombrePeriodo(p.periodo)}</p></div>
            <div className="text-right text-sm text-suave"><p>{fechaCorta(p.fecha)}</p><p>{p.medio === "efectivo" ? "Efectivo" : "Otro medio"}</p></div>
          </li>))}</ul> : <p className="mt-2 text-suave">Todavía no hay pagos registrados.</p>}
      </section>
    </main>
  );
}
