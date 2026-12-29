"use client";
import { House, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const SECCIONES = [
  { href: "/panel", texto: "Inicio", Icono: House },
  { href: "/panel/alumnos", texto: "Alumnos", Icono: Users },
  { href: "/panel/ajustes", texto: "Ajustes", Icono: Settings },
];

export function Navegacion() {
  const ruta = usePathname();
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-10 border-t border-linea bg-papel pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:bg-transparent">
      <ul className="mx-auto flex max-w-md md:max-w-none md:gap-1">
        {SECCIONES.map(({ href, texto, Icono }) => {
          const activa = href === "/panel" ? ruta === href : ruta.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={activa ? "page" : undefined}
                className={`flex min-h-15 flex-col items-center justify-center gap-0.5 text-sm font-semibold md:min-h-11 md:flex-row md:gap-2 md:rounded-lg md:px-4 md:text-base ${activa ? "text-marca md:bg-marca-tenue" : "text-suave hover:text-tinta"}`}>
                <Icono size={22} aria-hidden />{texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
