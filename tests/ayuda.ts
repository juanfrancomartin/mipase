import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { Db } from "@/db";
import * as esquema from "@/db/esquema";
import { crearAlumno } from "@/servicios/alumnos";
import { cuotasDelAlumno, type Autor } from "@/servicios/cuotas";
import { crearGimnasio, planesActivos } from "@/servicios/gimnasio";
import { URL_TEST } from "./preparar";

export const bd: Db = drizzle(postgres(URL_TEST, { max: 10 }), { schema: esquema });

let n = 0;
export const otroDni = () => String(20_000_000 + ++n);

export async function gimnasioNuevo(precio = 2_500_000) {
  const [u] = await bd.insert(esquema.usuarios).values({ email: `${crypto.randomUUID()}@ejemplo.com` }).returning();
  const gimnasioId = await crearGimnasio(bd, u!.id, { nombre: "Gimnasio", alias: "gimnasio.mp", titular: null, diaVencimiento: 10 }, { nombre: "Pase libre", precio });
  const autor: Autor = { gimnasioId, usuarioId: u!.id };
  const [plan] = await planesActivos(bd, gimnasioId);
  return { autor, gimnasioId, planId: plan!.id };
}
export type Gimnasio = Awaited<ReturnType<typeof gimnasioNuevo>>;

export async function alumnoNuevo(g: Gimnasio, monto = 2_500_000, dni = otroDni()) {
  const id = await crearAlumno(bd, g.autor, { nombre: "Ana", apellido: "Paz", dni, telefono: null, email: null, planId: g.planId }, { cobrar: true, monto });
  const [cuota] = await cuotasDelAlumno(bd, g.gimnasioId, id);
  return { id, dni, cuotaId: cuota!.id };
}
