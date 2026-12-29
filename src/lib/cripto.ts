import { createHash, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/** Una clave distinta por uso, todas derivadas de APP_SECRET. */
function clave(uso: "codigo" | "link" | "ip"): Buffer {
  const secreto = process.env.APP_SECRET;
  if (!secreto || secreto.length < 32) throw new Error("Falta APP_SECRET (mínimo 32 caracteres)");
  return Buffer.from(hkdfSync("sha256", secreto, "mipase", uso, 32));
}

const hmac = (uso: "codigo" | "link" | "ip", texto: string) => createHmac("sha256", clave(uso)).update(texto).digest();

export function iguales(a: string, b: string) {
  const [x, y] = [a, b].map((t) => createHash("sha256").update(t).digest()) as [Buffer, Buffer];
  return timingSafeEqual(x, y);
}

export const nuevoToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const nuevoCodigo = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const hashCodigo = (email: string, codigo: string) => hmac("codigo", `${email}:${codigo}`).toString("hex");
export const hashIp = (ip: string) => hmac("ip", ip).toString("hex");

/**
 * Link personal del alumno. No se guarda: se recalcula desde el id y la versión,
 * así el dueño puede reenviarlo y también anularlo (aumentando la versión).
 */
export function tokenAlumno(id: string, version: number) {
  const firma = hmac("link", `${id}:${version}`).subarray(0, 16).toString("base64url");
  return Buffer.from(id.replaceAll("-", ""), "hex").toString("base64url") + firma;
}

export function idDeToken(token: string): string | null {
  if (!/^[\w-]{44}$/.test(token)) return null;
  const h = Buffer.from(token.slice(0, 22), "base64url").toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const tokenValido = (token: string, id: string, version: number) => iguales(token, tokenAlumno(id, version));
