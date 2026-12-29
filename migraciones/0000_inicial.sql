CREATE TYPE "public"."estado_alumno" AS ENUM('activo', 'baja');--> statement-breakpoint
CREATE TYPE "public"."medio_cobro" AS ENUM('efectivo', 'otro');--> statement-breakpoint
CREATE TABLE "alumnos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gimnasio_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"apellido" text NOT NULL,
	"dni" text NOT NULL,
	"telefono" text,
	"email" text,
	"plan_id" uuid NOT NULL,
	"estado" "estado_alumno" DEFAULT 'activo' NOT NULL,
	"cobrar_desde" date NOT NULL,
	"version_link" integer DEFAULT 1 NOT NULL,
	"intentos_dni" integer DEFAULT 0 NOT NULL,
	"bloqueado_hasta" timestamp with time zone,
	"es_demo" boolean DEFAULT false NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alumnos_gimnasio_id_id" UNIQUE("gimnasio_id","id"),
	CONSTRAINT "alumnos_gimnasio_dni" UNIQUE("gimnasio_id","dni"),
	CONSTRAINT "dni_valido" CHECK ("alumnos"."dni" ~ '^[1-9][0-9]{6,7}$')
);
--> statement-breakpoint
ALTER TABLE "alumnos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "asignaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gimnasio_id" uuid NOT NULL,
	"cuota_id" uuid NOT NULL,
	"cobro_manual_id" uuid NOT NULL,
	"monto" bigint NOT NULL,
	"deshecha_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asignacion_monto_valido" CHECK ("asignaciones"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "asignaciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "auditoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gimnasio_id" uuid NOT NULL,
	"usuario_id" uuid,
	"accion" text NOT NULL,
	"detalle" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auditoria" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cobros_manuales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gimnasio_id" uuid NOT NULL,
	"alumno_id" uuid NOT NULL,
	"medio" "medio_cobro" NOT NULL,
	"monto" bigint NOT NULL,
	"fecha" date NOT NULL,
	"anulado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cobros_gimnasio_id_id" UNIQUE("gimnasio_id","id"),
	CONSTRAINT "cobro_monto_valido" CHECK ("cobros_manuales"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "cobros_manuales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "codigos_ingreso" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"ip_hash" text NOT NULL,
	"codigo_hash" text NOT NULL,
	"intentos" integer DEFAULT 0 NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"usado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "codigos_ingreso" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cuotas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gimnasio_id" uuid NOT NULL,
	"alumno_id" uuid NOT NULL,
	"periodo" date NOT NULL,
	"concepto" text NOT NULL,
	"monto" bigint NOT NULL,
	"vencimiento" date NOT NULL,
	"anulada_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cuotas_gimnasio_id_id" UNIQUE("gimnasio_id","id"),
	CONSTRAINT "cuotas_alumno_periodo" UNIQUE("alumno_id","periodo"),
	CONSTRAINT "cuota_monto_valido" CHECK ("cuotas"."monto" >= 0),
	CONSTRAINT "cuota_periodo_valido" CHECK (extract(day from "cuotas"."periodo") = 1)
);
--> statement-breakpoint
ALTER TABLE "cuotas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gimnasios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"alias" text NOT NULL,
	"titular" text,
	"dia_vencimiento" integer DEFAULT 10 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dia_vencimiento_valido" CHECK ("gimnasios"."dia_vencimiento" between 1 and 28)
);
--> statement-breakpoint
ALTER TABLE "gimnasios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "planes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gimnasio_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"precio" bigint NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "planes_gimnasio_id_id" UNIQUE("gimnasio_id","id"),
	CONSTRAINT "precio_valido" CHECK ("planes"."precio" >= 0)
);
--> statement-breakpoint
ALTER TABLE "planes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sesiones" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid,
	"alumno_id" uuid,
	"vence_en" timestamp with time zone NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sesion_de_uno" CHECK (num_nonnulls("sesiones"."usuario_id", "sesiones"."alumno_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "sesiones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"gimnasio_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "usuarios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "alumnos" ADD CONSTRAINT "alumnos_gimnasio_id_gimnasios_id_fk" FOREIGN KEY ("gimnasio_id") REFERENCES "public"."gimnasios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alumnos" ADD CONSTRAINT "alumnos_gimnasio_id_plan_id_planes_gimnasio_id_id_fk" FOREIGN KEY ("gimnasio_id","plan_id") REFERENCES "public"."planes"("gimnasio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asignaciones" ADD CONSTRAINT "asignaciones_gimnasio_id_cuota_id_cuotas_gimnasio_id_id_fk" FOREIGN KEY ("gimnasio_id","cuota_id") REFERENCES "public"."cuotas"("gimnasio_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asignaciones" ADD CONSTRAINT "asignaciones_gimnasio_id_cobro_manual_id_cobros_manuales_gimnasio_id_id_fk" FOREIGN KEY ("gimnasio_id","cobro_manual_id") REFERENCES "public"."cobros_manuales"("gimnasio_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_gimnasio_id_gimnasios_id_fk" FOREIGN KEY ("gimnasio_id") REFERENCES "public"."gimnasios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobros_manuales" ADD CONSTRAINT "cobros_manuales_gimnasio_id_gimnasios_id_fk" FOREIGN KEY ("gimnasio_id") REFERENCES "public"."gimnasios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobros_manuales" ADD CONSTRAINT "cobros_manuales_gimnasio_id_alumno_id_alumnos_gimnasio_id_id_fk" FOREIGN KEY ("gimnasio_id","alumno_id") REFERENCES "public"."alumnos"("gimnasio_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuotas" ADD CONSTRAINT "cuotas_gimnasio_id_alumno_id_alumnos_gimnasio_id_id_fk" FOREIGN KEY ("gimnasio_id","alumno_id") REFERENCES "public"."alumnos"("gimnasio_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planes" ADD CONSTRAINT "planes_gimnasio_id_gimnasios_id_fk" FOREIGN KEY ("gimnasio_id") REFERENCES "public"."gimnasios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_alumno_id_alumnos_id_fk" FOREIGN KEY ("alumno_id") REFERENCES "public"."alumnos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_gimnasio_id_gimnasios_id_fk" FOREIGN KEY ("gimnasio_id") REFERENCES "public"."gimnasios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asignaciones_cuota_id_index" ON "asignaciones" USING btree ("cuota_id");--> statement-breakpoint
CREATE INDEX "asignaciones_cobro_manual_id_index" ON "asignaciones" USING btree ("cobro_manual_id");--> statement-breakpoint
CREATE INDEX "auditoria_gimnasio_id_creado_en_index" ON "auditoria" USING btree ("gimnasio_id","creado_en");--> statement-breakpoint
CREATE INDEX "codigos_ingreso_email_creado_en_index" ON "codigos_ingreso" USING btree ("email","creado_en");--> statement-breakpoint
CREATE INDEX "codigos_ingreso_ip_hash_creado_en_index" ON "codigos_ingreso" USING btree ("ip_hash","creado_en");--> statement-breakpoint
CREATE INDEX "cuotas_gimnasio_id_periodo_index" ON "cuotas" USING btree ("gimnasio_id","periodo");--> statement-breakpoint
CREATE UNIQUE INDEX "planes_nombre_activo" ON "planes" USING btree ("gimnasio_id",lower("nombre")) WHERE "planes"."activo";--> statement-breakpoint
CREATE INDEX "sesiones_alumno_id_index" ON "sesiones" USING btree ("alumno_id");