import { Fragment, useState } from 'react'
import type { Datos, Venta } from '../types'
import { money, fechaHora, fechaLocal, hoy, round2 } from '../utils'

type Props = { datos: Datos; setDatos: React.Dispatch<React.SetStateAction<Datos>> }

export default function Ventas({ datos, setDatos }: Props) {
  const [desde, setDesde] = useState(hoy())
  const [hasta, setHasta] = useState(hoy())
  const [abierta, setAbierta] = useState<string | null>(null)

  const lista = datos.ventas
    .filter((v) => { const f = fechaLocal(v.fecha); return (!desde || f >= desde) && (!hasta || f <= hasta) })
    .sort((a, b) => b.fecha.localeCompare(a.fecha))

  const cancelar = (v: Venta) => {
    if (!confirm('¿Cancelar esta venta? Los productos regresarán al inventario.')) return
    setDatos((d) => ({
      ...d,
      ventas: d.ventas.map((x) => (x.id === v.id ? { ...x, cancelada: true } : x)),
      productos: d.productos.map((p) => {
        const its = v.items.filter((i) => i.productoId === p.id)
        const cant = its.reduce((s, i) => s + i.cantidad, 0)
        if (!cant) return p
        const costoDevuelto = its.reduce((s, i) => s + i.cantidad * i.costoUnit, 0)
        const stockPrevio = Math.max(p.stock, 0)
        const costo = round2((stockPrevio * p.costo + costoDevuelto) / (stockPrevio + cant))
        return { ...p, stock: p.stock + cant, costo }
      }),
    }))
  }

  const validas = lista.filter((v) => !v.cancelada)
  const total = validas.reduce((s, v) => s + v.total, 0)
  const ganancia = validas.reduce((s, v) => s + v.ganancia, 0)

  return (
    <div className="card">
      <div className="row between">
        <h2>Historial de ventas</h2>
        <div className="row">
          <label className="inline">Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
          <label className="inline">Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        </div>
      </div>
      <p className="muted">{validas.length} ventas · Total {money(total)} · Ganancia {money(ganancia)}</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Fecha</th><th className="num">Artículos</th><th>Pago</th><th className="num">Subtotal</th><th className="num">Descuento</th><th className="num">Total</th><th className="num">Costo</th><th className="num">Ganancia</th><th></th></tr></thead>
          <tbody>
            {lista.map((v) => (
              <Fragment key={v.id}>
                <tr className={v.cancelada ? 'cancelada' : ''}>
                  <td>{fechaHora(v.fecha)}{v.cancelada && <span className="badge off">Cancelada</span>}</td>
                  <td className="num">{v.items.reduce((s, i) => s + i.cantidad, 0)}</td>
                  <td>{v.metodoPago}</td>
                  <td className="num">{money(v.subtotal)}</td>
                  <td className="num">{v.descuento ? '-' + money(v.descuento) : ''}</td>
                  <td className="num">{money(v.total)}</td>
                  <td className="num">{money(v.costoTotal)}</td>
                  <td className={'num ' + (v.ganancia < 0 ? 'neg' : 'pos')}>{money(v.ganancia)}</td>
                  <td className="actions">
                    <button className="link" onClick={() => setAbierta(abierta === v.id ? null : v.id)}>{abierta === v.id ? 'Ocultar' : 'Detalle'}</button>
                    {!v.cancelada && <button className="link danger" onClick={() => cancelar(v)}>Cancelar</button>}
                  </td>
                </tr>
                {abierta === v.id && (
                  <tr className="detalle">
                    <td colSpan={9}>
                      <table>
                        <tbody>
                          {v.items.map((i) => (
                            <tr key={i.productoId}>
                              <td className="mono">{i.codigo}</td><td>{i.nombre}</td><td className="num">{i.cantidad} × {money(i.precioUnit)}</td>
                              <td>{i.promo && <span className="badge promo">{i.promo}</span>}</td>
                              <td className="num">{i.descuento ? '-' + money(i.descuento) : ''}</td>
                              <td className="num">{money(i.precioUnit * i.cantidad - i.descuento)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {!lista.length && <tr><td colSpan={9} className="empty">Sin ventas en el periodo</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
