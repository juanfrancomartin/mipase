import { Campo } from "./ui";

export function CamposGimnasio({ g }: { g?: { nombre: string; alias: string; titular: string | null; diaVencimiento: number } }) {
  return (
    <>
      <Campo etiqueta="Nombre del gimnasio" name="nombre" defaultValue={g?.nombre} required maxLength={80} />
      <Campo etiqueta="Alias de Mercado Pago" name="alias" defaultValue={g?.alias} required autoCapitalize="none" autoCorrect="off" spellCheck={false}
        ayuda="Lo encontrás en la app de Mercado Pago, en “Tu CVU”. Es el que copian los alumnos para transferir." />
      <Campo etiqueta="Titular de la cuenta (opcional)" name="titular" defaultValue={g?.titular ?? ""} maxLength={80}
        ayuda="El alumno lo ve para confirmar que transfiere a la cuenta correcta." />
      <Campo etiqueta="Día de vencimiento de la cuota" name="diaVencimiento" type="number" min={1} max={28} defaultValue={g?.diaVencimiento ?? 10} required />
    </>
  );
}
