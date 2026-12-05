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

export function validarDatos(obj: unknown): obj is Datos {
  if (!obj || typeof obj !== 'object') return false
  const o = obj as Record<string, unknown>
  return ['productos', 'entradas', 'promociones', 'ventas'].every((k) => Array.isArray(o[k]))
}
