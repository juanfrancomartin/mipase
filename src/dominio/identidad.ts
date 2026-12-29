const soloDigitos = (t: string) => t.replace(/\D/g, "");

/** Prefijos de CUIT/CUIL de personas. Los de empresas (30, 33, 34) no contienen un DNI. */
const PREFIJOS_PERSONA = new Set(["20", "23", "24", "25", "26", "27"]);

export function dniDeCuit(cuit: string): string | null {
  const d = soloDigitos(cuit);
  if (d.length !== 11 || !PREFIJOS_PERSONA.has(d.slice(0, 2))) return null;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(d[i]), 0);
  if ((11 - (suma % 11)) % 11 !== Number(d[10])) return null;
  return leerDni(d.slice(2, 10));
}

/** Acepta DNI con o sin puntos, o el CUIT/CUIL completo. */
export function leerDni(texto: string): string | null {
  const d = soloDigitos(texto);
  if (d.length === 11) return dniDeCuit(d);
  const dni = d.replace(/^0+/, "");
  return /^\d{7,8}$/.test(dni) ? dni : null;
}

/** Devuelve el celular argentino en el formato de wa.me: 549 + área + número. */
export function leerTelefono(texto: string): string | null {
  let d = soloDigitos(texto).replace(/^00/, "");
  if (d.startsWith("54") && d.length > 10) d = d.slice(2);
  if (d.startsWith("9") && d.length === 11) d = d.slice(1);
  d = d.replace(/^0/, "");
  if (d.length === 12) {
    // Área (2 a 4 dígitos) + 15 + número.
    for (const largo of d.startsWith("11") ? [2] : [3, 4, 2]) {
      if (d.slice(largo, largo + 2) === "15") { d = d.slice(0, largo) + d.slice(largo + 2); break; }
    }
  }
  return /^(11|[23]\d)\d{8}$/.test(d) ? `549${d}` : null;
}

export function linkWhatsApp(telefono: string | null, mensaje: string) {
  return `https://wa.me/${telefono ?? ""}?text=${encodeURIComponent(mensaje)}`;
}

export const mostrarDni = (dni: string) => dni.replace(/\B(?=(\d{3})+$)/g, ".");
export const mostrarTelefono = (t: string) => `${t.slice(3, 5) === "11" ? "11 " + t.slice(5, 9) + "-" + t.slice(9) : t.slice(3)}`;
