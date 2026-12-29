import { sql } from "drizzle-orm";
import {
  bigint, boolean, check, date, foreignKey, index, integer, jsonb, pgEnum, pgTable, text, timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

/**
 * Convenciones:
 * - Importes en centavos (enteros). Nunca decimales de punto flotante.
 * - `periodo` es siempre el día 1 del mes de la cuota.
 * - Toda tabla con datos de un gimnasio lleva `gimnasio_id`, y las claves foráneas
 *   lo incluyen: la base rechaza vincular datos de dos gimnasios distintos.
 * - RLS activado sin políticas: la API pública de Supabase no puede leer nada.
 *   La app entra con el rol dueño de las tablas.
 */
const id = () => uuid("id").primaryKey().defaultRandom();
const creado = () => timestamp("creado_en", { withTimezone: true }).notNull().defaultNow();
const centavos = (nombre: string) => bigint(nombre, { mode: "number" });
const momento = (nombre: string) => timestamp(nombre, { withTimezone: true });

export const estadoAlumno = pgEnum("estado_alumno", ["activo", "baja"]);
export const medioCobro = pgEnum("medio_cobro", ["efectivo", "otro"]);

export const gimnasios = pgTable("gimnasios", {
  id: id(),
  nombre: text("nombre").notNull(),
  alias: text("alias").notNull(),
  titular: text("titular"),
  diaVencimiento: integer("dia_vencimiento").notNull().default(10),
  creadoEn: creado(),
}, (t) => [check("dia_vencimiento_valido", sql`${t.diaVencimiento} between 1 and 28`)]).enableRLS();

export const usuarios = pgTable("usuarios", {
  id: id(),
  email: text("email").notNull().unique(),
  gimnasioId: uuid("gimnasio_id").references(() => gimnasios.id),
  creadoEn: creado(),
}).enableRLS();

export const codigosIngreso = pgTable("codigos_ingreso", {
  id: id(),
  email: text("email").notNull(),
  ipHash: text("ip_hash").notNull(),
  codigoHash: text("codigo_hash").notNull(),
  intentos: integer("intentos").notNull().default(0),
  venceEn: momento("vence_en").notNull(),
  usadoEn: momento("usado_en"),
  creadoEn: creado(),
}, (t) => [index().on(t.email, t.creadoEn), index().on(t.ipHash, t.creadoEn)]).enableRLS();

export const planes = pgTable("planes", {
  id: id(),
  gimnasioId: uuid("gimnasio_id").notNull().references(() => gimnasios.id),
  nombre: text("nombre").notNull(),
  precio: centavos("precio").notNull(),
  activo: boolean("activo").notNull().default(true),
  creadoEn: creado(),
}, (t) => [
  unique("planes_gimnasio_id_id").on(t.gimnasioId, t.id),
  uniqueIndex("planes_nombre_activo").on(t.gimnasioId, sql`lower(${t.nombre})`).where(sql`${t.activo}`),
  check("precio_valido", sql`${t.precio} >= 0`),
]).enableRLS();

export const alumnos = pgTable("alumnos", {
  id: id(),
  gimnasioId: uuid("gimnasio_id").notNull().references(() => gimnasios.id),
  nombre: text("nombre").notNull(),
  apellido: text("apellido").notNull(),
  dni: text("dni").notNull(),
  telefono: text("telefono"),
  email: text("email"),
  planId: uuid("plan_id").notNull(),
  estado: estadoAlumno("estado").notNull().default("activo"),
  /** Primer mes que se le cobra. */
  cobrarDesde: date("cobrar_desde").notNull(),
  /** Al aumentar la versión, el link personal anterior deja de servir. */
  versionLink: integer("version_link").notNull().default(1),
  intentosDni: integer("intentos_dni").notNull().default(0),
  bloqueadoHasta: momento("bloqueado_hasta"),
  esDemo: boolean("es_demo").notNull().default(false),
  creadoEn: creado(),
}, (t) => [
  unique("alumnos_gimnasio_id_id").on(t.gimnasioId, t.id),
  unique("alumnos_gimnasio_dni").on(t.gimnasioId, t.dni),
  foreignKey({ columns: [t.gimnasioId, t.planId], foreignColumns: [planes.gimnasioId, planes.id] }),
  check("dni_valido", sql`${t.dni} ~ '^[1-9][0-9]{6,7}$'`),
]).enableRLS();

export const sesiones = pgTable("sesiones", {
  tokenHash: text("token_hash").primaryKey(),
  usuarioId: uuid("usuario_id").references(() => usuarios.id, { onDelete: "cascade" }),
  alumnoId: uuid("alumno_id").references(() => alumnos.id, { onDelete: "cascade" }),
  venceEn: momento("vence_en").notNull(),
  creadoEn: creado(),
}, (t) => [
  index().on(t.alumnoId),
  check("sesion_de_uno", sql`num_nonnulls(${t.usuarioId}, ${t.alumnoId}) = 1`),
]).enableRLS();

export const cuotas = pgTable("cuotas", {
  id: id(),
  gimnasioId: uuid("gimnasio_id").notNull(),
  alumnoId: uuid("alumno_id").notNull(),
  periodo: date("periodo").notNull(),
  concepto: text("concepto").notNull(),
  monto: centavos("monto").notNull(),
  vencimiento: date("vencimiento").notNull(),
  anuladaEn: momento("anulada_en"),
  creadoEn: creado(),
}, (t) => [
  unique("cuotas_gimnasio_id_id").on(t.gimnasioId, t.id),
  unique("cuotas_alumno_periodo").on(t.alumnoId, t.periodo),
  index().on(t.gimnasioId, t.periodo),
  foreignKey({ columns: [t.gimnasioId, t.alumnoId], foreignColumns: [alumnos.gimnasioId, alumnos.id] }).onDelete("cascade"),
  check("cuota_monto_valido", sql`${t.monto} >= 0`),
  check("cuota_periodo_valido", sql`extract(day from ${t.periodo}) = 1`),
]).enableRLS();

export const cobrosManuales = pgTable("cobros_manuales", {
  id: id(),
  gimnasioId: uuid("gimnasio_id").notNull().references(() => gimnasios.id),
  alumnoId: uuid("alumno_id").notNull(),
  medio: medioCobro("medio").notNull(),
  monto: centavos("monto").notNull(),
  fecha: date("fecha").notNull(),
  anuladoEn: momento("anulado_en"),
  creadoEn: creado(),
}, (t) => [
  unique("cobros_gimnasio_id_id").on(t.gimnasioId, t.id),
  foreignKey({ columns: [t.gimnasioId, t.alumnoId], foreignColumns: [alumnos.gimnasioId, alumnos.id] }).onDelete("cascade"),
  check("cobro_monto_valido", sql`${t.monto} > 0`),
]).enableRLS();

/** Qué dinero cubre qué cuota. El saldo de una cuota sale siempre de acá. */
export const asignaciones = pgTable("asignaciones", {
  id: id(),
  gimnasioId: uuid("gimnasio_id").notNull(),
  cuotaId: uuid("cuota_id").notNull(),
  cobroManualId: uuid("cobro_manual_id").notNull(),
  monto: centavos("monto").notNull(),
  deshechaEn: momento("deshecha_en"),
  creadoEn: creado(),
}, (t) => [
  index().on(t.cuotaId),
  index().on(t.cobroManualId),
  foreignKey({ columns: [t.gimnasioId, t.cuotaId], foreignColumns: [cuotas.gimnasioId, cuotas.id] }).onDelete("cascade"),
  foreignKey({ columns: [t.gimnasioId, t.cobroManualId], foreignColumns: [cobrosManuales.gimnasioId, cobrosManuales.id] }).onDelete("cascade"),
  check("asignacion_monto_valido", sql`${t.monto} > 0`),
]).enableRLS();

export const auditoria = pgTable("auditoria", {
  id: id(),
  gimnasioId: uuid("gimnasio_id").notNull().references(() => gimnasios.id),
  usuarioId: uuid("usuario_id").references(() => usuarios.id),
  accion: text("accion").notNull(),
  detalle: jsonb("detalle").notNull().default({}),
  creadoEn: creado(),
}, (t) => [index().on(t.gimnasioId, t.creadoEn)]).enableRLS();
