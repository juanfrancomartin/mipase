import { db } from "@/db";
import { linkAlumno, mensajeDeuda, mensajeLink } from "@/lib/mensajes";
import type { FilaCuenta } from "@/componentes/lista-alumnos";
import { cuentasDelGimnasio, generarCuotas } from "@/servicios/cuotas";
import { obtenerGimnasio } from "@/servicios/gimnasio";

export async function datosDelPanel(gimnasioId: string) {
  // Respaldo de la tarea diaria: si no corrió, las cuotas del mes se crean al abrir el panel.
  await generarCuotas(db(), { gimnasioId });
  const [gimnasio, cuentas] = await Promise.all([obtenerGimnasio(db(), gimnasioId), cuentasDelGimnasio(db(), gimnasioId)]);
  const filas: FilaCuenta[] = cuentas.map(({ versionLink, ...c }) => {
    const link = linkAlumno({ id: c.id, versionLink });
    return { ...c, mensaje: c.deuda > 0 ? mensajeDeuda(c.nombre, gimnasio.nombre, c.deuda, gimnasio.alias, link) : mensajeLink(c.nombre, gimnasio.nombre, link) };
  });
  return { gimnasio, filas };
}
