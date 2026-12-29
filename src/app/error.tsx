"use client";
export default function ErrorPagina({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md space-y-4 p-6 pt-16">
      <h1 className="titulo">No pudimos cargar esta pantalla</h1>
      <p className="text-suave">Revisá tu conexión y probá de nuevo.</p>
      <button className="boton-principal" onClick={reset}>Reintentar</button>
    </main>
  );
}
