import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { alumnos } from "@/db/esquema";
import { tokenAlumno } from "@/lib/cripto";
import { darDeBaja, renovarLink } from "@/servicios/alumnos";
import { alumnoDelLink, alumnoDeSesion, ingresarAlumno, ingresarConCodigo, pedirCodigo, usuarioDeSesion } from "@/servicios/acceso";
import { alumnoNuevo, bd, gimnasioNuevo } from "./ayuda";

const nuevoEmail = () => `${crypto.randomUUID()}@ejemplo.com`;
async function codigoPara(email: string) {
  let codigo = "";
  await pedirCodigo(bd, email, crypto.randomUUID(), async (c) => { codigo = c; });
  return codigo;
}
const distinto = (c: string) => (c === "000000" ? "000001" : "000000");

describe("ingreso del dueño", () => {
  it("el código sirve una sola vez", async () => {
    const email = nuevoEmail(); const codigo = await codigoPara(email);
    const r = await Promise.allSettled([1, 2, 3].map(() => ingresarConCodigo(bd, email, codigo)));
    const ok = r.filter((x) => x.status === "fulfilled");
    expect(ok).toHaveLength(1);
    expect(await usuarioDeSesion(bd, (ok[0] as PromiseFulfilledResult<string>).value)).toMatchObject({ email });
  });
  it("se bloquea al quinto intento fallido", async () => {
    const email = nuevoEmail(); const codigo = await codigoPara(email);
    for (let i = 0; i < 5; i++) await expect(ingresarConCodigo(bd, email, distinto(codigo))).rejects.toThrow("no es correcto");
    await expect(ingresarConCodigo(bd, email, codigo)).rejects.toThrow("venció");
  });
  it("limita los pedidos, incluso simultáneos", async () => {
    const email = nuevoEmail();
    const r = await Promise.allSettled(Array.from({ length: 8 }, () => codigoPara(email)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(5);
  });
});

describe("ingreso del alumno", () => {
  it("entra con su link y su DNI, y solo a su cuenta", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g); const b = await alumnoNuevo(g);
    const link = tokenAlumno(a.id, 1);
    const sesion = await ingresarAlumno(bd, link, a.dni.slice(-4));
    expect(await alumnoDeSesion(bd, sesion)).toMatchObject({ id: a.id });
    expect(await usuarioDeSesion(bd, sesion)).toBeNull();
    const mezclado = tokenAlumno(b.id, 1).slice(0, 22) + link.slice(22);
    expect(await alumnoDelLink(bd, mezclado)).toBeNull();
  });
  it("se bloquea una hora al quinto intento, y después se libera", async () => {
    const a = await alumnoNuevo(await gimnasioNuevo()); const link = tokenAlumno(a.id, 1);
    const mal = a.dni.slice(-4) === "0000" ? "1111" : "0000";
    const r = await Promise.allSettled(Array.from({ length: 9 }, () => ingresarAlumno(bd, link, mal)));
    expect(r.filter((x) => x.status === "rejected" && /no coinciden/.test(String(x.reason)))).toHaveLength(5);
    await expect(ingresarAlumno(bd, link, a.dni.slice(-4))).rejects.toThrow("una hora");
    await bd.update(alumnos).set({ bloqueadoHasta: new Date(Date.now() - 1000) }).where(eq(alumnos.id, a.id));
    await expect(ingresarAlumno(bd, link, mal)).rejects.toThrow("no coinciden");
    await ingresarAlumno(bd, link, a.dni.slice(-4));
  });
  it("renovar el link o dar de baja corta el acceso", async () => {
    const g = await gimnasioNuevo(); const a = await alumnoNuevo(g);
    const s1 = await ingresarAlumno(bd, tokenAlumno(a.id, 1), a.dni.slice(-4));
    await renovarLink(bd, g.autor, a.id);
    expect(await alumnoDelLink(bd, tokenAlumno(a.id, 1))).toBeNull();
    expect(await alumnoDeSesion(bd, s1)).toBeNull();
    const s2 = await ingresarAlumno(bd, tokenAlumno(a.id, 2), a.dni.slice(-4));
    await darDeBaja(bd, g.autor, a.id, false);
    expect(await alumnoDeSesion(bd, s2)).toBeNull();
    expect(await alumnoDelLink(bd, tokenAlumno(a.id, 2))).toBeNull();
  });
});
