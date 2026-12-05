import { useState } from 'react'
import type { Datos } from '../types'
import { money, fechaLocal, hoy } from '../utils'

const inicioMes = () => hoy().slice(0, 8) + '01'

export default function Resumen({ datos }: { datos: Datos }) {
  const [desde, setDesde] = useState(inicioMes())
  const [hasta, setHasta] = useState(hoy())
  const enRango = (iso: string) => { const f = fechaLocal(iso); return (!desde || f >= desde) && (!hasta || f <= hasta) }

  const ventas = datos.ventas.filter((v) => !v.cancelada && enRango(v.fecha))
  const entradas = datos.entradas.filter((e) => enRango(e.fecha))

  const ingresos = ventas.reduce((s, v) => s + v.total, 0)
  const costoVendido = ventas.reduce((s, v) => s + v.costoTotal, 0)
  const ganancia = ingresos - costoVendido
  const descuentos = ventas.reduce((s, v) => s + v.descuento, 0)
  const inversionPeriodo = entradas.reduce((s, e) => s + e.cantidad * e.costoUnit, 0)
  const inversionTotal = datos.entradas.reduce((s, e) => s + e.cantidad * e.costoUnit, 0)
  const valorCosto = datos.productos.reduce((s, p) => s + Math.max(p.stock, 0) * p.costo, 0)
  const valorVenta = datos.productos.reduce((s, p) => s + Math.max(p.stock, 0) * p.precio, 0)
  const margen = ingresos ? (ganancia / ingresos) * 100 : 0
  const roi = costoVendido ? (ganancia / costoVendido) * 100 : 0

  const porProducto = new Map<string, { codigo: string; nombre: string; cantidad: number; ingresos: number; costo: number; descuento: number }>()
  for (const v of ventas)
    for (const i of v.items) {
      const r = porProducto.get(i.productoId) ?? { codigo: i.codigo, nombre: i.nombre, cantidad: 0, ingresos: 0, costo: 0, descuento: 0 }
      r.cantidad += i.cantidad
      r.ingresos += i.precioUnit * i.cantidad - i.descuento
      r.costo += i.costoUnit * i.cantidad
      r.descuento += i.descuento
      porProducto.set(i.productoId, r)
    }
  const top = [...porProducto.values()].sort((a, b) => b.ingresos - b.costo - (a.ingresos - a.costo))

  const porDia = new Map<string, { ingresos: number; ganancia: number }>()
  for (const v of ventas) {
    const f = fechaLocal(v.fecha)
    const r = porDia.get(f) ?? { ingresos: 0, ganancia: 0 }
    r.ingresos += v.total; r.ganancia += v.ganancia
    porDia.set(f, r)
  }
  const dias = [...porDia.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  const maxDia = Math.max(1, ...dias.map(([, d]) => d.ingresos))
  const bajos = datos.productos.filter((p) => p.stock <= p.stockMin)

  return (
    <div className="stack">
      <div className="row">
        <label className="inline">Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="inline">Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
      </div>

      <div className="kpis">
        <Kpi titulo="Ventas del periodo" valor={money(ingresos)} sub={`${ventas.length} ventas`} />
        <Kpi titulo="Costo de lo vendido" valor={money(costoVendido)} />
        <Kpi titulo="Ganancia del periodo" valor={money(ganancia)} sub={`Margen ${margen.toFixed(1)}% · Rendimiento ${roi.toFixed(1)}%`} tono={ganancia < 0 ? 'neg' : 'pos'} />
        <Kpi titulo="Descuentos por promociones" valor={money(descuentos)} />
        <Kpi titulo="Inversión en el periodo" valor={money(inversionPeriodo)} sub="Compras de mercancía" />
        <Kpi titulo="Inversión total histórica" valor={money(inversionTotal)} />
        <Kpi titulo="Inventario actual (a costo)" valor={money(valorCosto)} sub="Dinero invertido en stock" />
        <Kpi titulo="Ganancia potencial del stock" valor={money(valorVenta - valorCosto)} sub={`Valor a precio de venta ${money(valorVenta)}`} />
      </div>

      <div className="grid">
        <div className="card wide">
          <h2>Ganancia por producto</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Código</th><th>Producto</th><th className="num">Vendidos</th><th className="num">Ingresos</th><th className="num">Costo</th><th className="num">Descuentos</th><th className="num">Ganancia</th></tr></thead>
              <tbody>
                {top.map((r) => (
                  <tr key={r.codigo}>
                    <td className="mono">{r.codigo}</td><td>{r.nombre}</td><td className="num">{r.cantidad}</td>
                    <td className="num">{money(r.ingresos)}</td><td className="num">{money(r.costo)}</td>
                    <td className="num">{r.descuento ? money(r.descuento) : ''}</td>
                    <td className={'num ' + (r.ingresos - r.costo < 0 ? 'neg' : 'pos')}>{money(r.ingresos - r.costo)}</td>
                  </tr>
                ))}
                {!top.length && <tr><td colSpan={7} className="empty">Sin ventas en el periodo</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h2>Ventas por día</h2>
            {dias.map(([f, d]) => (
              <div key={f} className="bar-row">
                <span className="bar-label">{f.slice(5)}</span>
                <div className="bar"><div style={{ width: `${(d.ingresos / maxDia) * 100}%` }} /></div>
                <span className="bar-val">{money(d.ingresos)}</span>
              </div>
            ))}
            {!dias.length && <p className="empty">Sin datos</p>}
          </div>
          <div className="card">
            <h2>Stock bajo</h2>
            {bajos.map((p) => <div key={p.id} className="row between"><span>{p.codigo} · {p.nombre}</span><span className="badge warn">{p.stock}</span></div>)}
            {!bajos.length && <p className="empty">Todo en orden</p>}
          </div>
        </div>
      </div>
    </div>
  )
}

function Kpi({ titulo, valor, sub, tono }: { titulo: string; valor: string; sub?: string; tono?: string }) {
  return (
    <div className="kpi">
      <span className="kpi-title">{titulo}</span>
      <strong className={tono}>{valor}</strong>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  )
}
