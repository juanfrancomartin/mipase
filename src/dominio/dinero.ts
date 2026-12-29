const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const conCentavos = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 2500000 → "25.000"; 2500050 → "25.000,50" */
export const importe = (centavos: number) =>
  centavos % 100 === 0 ? entero.format(centavos / 100) : conCentavos.format(centavos / 100);
export const pesos = (centavos: number) => `$${importe(centavos)}`;

/** Para copiar y pegar en el banco: sin puntos de miles. */
export const importeParaCopiar = (centavos: number) =>
  centavos % 100 === 0 ? String(centavos / 100) : (centavos / 100).toFixed(2).replace(".", ",");

const MAXIMO = 100_000_000_00;

/** Interpreta importes escritos a la argentina: "25.000", "25.000,50", "25000", "25000.5". */
export function leerPesos(texto: string): number | null {
  const t = texto.replace(/[$\s]/g, "");
  let normal: string;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) normal = t.replaceAll(".", "").replace(",", ".");
  else if (/^\d+(,\d{1,2})?$/.test(t)) normal = t.replace(",", ".");
  else if (/^\d+\.\d{1,2}$/.test(t)) normal = t;
  else return null;
  const centavos = Math.round(Number(normal) * 100);
  return centavos <= MAXIMO ? centavos : null;
}
