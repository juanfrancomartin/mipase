# MiPase

Cobro de cuotas por transferencia y gestión de clases para gimnasios de Argentina.

**Estado:** etapa 1 de 4 (gimnasio, alumnos, planes, cuotas y cobros manuales).
Siguen: 2. Mercado Pago y conciliación · 3. Clases · 4. Caja, recordatorios y reportes.

- [Guía para desplegar y configurar](docs/despliegue.md)

## Desarrollo

Requisitos: Node 22 o superior y PostgreSQL 15 o superior.

```bash
npm install
cp .env.example .env.local   # completá APP_SECRET y CRON_SECRET
createdb mipase && createdb mipase_test
npx tsx --env-file=.env.local scripts/migrar.ts
npm run dev
```

Sin `RESEND_API_KEY`, el código de ingreso aparece en la consola.

| Comando | Qué hace |
|---|---|
| `npm test` | Reglas de negocio, contra un PostgreSQL real (`mipase_test`) |
| `npm run test:e2e` | Recorrido completo en el navegador. Necesita `npm run build` antes; usa solo una base local |
| `npm run typecheck` | Revisa los tipos |
| `npm run db:generar` | Crea una migración después de cambiar `src/db/esquema.ts` |

## Cómo está organizado

| Carpeta | Contenido |
|---|---|
| `src/dominio` | Reglas puras: dinero, fechas, DNI/CUIT, lectura de planillas |
| `src/servicios` | Operaciones sobre la base. Reciben siempre el gimnasio y filtran por él |
| `src/app` | Pantallas y acciones. Toda acción del dueño empieza en `exigirDueno()` |
| `src/db`, `migraciones` | Esquema e historial de cambios de la base |

Decisiones que conviene respetar:

- Los importes son enteros en centavos.
- El saldo de una cuota nunca se guarda: se calcula desde `asignaciones`.
- Los cobros bloquean la cuota (`for update`) antes de leer el saldo.
- Las claves foráneas incluyen `gimnasio_id`: la base impide cruzar datos entre gimnasios.
