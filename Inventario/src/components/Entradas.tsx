import { useState } from 'react'
import type { Datos } from '../types'
import { money, uid, fechaHora, round2 } from '../utils'

type Props = { datos: Datos; setDatos: React.Dispatch<React.SetStateAction<Datos>> }

export default function Entradas({ datos, setDatos }: Props) {
  const [codigo, setCodigo] = useState('')
  const [cantidad, setCantidad] = useState('')
  const [costo, setCosto] = useState('')
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')

  const prod = datos.productos.find((p) => p.codigo.toLowerCase() === codigo.trim().toLowerCase())

  const registrar = (e: React.FormEvent) => {
    e.preventDefault()
    const cant = Number(cantidad)
    if (!prod) return setError('No existe un producto con ese código.')
    if (!(cant > 0)) return setError('La cantidad debe ser mayor a 0.')
    const costoUnit = costo === '' ? prod.costo : Number(costo)
    setDatos((d) => ({
      ...d,
      productos: d.productos.map((p) => {
        if (p.id !== prod.id) return p
        const stockPrevio = Math.max(p.stock, 0)
        const nuevoCosto = stockPrevio + cant > 0 ? round2((stockPrevio * p.costo + cant * costoUnit) / (stockPrevio + cant)) : costoUnit
        return { ...p, stock: p.stock + cant, costo: nuevoCosto }
      }),
      entradas: [...d.entradas, { id: uid(), fecha: new Date().toISOString(), productoId: prod.id, cantidad: cant, costoUnit, nota: nota.trim() }],
    }))
    setCodigo(''); setCantidad(''); setCosto(''); setNota(''); setError('')
  }

  const lista = [...datos.entradas].sort((a, b) => b.fecha.localeCompare(a.fecha))
  const nombre = (id: string) => datos.productos.find((p) => p.id === id)

  return (
    <div className="grid">
      <form className="card" onSubmit={registrar}>
        <h2>Entrada de mercancía</h2>
        <p className="muted">Registra compras para aumentar el stock. El costo del producto se actualiza con el costo promedio.</p>
        <div className="fields">
          <label>Código del producto<input list="codigos" value={codigo} onChange={(e) => setCodigo(e.target.value)} autoFocus /></label>
          <datalist id="codigos">{datos.productos.map((p) => <option key={p.id} value={p.codigo}>{p.nombre}</option>)}</datalist>
          <label>Cantidad<input type="number" min="1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} /></label>
          <label>Costo unitario<input type="number" step="0.01" min="0" value={costo} placeholder={prod ? String(prod.costo) : ''} onChange={(e) => setCosto(e.target.value)} /></label>
          <label>Nota / proveedor<input value={nota} onChange={(e) => setNota(e.target.value)} /></label>
        </div>
        {prod && <p className="muted">{prod.nombre} · stock actual {prod.stock} · inversión de esta entrada: {money((Number(cantidad) || 0) * (costo === '' ? prod.costo : Number(costo)))}</p>}
        {error && <p className="error">{error}</p>}
        <button type="submit">Registrar entrada</button>
      </form>

      <div className="card wide">
        <h2>Historial de entradas</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Fecha</th><th>Código</th><th>Producto</th><th className="num">Cantidad</th><th className="num">Costo u.</th><th className="num">Inversión</th><th>Nota</th></tr></thead>
            <tbody>
              {lista.map((x) => {
                const p = nombre(x.productoId)
                return (
                  <tr key={x.id}>
                    <td>{fechaHora(x.fecha)}</td>
                    <td className="mono">{p?.codigo ?? '—'}</td>
                    <td>{p?.nombre ?? '(eliminado)'}</td>
                    <td className="num">{x.cantidad}</td>
                    <td className="num">{money(x.costoUnit)}</td>
                    <td className="num">{money(x.cantidad * x.costoUnit)}</td>
                    <td>{x.nota}</td>
                  </tr>
                )
              })}
              {!lista.length && <tr><td colSpan={7} className="empty">Sin entradas</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
