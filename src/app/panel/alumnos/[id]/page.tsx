import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirmar, Copiar, Enviar, Formulario } from "@/componentes/cliente";
import { Campo, Etiqueta, Selector, WhatsApp } from "@/componentes/ui";
import { db } from "@/db";
import { importe, pesos } from "@/dominio/dinero";
import { fechaCorta, hoy, nombrePeriodo } from "@/dominio/fechas";
import { mostrarDni, mostrarTelefono } from "@/dominio/identidad";
import { linkAlumno, mensajeDeuda, mensajeLink } from "@/lib/mensajes";
import { exigirDueno } from "@/lib/sesion";
import { obtenerAlumno } from "@/servicios/alumnos";
import { cuotasDelAlumno, pagosDelAlumno } from "@/servicios/cuotas";
import { obtenerGimnasio } from "@/servicios/gimnasio";
import { anularCobro, anularCuota, darDeBaja, editarCuota, reactivar, registrarCobro, renovarLink } from "../../acciones";

export const metadata: Metadata = { title: "Ficha del alumno" };

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const { gimnasioId } = await exigirDueno();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const alumno = await obtenerAlumno(db(), gimnasioId, id);
  if (!alumno) notFound();
  const [gimnasio, cuotas, pagos] = await Promise.all([
    obtenerGimnasio(db(), gimnasioId), cuotasDelAlumno(db(), gimnasioId, id), pagosDelAlumno(db(), gimnasioId, id),
  ]);
  const activo = alumno.estado === "activo";
  const link = linkAlumno(alumno);
  const deuda = cuotas.reduce((s, c) => s + c.saldo, 0);
  const nombre = `${alumno.nombre} ${alumno.apellido}`;

  return (
    <>
      <section className="panel space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="titulo">{nombre}</h1>
            <p className="text-suave">{alumno.plan.nombre} · DNI {mostrarDni(alumno.dni)}{alumno.telefono && ` · ${mostrarTelefono(alumno.telefono)}`}</p>
          </div>
          <Link href={`/panel/alumnos/${id}/editar`} className="boton-texto shrink-0">Editar</Link>
        </div>
        {activo ? (
          <div className="flex flex-wrap gap-2">
            <WhatsApp telefono={alumno.telefono} nombre={nombre} mensaje={mensajeLink(alumno.nombre, gimnasio.nombre, link)}>Enviar su link</WhatsApp>
            {deuda > 0 && <WhatsApp telefono={alumno.telefono} nombre={nombre} mensaje={mensajeDeuda(alumno.nombre, gimnasio.nombre, deuda, gimnasio.alias, link)}>Recordar deuda</WhatsApp>}
            <Copiar valor={link} que="el link del alumno">Copiar link</Copiar>
          </div>
        ) : (
          <Formulario accion={reactivar}>
            <p className="mb-3 font-medium">Está dado de baja: no se le generan cuotas y su link no funciona.</p>
            <input type="hidden" name="id" value={id} /><Enviar className="boton-principal">Reactivar</Enviar>
          </Formulario>
        )}
      </section>

      <section className="panel">
        <h2 className="subtitulo">Cuotas</h2>
        {!cuotas.length && <p className="mt-2 text-suave">Su primera cuota se crea el 1.º del próximo mes.</p>}
        <ul className="divide-y divide-linea">
          {cuotas.map((c) => {
            const cobroId = crypto.randomUUID();
            return (
              <li key={c.id} className="space-y-3 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{c.titulo}</h3>
                    <p className="text-suave tabular-nums">{pesos(c.monto)} · vence {fechaCorta(c.vencimiento)}{c.saldo > 0 && c.pagado > 0 && ` · falta ${pesos(c.saldo)}`}</p>
                  </div>
                  <Etiqueta estado={c.estado} />
                </div>
                {c.saldo > 0 && (
                  <Formulario accion={registrarCobro}>
                    <input type="hidden" name="id" value={cobroId} /><input type="hidden" name="cuotaId" value={c.id} />
                    <input type="hidden" name="monto" value={importe(c.saldo)} /><input type="hidden" name="medio" value="efectivo" /><input type="hidden" name="fecha" value={hoy()} />
                    <Enviar className="boton-principal w-full sm:w-auto">Cobré {pesos(c.saldo)} en efectivo</Enviar>
                  </Formulario>
                )}
                <details>
                  <summary className="boton-texto">{c.saldo > 0 ? "Otro cobro o cambios" : "Cambiar cuota"}</summary>
                  <div className="mt-2 grid gap-6 sm:grid-cols-2">
                    {c.saldo > 0 && (
                      <Formulario accion={registrarCobro} className="space-y-3">
                        <h4 className="font-semibold">Registrar otro cobro</h4>
                        <input type="hidden" name="id" value={cobroId} /><input type="hidden" name="cuotaId" value={c.id} />
                        <Campo etiqueta="Monto" name="monto" inputMode="decimal" defaultValue={importe(c.saldo)} required ayuda="Puede ser una parte." />
                        <Selector etiqueta="Medio" name="medio" defaultValue="otro"><option value="otro">Otro (transferencia, tarjeta…)</option><option value="efectivo">Efectivo</option></Selector>
                        <Campo etiqueta="Fecha" name="fecha" type="date" defaultValue={hoy()} max={hoy()} required />
                        <Enviar className="boton-secundario">Registrar cobro</Enviar>
                      </Formulario>
                    )}
                    <div className="space-y-3">
                      {c.estado !== "anulada" && (
                        <Formulario accion={editarCuota} className="space-y-3">
                          <h4 className="font-semibold">Editar la cuota</h4>
                          <input type="hidden" name="id" value={c.id} />
                          <Campo etiqueta="Monto de la cuota" name="monto" inputMode="decimal" defaultValue={importe(c.monto)} required />
                          <Campo etiqueta="Vencimiento" name="vencimiento" type="date" defaultValue={c.vencimiento} required />
                          <Enviar className="boton-secundario">Guardar cuota</Enviar>
                        </Formulario>
                      )}
                      {c.pagado === 0 && (
                        <Formulario accion={anularCuota}>
                          <input type="hidden" name="id" value={c.id} />
                          {c.estado === "anulada" ? <Enviar className="boton-secundario">Restaurar cuota</Enviar>
                            : <><input type="hidden" name="anular" value="si" /><Confirmar texto="Anular cuota" pregunta={`¿Anular la cuota de ${c.titulo.toLowerCase()}? ${alumno.nombre} deja de deberla.`} si="Anular cuota" /></>}
                        </Formulario>
                      )}
                    </div>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel">
        <h2 className="subtitulo">Pagos</h2>
        {pagos.length ? <ul className="divide-y divide-linea">{pagos.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 py-3">
            <div><p className="font-semibold tabular-nums">{pesos(p.monto)}</p>
              <p className="text-sm text-suave">{nombrePeriodo(p.periodo)} · {fechaCorta(p.fecha)} · {p.medio === "efectivo" ? "Efectivo" : "Otro medio"}</p></div>
            <Formulario accion={anularCobro}><input type="hidden" name="id" value={p.id} />
              <Confirmar texto="Deshacer" pregunta={`¿Deshacer este cobro de ${pesos(p.monto)}? La cuota vuelve a quedar pendiente.`} si="Deshacer cobro" /></Formulario>
          </li>))}</ul> : <p className="mt-2 text-suave">Todavía no hay pagos registrados.</p>}
      </section>

      {activo && (
        <section className="panel space-y-3">
          <h2 className="subtitulo">Acceso y baja</h2>
          <Formulario accion={renovarLink}><input type="hidden" name="id" value={id} />
            <Confirmar texto="Anular su link y crear otro" pregunta="Va a tener que volver a entrar con el link nuevo. ¿Seguimos?" si="Crear link nuevo" /></Formulario>
          <Formulario accion={darDeBaja}><input type="hidden" name="id" value={id} />
            <Confirmar texto="Dar de baja" className="boton-texto text-mal" pregunta={`¿Dar de baja a ${alumno.nombre}? Se conserva su historial y podés reactivarlo.`} si="Dar de baja">
              {deuda > 0 && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="anular" value="si" className="size-5 accent-marca" />Anular también sus cuotas sin pagos</label>}
            </Confirmar></Formulario>
        </section>
      )}
    </>
  );
}
