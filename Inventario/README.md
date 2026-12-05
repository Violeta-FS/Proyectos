# Inventario y ventas

App web para controlar inventario y ventas de mercancía.

- **Productos**: código, nombre, categoría, precio de costo, precio de venta, stock y stock mínimo.
- **Entradas**: compras de mercancía (suman stock, registran la inversión y actualizan el costo promedio).
- **Promociones**: % de descuento, precio especial o NxM (2x1, 3x2…), con vigencia. Al vender se aplica la que dé mayor descuento.
- **Vender**: escanea o escribe el código, cobra y calcula cambio y ganancia de la venta.
- **Ventas**: historial con detalle y cancelación (regresa el stock).
- **Resumen**: ventas, costo de lo vendido, ganancia, margen, inversión, valor del inventario y ganancia potencial, por rango de fechas.

Los datos se guardan en [Supabase](https://supabase.com) (PostgreSQL en la nube), así que todas las computadoras comparten la misma información y se actualizan en tiempo real. Para entrar se necesita una cuenta con correo y contraseña. **Respaldar / Restaurar** sigue disponible para guardar o cargar todo en un archivo JSON (también acepta respaldos de la versión anterior).

## Configurar Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com/dashboard).
2. En **SQL Editor** pega y ejecuta [`supabase/schema.sql`](supabase/schema.sql). Crea las tablas, las reglas de acceso (solo usuarios con sesión) y las funciones que registran ventas, entradas y cancelaciones de forma segura.
3. Copia `.env.example` a `.env.local` y pon el **Project URL** y la **anon public key** (Project Settings → API).
4. Crea los usuarios desde la app (botón *Crear cuenta*) o en **Authentication → Users**. Cuando todo tu equipo tenga cuenta, puedes desactivar los registros nuevos en **Authentication → Sign In / Providers → Allow new users to sign up**, para que nadie más pueda crear una.

## Uso

```bash
npm install
npm run dev     # desarrollo
npm run build   # genera dist/ para publicar
```
