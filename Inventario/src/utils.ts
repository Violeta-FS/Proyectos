import type { Producto, Promocion, Venta } from './types'

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

const fmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
export const money = (n: number) => fmt.format(Number.isFinite(n) ? n : 0)

export const hoy = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export const fechaLocal = (iso: string) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })

export const round2 = (n: number) => Math.round(n * 100) / 100

// Comisión del banco por pago con tarjeta, sobre lo cobrado por cada producto.
export const COMISION_TARJETA = 0.04
export const comisionDe = (precioUnit: number, cantidad: number, descuento: number, metodo: string) =>
  metodo === 'Tarjeta' ? round2((precioUnit * cantidad - descuento) * COMISION_TARJETA) : 0

// Se calcula desde los productos para que coincida con Resumen aunque la venta se guardara sin restar la comisión.
export const gananciaDe = (v: Venta) =>
  round2(v.total - v.costoTotal - v.items.reduce((s, i) => s + (i.comision ?? 0), 0))

export function promoVigente(p: Promocion, fecha = hoy()) {
  return p.activa && (!p.inicio || p.inicio <= fecha) && (!p.fin || p.fin >= fecha)
}

export function descripcionPromo(p: Promocion) {
  if (p.tipo === 'porcentaje') return `${p.valor}% de descuento`
  if (p.tipo === 'precio') return `Precio especial ${money(p.valor)}`
  return `${p.n}x${p.m} (lleva ${p.n}, paga ${p.m})`
}

export function descuentoPromo(p: Promocion, precio: number, cantidad: number) {
  if (p.tipo === 'porcentaje') return round2((precio * cantidad * Math.min(Math.max(p.valor, 0), 100)) / 100)
  if (p.tipo === 'precio') return round2(Math.max(precio - p.valor, 0) * cantidad)
  if (p.n > 0 && p.m >= 0 && p.m < p.n) return round2(Math.floor(cantidad / p.n) * (p.n - p.m) * precio)
  return 0
}

export function mejorPromo(producto: Producto, cantidad: number, promos: Promocion[]) {
  let best: { promo: Promocion; descuento: number } | null = null
  for (const p of promos) {
    if (p.productoId !== producto.id || !promoVigente(p)) continue
    const d = descuentoPromo(p, producto.precio, cantidad)
    if (d > 0 && (!best || d > best.descuento)) best = { promo: p, descuento: d }
  }
  return best
}

export const SECCIONES = ['CH', 'N', 'Otros'] as const
export type Seccion = (typeof SECCIONES)[number]

export function seccion(codigo: string): Seccion {
  const c = codigo.trim().toUpperCase()
  if (c.startsWith('CH')) return 'CH'
  if (c.startsWith('N')) return 'N'
  return 'Otros'
}
