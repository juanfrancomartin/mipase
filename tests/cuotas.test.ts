import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { alumnos, asignaciones, cuotas } from "@/db/esquema";
import { hoy, periodoDe, sumarDias, sumarMeses } from "@/dominio/fechas";
import { crearAlumno, darDeBaja, editarAlumno, importarAlumnos, obtenerAlumno, reactivar } from "@/servicios/alumnos";
import { anularCobro, anularCuota, cuentasDelGimnasio, cuotasDelAlumno, editarCuota, generarCuotas, registrarCobro, resumenDelMes } from "@/servicios/cuotas";
import { borrarDemo, cargarDemo } from "@/servicios/demo";
import { guardarPlan, planesActivos, quitarPlan } from "@/servicios/gimnasio";
import { alumnoNuevo, bd, gimnasioNuevo, otroDni } from "./ayuda";

const cobro = (cuotaId: string, monto: number, id: string = crypto.randomUUID()) => ({ id, cuotaId, monto, medio: "efectivo" as const, fecha: hoy() });
const proximo = sumarMeses(periodoDe(hoy()), 1);

describe("generación de cuotas", () => {
  it("crea una sola por mes, aunque corra varias veces a la vez", async () => {
    const g = await gimnasioNuevo(); await alumnoNuevo(g);
    const r = await Promise.all([1, 2, 3, 4].map(() => generarCuotas(bd, { gimnasioId: g.gimnasioId, hoy: proximo })));
    expect(r.reduce((a, b) => a + b)).toBe(1);
  });
  it("vence el día configurado, o el día de alta si ya pasó", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g); const b = await alumnoNuevo(g);
    await generarCuotas(bd, { alumnoIds: [a.id], hoy: proximo });
    await generarCuotas(bd, { alumnoIds: [b.id], hoy: sumarDias(proximo, 19) });
    expect((await cuotasDelAlumno(bd, g.gimnasioId, a.id))[0]!.vencimiento).toBe(sumarDias(proximo, 9));
    expect((await cuotasDelAlumno(bd, g.gimnasioId, b.id))[0]!.vencimiento).toBe(sumarDias(proximo, 19));
  });
  it("no cobra a las bajas ni antes del primer mes acordado", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g);
    await darDeBaja(bd, g.autor, a.id, false);
    const futuro = await crearAlumno(bd, g.autor, { nombre: "Leo", apellido: "Ríos", dni: otroDni(), telefono: null, email: null, planId: g.planId }, { cobrar: false });
    expect(await generarCuotas(bd, { gimnasioId: g.gimnasioId })).toBe(0);
    expect(await cuotasDelAlumno(bd, g.gimnasioId, futuro)).toHaveLength(0);
    expect(await generarCuotas(bd, { gimnasioId: g.gimnasioId, hoy: proximo })).toBe(1);
  });
  it("un cambio de precio no toca las cuotas ya creadas", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g);
    await guardarPlan(bd, g.gimnasioId, { id: g.planId, nombre: "Pase libre", precio: 3_000_000 });
    await generarCuotas(bd, { gimnasioId: g.gimnasioId, hoy: proximo });
    expect((await cuotasDelAlumno(bd, g.gimnasioId, a.id)).map((c) => c.monto)).toEqual([3_000_000, 2_500_000]);
  });
});

describe("cobros", () => {
  it("se paga en partes y se puede deshacer", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g); const c1 = cobro(a.cuotaId, 1_000_000);
    const estado = async () => { const [c] = await cuotasDelAlumno(bd, g.gimnasioId, a.id); return [c!.estado, c!.saldo]; };
    await registrarCobro(bd, g.autor, c1); expect(await estado()).toEqual(["parcial", 1_500_000]);
    await registrarCobro(bd, g.autor, cobro(a.cuotaId, 1_500_000)); expect(await estado()).toEqual(["pagada", 0]);
    expect(await resumenDelMes(bd, g.gimnasioId)).toEqual({ total: 2_500_000, pagado: 2_500_000 });
    await anularCobro(bd, g.autor, c1.id); await anularCobro(bd, g.autor, c1.id); expect(await estado()).toEqual(["parcial", 1_000_000]);
  });
  it("dos cobros simultáneos nunca superan la cuota", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g);
    const r = await Promise.allSettled(Array.from({ length: 6 }, () => registrarCobro(bd, g.autor, cobro(a.cuotaId, 2_500_000))));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });
  it("el mismo cobro enviado dos veces se registra una vez", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g); const c = cobro(a.cuotaId, 500_000);
    await Promise.all([registrarCobro(bd, g.autor, c), registrarCobro(bd, g.autor, c)]);
    expect((await cuotasDelAlumno(bd, g.gimnasioId, a.id))[0]!.pagado).toBe(500_000);
  });
  it("no deja anular ni bajar una cuota por debajo de lo pagado", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g);
    await registrarCobro(bd, g.autor, cobro(a.cuotaId, 1_000_000));
    await expect(anularCuota(bd, g.autor, a.cuotaId, true)).rejects.toThrow("tiene pagos");
    await expect(editarCuota(bd, g.autor, a.cuotaId, { monto: 900_000, vencimiento: hoy() })).rejects.toThrow("Ya se pagaron");
    await editarCuota(bd, g.autor, a.cuotaId, { monto: 1_000_000, vencimiento: hoy() });
    expect((await cuotasDelAlumno(bd, g.gimnasioId, a.id))[0]!.estado).toBe("pagada");
  });
});

describe("tablero", () => {
  it("clasifica y suma la deuda de todos los meses", async () => {
    const g = await gimnasioNuevo(); const debe = await alumnoNuevo(g), vencido = await alumnoNuevo(g), alDia = await alumnoNuevo(g);
    await bd.update(cuotas).set({ vencimiento: sumarDias(hoy(), 3) }).where(eq(cuotas.gimnasioId, g.gimnasioId));
    await registrarCobro(bd, g.autor, cobro(vencido.cuotaId, 2_500_000));
    await registrarCobro(bd, g.autor, cobro(alDia.cuotaId, 2_500_000));
    await bd.insert(cuotas).values({ gimnasioId: g.gimnasioId, alumnoId: vencido.id, periodo: sumarMeses(periodoDe(hoy()), -1), concepto: "x", monto: 700_000, vencimiento: sumarDias(hoy(), -20) });
    const filas = Object.fromEntries((await cuentasDelGimnasio(bd, g.gimnasioId)).map((f) => [f.id, [f.estado, f.deuda]]));
    expect(filas).toEqual({ [debe.id]: ["debe", 2_500_000], [vencido.id]: ["vencido", 700_000], [alDia.id]: ["al_dia", 0] });
  });
});

describe("alumnos", () => {
  it("la baja perdona solo cuotas sin pagos, y al volver se le cobra el mes", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g), b = await alumnoNuevo(g);
    await registrarCobro(bd, g.autor, cobro(b.cuotaId, 1));
    await darDeBaja(bd, g.autor, a.id, true); await darDeBaja(bd, g.autor, b.id, true);
    expect((await cuotasDelAlumno(bd, g.gimnasioId, a.id))[0]!.estado).toBe("anulada");
    expect((await cuotasDelAlumno(bd, g.gimnasioId, b.id))[0]!.estado).not.toBe("anulada");
    await reactivar(bd, g.autor, a.id);
    expect((await obtenerAlumno(bd, g.gimnasioId, a.id))!.estado).toBe("activo");
    expect((await cuotasDelAlumno(bd, g.gimnasioId, a.id))[0]!.estado).not.toBe("anulada");
  });
  it("importa los nuevos, respeta los existentes y reconoce el plan", async () => {
    const g = await gimnasioNuevo(); const existente = await alumnoNuevo(g);
    await guardarPlan(bd, g.gimnasioId, { nombre: "Dos veces", precio: 1_800_000 });
    const fila = (dni: string, plan: string | null) => ({ nombre: "Leo", apellido: "Ríos", dni, telefono: null, email: null, plan });
    const dni = otroDni();
    expect(await importarAlumnos(bd, g.autor, [fila(existente.dni, null), fila(dni, "DOS VECES"), fila(otroDni(), "otro")], g.planId, true)).toEqual({ nuevos: 2, existentes: 1 });
    const [nuevo] = await bd.select().from(alumnos).where(eq(alumnos.dni, dni));
    expect((await cuotasDelAlumno(bd, g.gimnasioId, nuevo!.id))[0]!.monto).toBe(1_800_000);
    expect((await obtenerAlumno(bd, g.gimnasioId, existente.id))!.nombre).toBe("Ana");
  });
  it("no quita un plan en uso", async () => {
    const g = await gimnasioNuevo(); await alumnoNuevo(g);
    expect((await planesActivos(bd, g.gimnasioId))[0]!.alumnos).toBe(1);
    await expect(quitarPlan(bd, g.gimnasioId, g.planId)).rejects.toThrow("Hay alumnos");
  });
  it("la demo se borra sin tocar alumnos reales", async () => {
    const g = await gimnasioNuevo(); await cargarDemo(bd, g.autor);
    const estados = (await cuentasDelGimnasio(bd, g.gimnasioId)).map((f) => f.estado);
    expect(new Set(estados)).toEqual(new Set(["vencido", "debe", "al_dia"]));
    const real = await alumnoNuevo(g); await borrarDemo(bd, g.autor);
    expect((await cuentasDelGimnasio(bd, g.gimnasioId)).map((f) => f.id)).toEqual([real.id]);
  });
});

describe("separación entre gimnasios", () => {
  it("un dueño no puede ver ni tocar nada de otro", async () => {
    const g = await gimnasioNuevo(), otro = await gimnasioNuevo(); const a = await alumnoNuevo(g); const c = cobro(a.cuotaId, 100);
    await registrarCobro(bd, g.autor, c);
    expect(await obtenerAlumno(bd, otro.gimnasioId, a.id)).toBeNull();
    expect(await cuotasDelAlumno(bd, otro.gimnasioId, a.id)).toEqual([]);
    await expect(registrarCobro(bd, otro.autor, cobro(a.cuotaId, 100))).rejects.toThrow("No encontramos");
    await expect(editarCuota(bd, otro.autor, a.cuotaId, { monto: 1, vencimiento: hoy() })).rejects.toThrow("No encontramos");
    await anularCobro(bd, otro.autor, c.id); await darDeBaja(bd, otro.autor, a.id, true);
    await editarAlumno(bd, otro.autor, a.id, { nombre: "X", apellido: "X", dni: otroDni(), telefono: null, email: null, planId: otro.planId });
    await guardarPlan(bd, otro.gimnasioId, { id: g.planId, nombre: "X", precio: 1 });
    expect(await obtenerAlumno(bd, g.gimnasioId, a.id)).toMatchObject({ nombre: "Ana", estado: "activo" });
    expect((await cuotasDelAlumno(bd, g.gimnasioId, a.id))[0]!.pagado).toBe(100);
    expect((await planesActivos(bd, g.gimnasioId))[0]!.precio).toBe(2_500_000);
  });
  it("la base rechaza cruzar datos, aunque el código se equivoque", async () => {
    const g = await gimnasioNuevo(), otro = await gimnasioNuevo(); const a = await alumnoNuevo(g), b = await alumnoNuevo(otro); const c = cobro(a.cuotaId, 100);
    await registrarCobro(bd, g.autor, c);
    await expect(bd.insert(asignaciones).values({ gimnasioId: otro.gimnasioId, cuotaId: b.cuotaId, cobroManualId: c.id, monto: 1 })).rejects.toThrow();
    await expect(bd.update(alumnos).set({ planId: otro.planId }).where(eq(alumnos.id, a.id))).rejects.toThrow();
  });
});
