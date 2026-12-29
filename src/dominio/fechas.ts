/** Fechas de calendario como texto AAAA-MM-DD, siempre en hora de Argentina. */
export const ZONA = "America/Argentina/Buenos_Aires";

const formatoIso = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" });

export const fechaArgentina = (momento: Date) => formatoIso.format(momento);
export const hoy = () => fechaArgentina(new Date());
export const periodoDe = (fecha: string) => `${fecha.slice(0, 7)}-01`;

export function sumarMeses(periodo: string, n: number) {
  const d = new Date(`${periodoDe(periodo)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

export function sumarDias(fecha: string, n: number) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function esFecha(texto: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

/** Si el alumno empieza después del día de vencimiento, no nace vencido. */
export function vencimientoDe(periodo: string, dia: number, hoyEs: string) {
  const normal = `${periodo.slice(0, 7)}-${String(dia).padStart(2, "0")}`;
  return normal < hoyEs ? hoyEs : normal;
}

const comoUtc = (fecha: string) => new Date(`${fecha}T12:00:00Z`);
const mes = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", month: "long" });
const diaMes = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", day: "numeric", month: "long" });

export const nombreMes = (fecha: string) => mes.format(comoUtc(fecha));
export function nombrePeriodo(periodo: string) {
  const m = nombreMes(periodo);
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${periodo.slice(0, 4)}`;
}
export const fechaLarga = (fecha: string) => diaMes.format(comoUtc(fecha));
export const fechaCorta = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;
