import { MessageCircle } from "lucide-react";
import { useId } from "react";
import type { EstadoCuenta, EstadoCuota } from "@/dominio/cuota";
import { linkWhatsApp } from "@/dominio/identidad";

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-bold tracking-tight">
      <svg viewBox="0 0 40 32" width="30" height="24" aria-hidden><path fill="var(--color-marca)" d="M0 4a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v7a5 5 0 0 0 0 10v7a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4v-7a5 5 0 0 0 0-10z" /><path fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" d="m12 16 6 6 11-12" /></svg>
      MiPase
    </span>
  );
}

const ESTILO: Record<EstadoCuota | EstadoCuenta, [string, string]> = {
  pagada: ["Pagada", "bg-bien-tenue text-bien"], al_dia: ["Al día", "bg-bien-tenue text-bien"],
  parcial: ["Pago parcial", "bg-ojo-tenue text-ojo"], pendiente: ["Pendiente", "bg-ojo-tenue text-ojo"], debe: ["Debe", "bg-ojo-tenue text-ojo"],
  vencida: ["Vencida", "bg-mal-tenue text-mal"], vencido: ["Vencido", "bg-mal-tenue text-mal"],
  anulada: ["Anulada", "bg-fondo text-suave"],
};
export function Etiqueta({ estado }: { estado: EstadoCuota | EstadoCuenta }) {
  const [texto, clase] = ESTILO[estado];
  return <span className={`inline-block shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold ${clase}`}>{texto}</span>;
}

export function Campo({ etiqueta, ayuda, ...p }: { etiqueta: string; ayuda?: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const idAyuda = useId();
  return (
    <div>
      <label className="block font-medium">
        {etiqueta}
        <input {...p} className="campo font-normal" aria-describedby={ayuda ? idAyuda : undefined} />
      </label>
      {ayuda && <p id={idAyuda} className="mt-1 text-sm text-suave">{ayuda}</p>}
    </div>
  );
}

export function Selector({ etiqueta, children, ...p }: { etiqueta: string; name: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <label className="block font-medium">{etiqueta}<select {...p} className="campo font-normal">{children}</select></label>;
}

export function WhatsApp({ telefono, mensaje, children, className = "boton-secundario", nombre }: {
  telefono: string | null; mensaje: string; children?: React.ReactNode; className?: string; nombre: string;
}) {
  return (
    <a href={linkWhatsApp(telefono, mensaje)} target="_blank" rel="noopener noreferrer" className={className}
      aria-label={children ? undefined : `Escribirle a ${nombre} por WhatsApp`}>
      <MessageCircle size={20} aria-hidden />{children}
    </a>
  );
}
