import { redirect } from "next/navigation";
import { alumnoActual, usuarioActual } from "@/lib/sesion";

export default async function Inicio() {
  if (await usuarioActual()) redirect("/panel");
  if (await alumnoActual()) redirect("/mi");
  redirect("/ingresar");
}
