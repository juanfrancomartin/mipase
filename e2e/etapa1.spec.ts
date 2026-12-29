import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const foto = async (p: Page, nombre: string) => { if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${nombre}.png`, fullPage: true }); };

async function ingresar(page: Page, email: string) {
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Enviarme el código" }).click();
  await expect(page.getByLabel("Código")).toBeVisible();
  let codigo = "";
  await expect.poll(() => (codigo = readFileSync(".next/e2e.log", "utf8").split(`[email a ${email}] `).at(-1)?.match(/^\d{6}/)?.[0] ?? "")).toHaveLength(6);
  await page.getByLabel("Código").fill(codigo);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

test("el dueño configura, importa, cobra; el alumno ve su cuenta", async ({ page, browser }) => {
  await ingresar(page, `${crypto.randomUUID()}@ejemplo.com`);
  await expect(page.getByRole("heading", { name: "Contanos de tu gimnasio" })).toBeVisible();
  await page.getByLabel("Nombre del gimnasio").fill("Club Norte");
  await page.getByLabel("Alias de Mercado Pago").fill("mal alias");
  await page.getByLabel("Titular").fill("Laura Méndez");
  await page.getByLabel("Nombre del plan").fill("Pase libre");
  await page.getByLabel("Precio por mes").fill("25.000");
  await foto(page, "01-crear");
  await page.getByRole("button", { name: "Crear gimnasio" }).click();
  await expect(page.getByText("Revisá el alias")).toBeVisible();
  await expect(page.getByLabel("Nombre del gimnasio")).toHaveValue("Club Norte");
  await page.getByLabel("Alias de Mercado Pago").fill("club.norte.mp");
  await page.getByRole("button", { name: "Crear gimnasio" }).click();
  await foto(page, "02-vacio");
  await page.getByRole("link", { name: "Importar una planilla" }).click();
  await page.setInputFiles("input[type=file]", {
    name: "alumnos.csv", mimeType: "text/csv",
    buffer: Buffer.from("Nombre;Apellido;DNI;Celular\nJoaquín;Muñoz;30.100.200;11 2345-6789\nEva;Ríos;28.111.222;\nLeo;Paz;12;\n", "latin1"),
  });
  await expect(page.getByText("2 para importar, 1 con problemas")).toBeVisible();
  await foto(page, "03-importar");
  await page.getByRole("button", { name: "Importar 2 alumnos" }).click();
  await expect(page.getByText("Se agregaron 2 alumnos.")).toBeVisible();

  await page.getByRole("link", { name: "Alumnos", exact: true }).click();
  await page.getByPlaceholder("Buscar alumno").fill("munoz");
  await page.getByRole("link", { name: /Muñoz, Joaquín/ }).first().click();
  await expect(page.getByRole("heading", { name: "Joaquín Muñoz" })).toBeVisible();
  const wa = await page.getByRole("link", { name: "Enviar su link" }).getAttribute("href");
  expect(wa).toContain("https://wa.me/5491123456789?text=");
  const link = decodeURIComponent(wa!).match(/http:\/\/localhost:3100\/a\/\S+/)![0];

  // El alumno, en su propio celular.
  const celular = await browser.newContext({ baseURL: "http://localhost:3100", viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] });
  const alumno = await celular.newPage();
  await alumno.goto(link);
  await alumno.getByLabel("Últimos 4 números").fill("9999");
  await alumno.getByRole("button", { name: "Entrar" }).click();
  await expect(alumno.getByText("no coinciden")).toBeVisible();
  await foto(alumno, "04-link");
  await alumno.getByLabel("Últimos 4 números").fill("0200");
  await alumno.getByRole("button", { name: "Entrar" }).click();
  await expect(alumno.getByRole("heading", { name: "Hola, Joaquín" })).toBeVisible();
  await alumno.getByRole("button", { name: "Copiar el alias" }).click();
  expect(await alumno.evaluate(() => navigator.clipboard.readText())).toBe("club.norte.mp");
  await alumno.getByRole("button", { name: "Copiar el monto" }).click();
  expect(await alumno.evaluate(() => navigator.clipboard.readText())).toBe("25000");
  await foto(alumno, "05-alumno-debe");
  await alumno.goto("/panel");
  await expect(alumno).toHaveURL(/ingresar/);

  await foto(page, "06-ficha");
  await page.getByText("Otro cobro o cambios").click();
  await foto(page, "07-ficha-abierta");
  await page.getByLabel("Monto", { exact: true }).fill("10.000");
  await page.getByRole("button", { name: "Registrar cobro" }).click();
  await expect(page.getByText("falta $15.000")).toBeVisible();
  await page.getByRole("button", { name: "Cobré $15.000 en efectivo" }).click();
  await expect(page.getByText("Pagada", { exact: true })).toBeVisible();
  await alumno.goto("/mi");
  await expect(alumno.getByText("Estás al día")).toBeVisible();
  await foto(alumno, "08-alumno-al-dia");
  await page.getByRole("button", { name: "Deshacer" }).first().click();
  await page.getByRole("button", { name: "Deshacer cobro" }).click();
  await expect(page.getByText("falta $15.000")).toBeVisible();

  await page.getByRole("link", { name: "Ajustes" }).click();
  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
  await foto(page, "09-ajustes");
  await celular.close();
});

test("datos de demostración, y la tarea diaria exige su clave", async ({ page, request }) => {
  await ingresar(page, `${crypto.randomUUID()}@ejemplo.com`);
  await page.getByLabel("Nombre del gimnasio").fill("Gimnasio Demo");
  await page.getByLabel("Alias de Mercado Pago").fill("demo.gym.mp");
  await page.getByLabel("Nombre del plan").fill("Pase libre");
  await page.getByLabel("Precio por mes").fill("25.000");
  await page.getByRole("button", { name: "Crear gimnasio" }).click();
  await page.getByRole("button", { name: "Usar datos de demostración" }).click();
  await expect(page.getByText("Cobrado de las cuotas")).toBeVisible();
  await foto(page, "10-tablero");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: /^Todos/ }).click();
  await foto(page, "11-tablero-pc");
  expect((await request.get("/api/cron/diario")).status()).toBe(401);
  expect((await request.get("/api/cron/diario", { headers: { authorization: "Bearer cron-e2e" } })).status()).toBe(200);
});
