import { db } from "@/db";
import { iguales } from "@/lib/cripto";
import { limpiarVencidos } from "@/servicios/acceso";
import { generarCuotas } from "@/servicios/cuotas";

export const dynamic = "force-dynamic";

/** Vercel la llama una vez por día, a las 00:10 de Argentina, con CRON_SECRET. */
export async function GET(pedido: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || !iguales(pedido.headers.get("authorization") ?? "", `Bearer ${secreto}`))
    return new Response("No autorizado", { status: 401 });
  const cuotasNuevas = await generarCuotas(db());
  await limpiarVencidos(db());
  return Response.json({ cuotasNuevas });
}
