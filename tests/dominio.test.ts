import { describe, expect, it } from "vitest";
import { estadoCuota } from "@/dominio/cuota";
import { importe, importeParaCopiar, leerPesos } from "@/dominio/dinero";
import { esFecha, fechaArgentina, nombrePeriodo, sumarMeses } from "@/dominio/fechas";
import { dniDeCuit, leerDni, leerTelefono, mostrarDni } from "@/dominio/identidad";
import { leerPlanilla } from "@/dominio/planilla";

describe("dinero", () => {
  it.each([["25.000", 2_500_000], ["$ 25.000,50", 2_500_050], ["25000", 2_500_000], ["25000.5", 2_500_050], ["1.250.000", 125_000_000], ["0", 0]])(
    "lee %s", (t, c) => expect(leerPesos(t)).toBe(c));
  it.each(["", "abc", "-5", "25,000", "1.2.3", "2.50.000", "999999999999"])("rechaza %s", (t) => expect(leerPesos(t)).toBeNull());
  it("escribe", () => {
    expect(importe(2_500_000)).toBe("25.000");
    expect(importe(2_500_050)).toBe("25.000,50");
    expect(importeParaCopiar(2_500_050)).toBe("25000,50");
  });
});

describe("fechas", () => {
  it("usa la hora de Argentina: a las 02:59 UTC todavía es el día anterior", () => {
    expect(fechaArgentina(new Date("2026-03-01T02:59:00Z"))).toBe("2026-02-28");
    expect(fechaArgentina(new Date("2026-03-01T03:00:00Z"))).toBe("2026-03-01");
  });
  it("suma meses cruzando el año", () => {
    expect(sumarMeses("2026-12-01", 1)).toBe("2027-01-01");
    expect(sumarMeses("2026-01-01", -1)).toBe("2025-12-01");
    expect(nombrePeriodo("2026-12-01")).toBe("Diciembre 2026");
  });
  it("valida", () => { expect(esFecha("2026-02-30")).toBe(false); expect(esFecha("2026-02-28")).toBe(true); });
});

describe("DNI y CUIT", () => {
  it("lee el DNI con puntos, con ceros o dentro de un CUIT", () => {
    expect(leerDni("30.100.200")).toBe("30100200");
    expect(leerDni("08.123.456")).toBe("8123456");
    expect(leerDni("20-12345678-6")).toBe("12345678");
    expect(leerDni("123")).toBeNull();
  });
  it("no saca un DNI de un CUIT de empresa ni de uno mal escrito", () => {
    expect(dniDeCuit("30-50001091-2")).toBeNull();
    expect(dniDeCuit("20-12345678-5")).toBeNull();
  });
  it("muestra con puntos", () => { expect(mostrarDni("30100200")).toBe("30.100.200"); expect(mostrarDni("8123456")).toBe("8.123.456"); });
});

describe("teléfonos", () => {
  it.each([["11 2345-6789"], ["011 15 2345 6789"], ["+54 9 11 2345-6789"], ["5491123456789"], ["54 11 2345 6789"], ["1123456789"]])(
    "%s", (t) => expect(leerTelefono(t)).toBe("5491123456789"));
  it("interior", () => { expect(leerTelefono("0351 15 123-4567")).toBe("5493511234567"); expect(leerTelefono("2966 15 412345")).toBe("5492966412345"); });
  it("sin código de área", () => { expect(leerTelefono("15 2345-6789")).toBeNull(); expect(leerTelefono("4567-1234")).toBeNull(); });
});

describe("estado de la cuota", () => {
  const c = { monto: 100, pagado: 0, vencimiento: "2026-05-10" };
  it("el día del vencimiento todavía no está vencida", () => {
    expect(estadoCuota(c, "2026-05-10")).toBe("pendiente");
    expect(estadoCuota(c, "2026-05-11")).toBe("vencida");
    expect(estadoCuota({ ...c, pagado: 40 }, "2026-05-10")).toBe("parcial");
    expect(estadoCuota({ ...c, pagado: 40 }, "2026-05-11")).toBe("vencida");
    expect(estadoCuota({ ...c, pagado: 100 }, "2026-05-11")).toBe("pagada");
  });
});

describe("planilla", () => {
  it("reconoce títulos con acentos, filas vacías y números", () => {
    const r = leerPlanilla([["Listado 2026"], [], ["Apellido", "Nombre", "N° DNI", "Documento", "Teléfono"], ["Paz", "Ana", "", 30100200, "11 2345 6789"], [], ["Ríos", "Leo", "", "", ""], ["Paz", "Eva", "", "30.100.200", "123"]]);
    if ("error" in r) throw new Error(r.error);
    expect(r.filas[0]!.datos).toMatchObject({ nombre: "Ana", apellido: "Paz", dni: "30100200", telefono: "5491123456789" });
    expect(r.filas[1]).toMatchObject({ fila: 6, datos: null, errores: ["falta el DNI"] });
    expect(r.filas[2]!.errores).toEqual(["DNI repetido en la fila 4"]);
  });
  it("separa nombre y apellido en una sola columna", () => {
    const una = (titulo: string, valor: string) => {
      const r = leerPlanilla([[titulo, "DNI"], [valor, "30100200"]]);
      return "error" in r ? r.error : `${r.filas[0]!.datos?.nombre}|${r.filas[0]!.datos?.apellido}`;
    };
    expect(una("Alumno", "Paz, Ana María")).toBe("Ana María|Paz");
    expect(una("Nombre y apellido", "Ana María Paz")).toBe("Ana María|Paz");
    expect(una("Apellido y nombre", "Paz Ana María")).toBe("Ana María|Paz");
  });
  it("explica qué falta", () => expect(leerPlanilla([["Nombre"], ["Ana"]])).toHaveProperty("error"));
});
