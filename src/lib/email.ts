import { ErrorUsuario } from "./errores";

export async function enviarEmail(m: { para: string; asunto: string; texto: string }) {
  const { RESEND_API_KEY: apiKey, EMAIL_FROM: desde } = process.env;
  if (!apiKey || !desde) {
    if (process.env.NODE_ENV === "production" && process.env.EMAIL_EN_CONSOLA !== "1") {
      console.error("Faltan RESEND_API_KEY o EMAIL_FROM");
      throw new ErrorUsuario("El envío de emails todavía no está configurado.");
    }
    console.log(`\n[email a ${m.para}] ${m.asunto}\n${m.texto}\n`);
    return;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: desde, to: [m.para], subject: m.asunto, text: m.texto }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!r?.ok) {
    console.error("Resend rechazó el envío", r?.status, await r?.text().catch(() => ""));
    throw new ErrorUsuario("No pudimos enviar el email. Probá de nuevo en unos minutos.");
  }
}
