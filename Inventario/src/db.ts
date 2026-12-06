import { supabase } from './supabase'
import type { Datos, Entrada, ItemVenta, Producto, Promocion, Venta } from './types'

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(traducir(error.message))
  return data
}

function traducir(msg: string) {
  if (msg.includes('productos_codigo_key')) return 'Ya existe un producto con ese código.'
  if (msg.includes('JWT') || msg.includes('permission denied')) return 'Tu sesión expiró. Vuelve a iniciar sesión.'
  return msg
}

// Todo el historial (para respaldos).
export async function cargarDatos(): Promise<Datos> {
  return check(await supabase.rpc('obtener_datos')) as Datos
}

type Fila = Record<string, unknown>
const num = (x: unknown) => Number(x ?? 0)
const str = (x: unknown) => (x == null ? '' : String(x))
// Realtime puede mandar timestamptz sin zona horaria; en ese caso es UTC.
const iso = (x: unknown) => { const t = str(x); return /[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t + 'Z' }

export const aProducto = (r: Fila): Producto => ({
  id: str(r.id), codigo: str(r.codigo), nombre: str(r.nombre), categoria: str(r.categoria),
  costo: num(r.costo), precio: num(r.precio), stock: num(r.stock), stockMin: num(r.stock_min),
})
export const aPromocion = (r: Fila): Promocion => ({
  id: str(r.id), nombre: str(r.nombre), productoId: str(r.producto_id), tipo: r.tipo as Promocion['tipo'],
  valor: num(r.valor), n: num(r.n), m: num(r.m), inicio: str(r.inicio), fin: str(r.fin), activa: Boolean(r.activa),
})
export const aEntrada = (r: Fila): Entrada => ({
  id: str(r.id), fecha: iso(r.fecha), productoId: str(r.producto_id), cantidad: num(r.cantidad),
  costoUnit: num(r.costo_unit), nota: str(r.nota),
})
export const aVenta = (r: Fila): Venta => ({
  id: str(r.id), fecha: iso(r.fecha), items: (typeof r.items === 'string' ? JSON.parse(r.items) : r.items) as ItemVenta[],
  subtotal: num(r.subtotal), descuento: num(r.descuento), total: num(r.total), costoTotal: num(r.costo_total),
  ganancia: num(r.ganancia), metodoPago: str(r.metodo_pago), cancelada: Boolean(r.cancelada),
})

// La API limita las filas por petición (1000 por defecto); se pide por páginas hasta recibir una vacía.
async function todas(tabla: string, orden: string, desde?: string, hasta?: string): Promise<Fila[]> {
  const filas: Fila[] = []
  for (let i = 0; ; i = filas.length) {
    let q = supabase.from(tabla).select('*')
    if (desde) q = q.gte('fecha', desde)
    if (hasta) q = q.lt('fecha', hasta)
    const lote = check(await q.order(orden).order('id').range(i, i + 999)) as Fila[]
    if (!lote.length) return filas
    filas.push(...lote)
  }
}

export async function cargarCatalogo() {
  const [productos, promociones, entradas] = await Promise.all([
    todas('productos', 'creado'), todas('promociones', 'id'), todas('entradas', 'fecha'),
  ])
  return { productos: productos.map(aProducto), promociones: promociones.map(aPromocion), entradas: entradas.map(aEntrada) }
}

export async function cargarVentas(desde?: string, hasta?: string) {
  return (await todas('ventas', 'fecha', desde, hasta)).map(aVenta)
}

type DatosProducto = Omit<Producto, 'id'>

export async function crearProducto(p: DatosProducto) {
  check(await supabase.rpc('crear_producto', {
    p_codigo: p.codigo, p_nombre: p.nombre, p_categoria: p.categoria, p_costo: p.costo,
    p_precio: p.precio, p_stock: p.stock, p_stock_min: p.stockMin,
  }))
}

// Sin `costo`, se conserva el costo actual (puede haber cambiado por entradas de otro usuario).
export async function actualizarProducto(id: string, p: Omit<DatosProducto, 'stock' | 'costo'> & { costo?: number }) {
  check(await supabase.from('productos').update({
    codigo: p.codigo, nombre: p.nombre, categoria: p.categoria, precio: p.precio, stock_min: p.stockMin,
    ...(p.costo === undefined ? {} : { costo: p.costo }),
  }).eq('id', id))
}

export async function eliminarProducto(id: string) {
  check(await supabase.from('productos').delete().eq('id', id))
}

export async function registrarEntrada(productoId: string, cantidad: number, costoUnit: number, nota: string) {
  check(await supabase.rpc('registrar_entrada', { p_producto: productoId, p_cantidad: cantidad, p_costo: costoUnit, p_nota: nota }))
}

export async function crearPromocion(p: Omit<Promocion, 'id'>) {
  check(await supabase.from('promociones').insert({
    nombre: p.nombre, producto_id: p.productoId, tipo: p.tipo, valor: p.valor, n: p.n, m: p.m,
    inicio: p.inicio, fin: p.fin, activa: p.activa,
  }))
}

export async function actualizarPromocion(id: string, activa: boolean) {
  check(await supabase.from('promociones').update({ activa }).eq('id', id))
}

export async function eliminarPromocion(id: string) {
  check(await supabase.from('promociones').delete().eq('id', id))
}

export class StockInsuficiente extends Error {}

export async function registrarVenta(items: ItemVenta[], metodoPago: string, forzar: boolean) {
  const { error } = await supabase.rpc('registrar_venta', { p_items: items, p_metodo: metodoPago, p_forzar: forzar })
  if (error?.message.startsWith('STOCK_INSUFICIENTE: ')) throw new StockInsuficiente(error.message.slice(20))
  if (error) throw new Error(traducir(error.message))
}

export async function cancelarVenta(id: string) {
  check(await supabase.rpc('cancelar_venta', { p_venta: id }))
}

const esUuid = (x: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)

// Los respaldos de la versión sin base de datos usan ids cortos; se convierten a UUID.
function normalizarIds(d: Datos): Datos {
  const mapa = new Map<string, string>()
  const id = (x: string) => {
    if (!x || esUuid(x)) return x
    if (!mapa.has(x)) mapa.set(x, crypto.randomUUID())
    return mapa.get(x)!
  }
  return {
    productos: d.productos.map((p) => ({ ...p, id: id(p.id) })),
    entradas: d.entradas.map((e) => ({ ...e, id: id(e.id), productoId: id(e.productoId) })),
    promociones: d.promociones.map((p) => ({ ...p, id: id(p.id), productoId: id(p.productoId) })),
    ventas: d.ventas.map((v) => ({ ...v, id: id(v.id), items: v.items.map((i) => ({ ...i, productoId: id(i.productoId) })) })),
  }
}

export async function restaurarRespaldo(datos: Datos) {
  check(await supabase.rpc('restaurar_respaldo', { p_datos: normalizarIds(datos) }))
}
