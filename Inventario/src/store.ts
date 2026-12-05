import { useEffect, useState } from 'react'
import type { Datos } from './types'

const KEY = 'inventario-datos-v1'
const vacio: Datos = { productos: [], entradas: [], promociones: [], ventas: [] }

function cargar(): Datos {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...vacio, ...JSON.parse(raw) }
  } catch {
    /* datos corruptos: iniciar vacío */
  }
  return vacio
}

export function useDatos() {
  const [datos, setDatos] = useState<Datos>(cargar)
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(datos))
  }, [datos])
  useEffect(() => {
    const sincronizar = (e: StorageEvent) => {
      if (e.key === KEY) setDatos(cargar())
    }
    window.addEventListener('storage', sincronizar)
    return () => window.removeEventListener('storage', sincronizar)
  }, [])
  return [datos, setDatos] as const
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
