# Inventario y ventas

App web para controlar inventario y ventas de mercancía.

- **Productos**: código, nombre, categoría, precio de costo, precio de venta, stock y stock mínimo.
- **Entradas**: compras de mercancía (suman stock, registran la inversión y actualizan el costo promedio).
- **Promociones**: % de descuento, precio especial o NxM (2x1, 3x2…), con vigencia. Al vender se aplica la que dé mayor descuento.
- **Vender**: escanea o escribe el código, cobra y calcula cambio y ganancia de la venta.
- **Ventas**: historial con detalle y cancelación (regresa el stock).
- **Resumen**: ventas, costo de lo vendido, ganancia, margen, inversión, valor del inventario y ganancia potencial, por rango de fechas.

Los datos se guardan en el navegador (localStorage). Usa **Respaldar / Restaurar** para guardar o mover los datos en un archivo JSON.

## Uso

```bash
npm install
npm run dev     # desarrollo
npm run build   # genera dist/ para publicar
```
