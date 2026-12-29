import Link from "next/link";
export default function NoEncontrada() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-6 pt-16">
      <h1 className="titulo">No encontramos esta página</h1>
      <Link href="/" className="boton-principal">Ir al inicio</Link>
    </main>
  );
}
