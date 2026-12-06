import { useCallback, useEffect, useRef, useState } from 'react'
import type { Datos } from './types'
import { aEntrada, aProducto, aPromocion, aVenta, cargarCatalogo, cargarVentas } from './db'
import { supabase } from './supabase'

const vacio: Datos = { productos: [], entradas: [], promociones: [], ventas: [] }

// Por defecto solo se descargan las ventas desde el inicio del mes pasado.
const inicioMesPasado = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - 1, 1).toISOString() }
const inicioDia = (fecha: string) => new Date(fecha + 'T00:00:00').toISOString()
const porFecha = <T extends { fecha: string }>(a: T, b: T) => a.fecha.localeCompare(b.fecha)

function poner<T extends { id: string }>(lista: T[], x: T) {
  const i = lista.findIndex((y) => y.id === x.id)
  return i < 0 ? [...lista, x] : lista.map((y, j) => (j === i ? x : y))
}
const quitar = <T extends { id: string }>(lista: T[], id: string) => lista.filter((y) => y.id !== id)
const unir = <T extends { id: string; fecha: string }>(a: T[], b: T[]) => {
  const ids = new Set(b.map((x) => x.id))
  return [...a.filter((x) => !ids.has(x.id)), ...b].sort(porFecha)
}

type Cambio = { table: string; eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }

export function useDatos() {
  const [datos, setDatos] = useState<Datos>(vacio)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  // null = todo el historial ya está descargado
  const desdeRef = useRef<string | null>(inicioMesPasado())

  const aplicar = useCallback((c: Cambio) => {
    const id = String((c.eventType === 'DELETE' ? c.old : c.new).id)
    setDatos((d) => {
      const borrar = c.eventType === 'DELETE'
      if (c.table === 'productos') return { ...d, productos: borrar ? quitar(d.productos, id) : poner(d.productos, aProducto(c.new)) }
      if (c.table === 'promociones') return { ...d, promociones: borrar ? quitar(d.promociones, id) : poner(d.promociones, aPromocion(c.new)) }
      if (c.table === 'entradas') return { ...d, entradas: borrar ? quitar(d.entradas, id) : poner(d.entradas, aEntrada(c.new)).sort(porFecha) }
      if (c.table === 'ventas') {
        if (borrar) return { ...d, ventas: quitar(d.ventas, id) }
        const v = aVenta(c.new)
        if (desdeRef.current && v.fecha < desdeRef.current) return d
        return { ...d, ventas: poner(d.ventas, v).sort(porFecha) }
      }
      return d
    })
  }, [])

  // Recarga completa (productos, promociones, entradas y las ventas ya descargadas).
  const recargarTodo = useCallback(async () => {
    try {
      const desde = desdeRef.current
      const [catalogo, ventas] = await Promise.all([cargarCatalogo(), cargarVentas(desde ?? undefined)])
      if (desde === desdeRef.current) setDatos({ ...catalogo, ventas })
      else setDatos((d) => ({ ...catalogo, ventas: unir(d.ventas, ventas) }))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setCargando(false)
    }
  }, [])

  // Después de guardar algo: catálogo y ventas de las últimas 48 h (los demás cambios llegan en tiempo real).
  const recargar = useCallback(async () => {
    try {
      const reciente = new Date(Date.now() - 2 * 86400000).toISOString()
      const desde = desdeRef.current && desdeRef.current > reciente ? desdeRef.current : reciente
      const [catalogo, ventas] = await Promise.all([cargarCatalogo(), cargarVentas(desde)])
      setDatos((d) => ({ ...catalogo, ventas: unir(d.ventas, ventas) }))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  // Descarga ventas anteriores cuando se consultan (fecha 'YYYY-MM-DD'; vacío = todo).
  const cargarDesde = useCallback(async (fecha: string) => {
    const actual = desdeRef.current
    if (!actual || (fecha && fecha < '2000')) return
    const nuevo = fecha ? inicioDia(fecha) : null
    if (nuevo && nuevo >= actual) return
    desdeRef.current = nuevo
    try {
      const ventas = await cargarVentas(nuevo ?? undefined, actual)
      setDatos((d) => ({ ...d, ventas: unir(d.ventas, ventas) }))
    } catch (e) {
      desdeRef.current = actual
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    recargarTodo()
    let conectado = false
    let oculto = 0
    const canal = supabase
      .channel('inventario')
      .on('postgres_changes', { event: '*', schema: 'public' }, (c) => aplicar(c as unknown as Cambio))
      .subscribe((estado) => {
        // Al reconectar se pudieron perder cambios.
        if (estado === 'SUBSCRIBED' && conectado) recargarTodo()
        if (estado === 'SUBSCRIBED') conectado = true
      })
    const visible = () => {
      if (document.hidden) oculto = Date.now()
      else if (oculto && Date.now() - oculto > 60000) recargarTodo()
    }
    document.addEventListener('visibilitychange', visible)
    return () => {
      document.removeEventListener('visibilitychange', visible)
      supabase.removeChannel(canal)
    }
  }, [recargarTodo, aplicar])

  return { datos, cargando, error, recargar, cargarDesde }
}

const esObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object'
const esNum = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const esStr = (x: unknown) => typeof x === 'string'
const esFecha = (x: unknown) => esStr(x) && !Number.isNaN(Date.parse(x as string))
const lista = (x: unknown, ok: (o: Record<string, unknown>) => boolean) => Array.isArray(x) && x.every((o) => esObj(o) && ok(o))

export function validarDatos(obj: unknown): obj is Datos {
  if (!esObj(obj)) return false
  return (
    lista(obj.productos, (p) => esStr(p.id) && esStr(p.codigo) && esStr(p.nombre) && esStr(p.categoria) && esNum(p.costo) && esNum(p.precio) && esNum(p.stock) && esNum(p.stockMin)) &&
    lista(obj.entradas, (e) => esStr(e.id) && esFecha(e.fecha) && esStr(e.productoId) && esNum(e.cantidad) && esNum(e.costoUnit)) &&
    lista(obj.promociones, (p) => esStr(p.id) && esStr(p.productoId) && ['porcentaje', 'precio', 'nxm'].includes(p.tipo as string) && esNum(p.valor) && esNum(p.n) && esNum(p.m) && esStr(p.inicio) && esStr(p.fin) && typeof p.activa === 'boolean') &&
    lista(obj.ventas, (v) =>
      esStr(v.id) && esFecha(v.fecha) && esNum(v.subtotal) && esNum(v.descuento) && esNum(v.total) && esNum(v.costoTotal) && esNum(v.ganancia) && typeof v.cancelada === 'boolean' &&
      lista(v.items, (i) => esStr(i.productoId) && esStr(i.codigo) && esStr(i.nombre) && esNum(i.cantidad) && esNum(i.precioUnit) && esNum(i.costoUnit) && esNum(i.descuento)))
  )
}
