export type EstadoCuota = "pagada" | "parcial" | "pendiente" | "vencida" | "anulada";

export function estadoCuota(c: { monto: number; pagado: number; vencimiento: string; anulada?: boolean }, hoy: string): EstadoCuota {
  if (c.anulada) return "anulada";
  if (c.pagado >= c.monto) return "pagada";
  if (c.vencimiento < hoy) return "vencida";
  return c.pagado > 0 ? "parcial" : "pendiente";
}

export type EstadoCuenta = "vencido" | "debe" | "al_dia";
