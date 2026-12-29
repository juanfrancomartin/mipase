/** Error esperable, con un texto pensado para mostrarle a la persona. */
export class ErrorUsuario extends Error {}

export function esDuplicado(e: unknown, restriccion: string): boolean {
  for (let x = e as { code?: string; constraint_name?: string; cause?: unknown } | undefined; x; x = x.cause as typeof x)
    if (x.code === "23505" && x.constraint_name === restriccion) return true;
  return false;
}
