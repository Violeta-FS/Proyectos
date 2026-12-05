import { supabase } from './supabase'
import type { Datos, ItemVenta, Producto, Promocion } from './types'

type Fila = Record<string, unknown>
const num = (x: unknown) => Number(x ?? 0)

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(traducir(error.message))
  return data
}

function traducir(msg: string) {
  if (msg.includes('productos_codigo_key')) return 'Ya existe un producto con ese código.'
  if (msg.includes('JWT') || msg.includes('permission denied')) return 'Tu sesión expiró. Vuelve a iniciar sesión.'
  return msg
}

export async function cargarDatos(): Promise<Datos> {
  const [p, e, pr, v] = await Promise.all([
    supabase.from('productos').select('*'),
    supabase.from('entradas').select('*'),
    supabase.from('promociones').select('*'),
    supabase.from('ventas').select('*'),
  ])
  return {
    productos: (check(p) as Fila[]).map((r) => ({
      id: r.id as string, codigo: r.codigo as string, nombre: r.nombre as string, categoria: r.categoria as string,
      costo: num(r.costo), precio: num(r.precio), stock: num(r.stock), stockMin: num(r.stock_min),
    })),
    entradas: (check(e) as Fila[]).map((r) => ({
      id: r.id as string, fecha: r.fecha as string, productoId: (r.producto_id as string) ?? '',
      cantidad: num(r.cantidad), costoUnit: num(r.costo_unit), nota: r.nota as string,
    })),
    promociones: (check(pr) as Fila[]).map((r) => ({
      id: r.id as string, nombre: r.nombre as string, productoId: r.producto_id as string, tipo: r.tipo as Promocion['tipo'],
      valor: num(r.valor), n: num(r.n), m: num(r.m), inicio: r.inicio as string, fin: r.fin as string, activa: r.activa as boolean,
    })),
    ventas: (check(v) as Fila[]).map((r) => ({
      id: r.id as string, fecha: r.fecha as string, items: r.items as ItemVenta[], subtotal: num(r.subtotal),
      descuento: num(r.descuento), total: num(r.total), costoTotal: num(r.costo_total), ganancia: num(r.ganancia),
      metodoPago: r.metodo_pago as string, cancelada: r.cancelada as boolean,
    })),
  }
}

type DatosProducto = Omit<Producto, 'id'>

export async function crearProducto(p: DatosProducto) {
  check(await supabase.rpc('crear_producto', {
    p_codigo: p.codigo, p_nombre: p.nombre, p_categoria: p.categoria, p_costo: p.costo,
    p_precio: p.precio, p_stock: p.stock, p_stock_min: p.stockMin,
  }))
}

export async function actualizarProducto(id: string, p: Omit<DatosProducto, 'stock'>) {
  check(await supabase.from('productos').update({
    codigo: p.codigo, nombre: p.nombre, categoria: p.categoria, costo: p.costo, precio: p.precio, stock_min: p.stockMin,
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

export async function registrarVenta(items: ItemVenta[], metodoPago: string) {
  check(await supabase.rpc('registrar_venta', { p_items: items, p_metodo: metodoPago }))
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
