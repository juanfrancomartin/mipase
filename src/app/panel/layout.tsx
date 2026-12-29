import type { Metadata } from "next";
import { Navegacion } from "@/componentes/navegacion";
import { Logo } from "@/componentes/ui";
import { exigirDueno } from "@/lib/sesion";

export const metadata: Metadata = { title: "Panel" };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await exigirDueno();
  return (
    <>
      <header className="mx-auto flex max-w-4xl items-center justify-between px-4 pt-4"><Logo /><Navegacion /></header>
      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5 pb-28 md:pb-12">{children}</main>
    </>
  );
}
