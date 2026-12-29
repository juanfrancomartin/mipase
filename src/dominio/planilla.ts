import { leerDni, leerTelefono } from "./identidad";

export type FilaAlumno = { nombre: string; apellido: string; dni: string; telefono: string | null; email: string | null; plan: string | null };
export type FilaLeida = { fila: number; datos: FilaAlumno | null; texto: string; errores: string[]; avisos: string[] };

type Campo = "nombre" | "apellido" | "completo" | "dni" | "telefono" | "email" | "plan";

const SINONIMOS: Record<Campo, string[]> = {
  nombre: ["nombre", "nombres"],
  apellido: ["apellido", "apellidos"],
  completo: ["nombre y apellido", "apellido y nombre", "nombre completo", "alumno", "socio", "cliente"],
  dni: ["dni", "documento", "nro documento", "numero de documento", "nro de documento", "cuit", "cuil", "doc"],
  telefono: ["telefono", "celular", "whatsapp", "tel", "cel", "movil"],
  email: ["email", "e mail", "mail", "correo", "correo electronico"],
  plan: ["plan", "cuota", "abono", "actividad"],
};

const normalizar = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const texto = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
export const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 254;

/** Convierte las celdas de una planilla en alumnos, y explica qué fila tiene problemas. */
export function leerPlanilla(celdas: unknown[][]): { error: string } | { filas: FilaLeida[] } {
  let encabezado = -1;
  const columna: Partial<Record<Campo, number>> = {};
  let apellidoPrimero = false;
  for (let i = 0; i < Math.min(celdas.length, 10) && encabezado < 0; i++) {
    const titulos = (celdas[i] ?? []).map((c) => normalizar(texto(c)));
    if (!titulos.some((t) => SINONIMOS.dni.includes(t))) continue;
    encabezado = i;
    for (const campo of Object.keys(SINONIMOS) as Campo[]) {
      const pos = titulos.findIndex((t) => SINONIMOS[campo].includes(t));
      if (pos >= 0) columna[campo] = pos;
    }
    apellidoPrimero = columna.completo !== undefined && titulos[columna.completo] === "apellido y nombre";
  }
  if (encabezado < 0) return { error: "No encontré la columna DNI. La primera fila tiene que tener los títulos: Nombre, Apellido, DNI." };
  if (columna.completo === undefined && (columna.nombre === undefined || columna.apellido === undefined))
    return { error: "Faltan las columnas Nombre y Apellido." };

  const vistos = new Map<string, number>();
  const filas: FilaLeida[] = [];
  for (let i = encabezado + 1; i < celdas.length; i++) {
    const celda = (c: Campo) => (columna[c] === undefined ? "" : texto(celdas[i]?.[columna[c]!]));
    if (!(celdas[i] ?? []).some((c) => texto(c))) continue;

    let nombre = celda("nombre"), apellido = celda("apellido");
    if ((!nombre || !apellido) && celda("completo")) {
      const completo = celda("completo").replace(/\s+/g, " ");
      const [izq, der] = completo.split(",").map((p) => p.trim());
      if (der) [apellido, nombre] = [izq!, der];
      else {
        const p = completo.split(" ");
        if (apellidoPrimero) [apellido, nombre] = [p[0]!, p.slice(1).join(" ")];
        else [nombre, apellido] = p.length > 1 ? [p.slice(0, -1).join(" "), p.at(-1)!] : [completo, ""];
      }
    }
    const errores: string[] = [], avisos: string[] = [];
    if (!nombre || !apellido) errores.push("falta nombre o apellido");
    const dni = leerDni(celda("dni"));
    if (!dni) errores.push(celda("dni") ? "DNI inválido" : "falta el DNI");
    else if (vistos.has(dni)) errores.push(`DNI repetido en la fila ${vistos.get(dni)}`);
    else vistos.set(dni, i + 1);
    const telefono = celda("telefono") ? leerTelefono(celda("telefono")) : null;
    if (celda("telefono") && !telefono) avisos.push("teléfono sin código de área: no se importa");
    let email: string | null = celda("email").toLowerCase() || null;
    if (email && !emailValido(email)) { avisos.push("email inválido: no se importa"); email = null; }

    filas.push({
      fila: i + 1, errores, avisos,
      texto: `${nombre} ${apellido}`.trim() || `Fila ${i + 1}`,
      datos: errores.length ? null : { nombre: nombre.slice(0, 80), apellido: apellido.slice(0, 80), dni: dni!, telefono, email, plan: celda("plan") || null },
    });
  }
  return filas.length ? { filas } : { error: "La planilla no tiene alumnos." };
}

export const mismoNombre = (a: string, b: string) => normalizar(a) === normalizar(b);
