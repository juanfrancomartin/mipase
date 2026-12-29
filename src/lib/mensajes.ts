import { pesos } from "@/dominio/dinero";
import { tokenAlumno } from "./cripto";
import { urlBase } from "./entorno";

export const linkAlumno = (a: { id: string; versionLink: number }) => `${urlBase()}/a/${tokenAlumno(a.id, a.versionLink)}`;

export const mensajeLink = (nombre: string, gimnasio: string, link: string) =>
  `Hola ${nombre}, este es tu link personal de ${gimnasio}. Ahí ves tu cuota y los datos para pagar. Guardalo, es solo para vos: ${link}`;

export const mensajeDeuda = (nombre: string, gimnasio: string, deuda: number, alias: string, link: string) =>
  `Hola ${nombre}, te escribimos de ${gimnasio}. Tenés ${pesos(deuda)} pendientes de tu cuota. Podés transferir al alias ${alias}. Acá ves el detalle: ${link}`;
