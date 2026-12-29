"use client";
import { Check, Copy } from "lucide-react";
import { createContext, startTransition, useActionState, useContext, useState } from "react";
import type { Estado } from "@/lib/accion";

type Accion = (e: Estado, f: FormData) => Promise<Estado>;
const Enviando = createContext(false);

/** Formulario que conserva lo escrito si hay un error y muestra el resultado. */
export function Formulario({ accion, children, className }: { accion: Accion; children: React.ReactNode; className?: string }) {
  const [estado, despachar, pendiente] = useActionState(accion, {});
  return (
    <form className={className} onSubmit={(e) => {
      e.preventDefault();
      if (pendiente) return;
      const datos = new FormData(e.currentTarget);
      startTransition(() => despachar(datos));
    }}>
      <Enviando value={pendiente}>{children}</Enviando>
      <div aria-live="polite" className="empty:mt-0!">
        {!pendiente && estado.error && <p className="mt-3 rounded-lg bg-mal-tenue px-3 py-2 font-medium text-mal">{estado.error}</p>}
        {!pendiente && estado.ok && <p className="mt-3 rounded-lg bg-bien-tenue px-3 py-2 font-medium text-bien">{estado.ok}</p>}
      </div>
    </form>
  );
}

export function Enviar({ children, className = "boton-principal w-full" }: { children: React.ReactNode; className?: string }) {
  const pendiente = useContext(Enviando);
  return <button type="submit" className={className} disabled={pendiente} aria-busy={pendiente}>{pendiente ? "Un momento…" : children}</button>;
}

/** Para acciones delicadas: el primer toque pregunta, el segundo confirma. */
export function Confirmar({ texto, pregunta, si, children, className = "boton-texto" }: {
  texto: string; pregunta: string; si: string; children?: React.ReactNode; className?: string;
}) {
  const [abierto, abrir] = useState(false);
  if (!abierto) return <button type="button" className={className} onClick={() => abrir(true)}>{texto}</button>;
  return (
    <div className="space-y-3 rounded-lg border border-linea p-3">
      <p className="font-medium">{pregunta}</p>
      {children}
      <div className="flex flex-wrap gap-2">
        <Enviar className="boton bg-mal text-white hover:opacity-90">{si}</Enviar>
        <button type="button" className="boton-secundario" onClick={() => abrir(false)}>Volver</button>
      </div>
    </div>
  );
}

export function Copiar({ valor, que, children, className = "boton-secundario" }: { valor: string; que: string; children?: React.ReactNode; className?: string }) {
  const [estado, cambiar] = useState<"" | "ok" | "error">("");
  async function copiar() {
    try { await navigator.clipboard.writeText(valor); cambiar("ok"); } catch { cambiar("error"); }
    setTimeout(() => cambiar(""), 2500);
  }
  return (
    <button type="button" className={className} onClick={copiar} aria-label={`Copiar ${que}`}>
      {estado === "ok" ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
      <span aria-live="polite">{estado === "ok" ? "Copiado" : estado === "error" ? "No se pudo copiar" : (children ?? "Copiar")}</span>
    </button>
  );
}
