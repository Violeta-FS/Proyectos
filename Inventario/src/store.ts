import { useCallback, useEffect, useState } from 'react'
import type { Datos } from './types'
import { cargarDatos } from './db'
import { supabase } from './supabase'

const vacio: Datos = { productos: [], entradas: [], promociones: [], ventas: [] }

export function useDatos() {
  const [datos, setDatos] = useState<Datos>(vacio)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const recargar = useCallback(async () => {
    try {
      setDatos(await cargarDatos())
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    recargar()
    let t: ReturnType<typeof setTimeout>
    const canal = supabase
      .channel('inventario')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        clearTimeout(t)
        t = setTimeout(recargar, 300)
      })
      .subscribe()
    return () => {
      clearTimeout(t)
      supabase.removeChannel(canal)
    }
  }, [recargar])

  return { datos, cargando, error, recargar }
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
