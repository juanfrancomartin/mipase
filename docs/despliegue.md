# Desplegar y configurar

Vas a necesitar cuentas en Supabase, Resend y Vercel. Para probar alcanzan los planes gratuitos.
Para uso comercial, Vercel exige un plan pago.

## 1. Base de datos (Supabase)

1. Creá un proyecto en la región **South America (São Paulo)** y guardá la contraseña de la base.
   Usá solo letras y números: los símbolos hay que codificarlos dentro de la URL.
2. Tocá **Connect** y copiá la URL de **Transaction pooler** (puerto 6543).
3. Reemplazá `[YOUR-PASSWORD]` por la contraseña. Ese es el valor de `DATABASE_URL`.

No hace falta crear tablas: se crean y actualizan solas en cada despliegue.

## 2. Emails (Resend)

1. Creá una clave en **API Keys**, con permiso solo de envío. Es `RESEND_API_KEY`.
2. Elegí el remitente, `EMAIL_FROM`:
   - **Para probar, sin dominio:** `MiPase <onboarding@resend.dev>`. Solo llega al email de tu cuenta de Resend.
   - **Para que ingresen otros dueños:** agregá tu dominio en **Domains**, cargá los registros DNS que te indica
     y usá, por ejemplo, `MiPase <hola@gym.tudominio.com>`.

## 3. Aplicación (Vercel)

1. **Add New → Project** e importá este repositorio.
2. Antes de desplegar, abrí **Environment Variables** y cargá, solo para **Production**:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Paso 1 |
| `APP_SECRET` | Texto al azar de 32 caracteres o más: `openssl rand -base64 32` |
| `CRON_SECRET` | Otro distinto, generado igual |
| `RESEND_API_KEY` | Paso 2 |
| `EMAIL_FROM` | Paso 2 |
| `APP_URL` | Solo si usás un dominio propio. Ejemplo: `https://gym.tudominio.com` |

3. Tocá **Deploy**. Si agregás o cambiás una variable después, volvé a desplegar.

> Guardá `APP_SECRET` en un lugar seguro. Si lo cambiás, todos tienen que volver a ingresar
> y los links de los alumnos dejan de funcionar.

## 4. Comprobar

1. Abrí la app, ingresá con tu email y creá el gimnasio.
2. Tocá **Usar datos de demostración**, o importá tu planilla.
3. En la ficha de un alumno, tocá **Copiar link** y abrilo en otro celular o en una ventana privada.
4. En Vercel → **Settings → Cron Jobs** tiene que figurar `/api/cron/diario`. Tocá **Run** para probarla.
   Corre cada día después de las 00:10 y crea las cuotas del mes.

## Problemas comunes

| Síntoma | Causa probable |
|---|---|
| El despliegue falla con "Falta DATABASE_URL" | La variable no está cargada para ese entorno |
| Falla con "password authentication failed" | La contraseña tiene símbolos sin codificar o no se reemplazó en la URL |
| "El envío de emails todavía no está configurado" | Falta `RESEND_API_KEY` o `EMAIL_FROM` |
| "No pudimos enviar el email" | Sin dominio propio, Resend solo envía al email de tu cuenta |
