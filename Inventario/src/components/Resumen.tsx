import { useEffect, useState } from 'react'
import type { Datos } from '../types'
import { money, fechaLocal, hoy, seccion, round2, SECCIONES, type Seccion } from '../utils'

const inicioMes = () => hoy().slice(0, 8) + '01'

export default function Resumen({ datos, cargarDesde }: { datos: Datos; cargarDesde: (fecha: string) => Promise<void> }) {
  const [desde, setDesde] = useState(inicioMes())
  const [hasta, setHasta] = useState(hoy())
  useEffect(() => { cargarDesde(desde) }, [desde, cargarDesde])
  const enRango = (iso: string) => { const f = fechaLocal(iso); return (!desde || f >= desde) && (!hasta || f <= hasta) }

  const [sec, setSec] = useState<Seccion | ''>('')
  const enSec = (codigo: string) => !sec || seccion(codigo) === sec
  const codigoDe = new Map(datos.productos.map((p) => [p.id, p.codigo]))

  const ventas = datos.ventas
    .filter((v) => !v.cancelada && enRango(v.fecha))
    .map((v) => ({ ...v, items: v.items.filter((i) => enSec(i.codigo)) }))
    .filter((v) => v.items.length)
  const items = ventas.flatMap((v) => v.items)
  const productos = datos.productos.filter((p) => enSec(p.codigo))
  const entradasTodas = datos.entradas.filter((e) => !sec || (codigoDe.has(e.productoId) && enSec(codigoDe.get(e.productoId)!)))
  const entradas = entradasTodas.filter((e) => enRango(e.fecha))

  const ingresos = round2(items.reduce((s, i) => s + i.precioUnit * i.cantidad - i.descuento, 0))
  const costoVendido = round2(items.reduce((s, i) => s + i.costoUnit * i.cantidad, 0))
  const comisiones = round2(items.reduce((s, i) => s + (i.comision ?? 0), 0))
  const ganancia = round2(ingresos - costoVendido - comisiones)
  const descuentos = items.reduce((s, i) => s + i.descuento, 0)
  const inversionPeriodo = entradas.reduce((s, e) => s + e.cantidad * e.costoUnit, 0)
  const inversionTotal = entradasTodas.reduce((s, e) => s + e.cantidad * e.costoUnit, 0)
  const valorCosto = productos.reduce((s, p) => s + Math.max(p.stock, 0) * p.costo, 0)
  const valorVenta = productos.reduce((s, p) => s + Math.max(p.stock, 0) * p.precio, 0)
  const margen = ingresos ? (ganancia / ingresos) * 100 : 0
  const roi = costoVendido ? (ganancia / costoVendido) * 100 : 0

  const porSeccion = SECCIONES.map((nombre) => {
    const r = { nombre, ventas: 0, ingresos: 0, costo: 0, comision: 0, inversion: 0, inventario: 0 }
    for (const v of datos.ventas)
      if (!v.cancelada && enRango(v.fecha)) {
        const its = v.items.filter((i) => seccion(i.codigo) === nombre)
        if (its.length) r.ventas++
        for (const i of its) { r.ingresos += i.precioUnit * i.cantidad - i.descuento; r.costo += i.costoUnit * i.cantidad; r.comision += i.comision ?? 0 }
      }
    for (const e of datos.entradas)
      if (enRango(e.fecha) && codigoDe.has(e.productoId) && seccion(codigoDe.get(e.productoId)!) === nombre) r.inversion += e.cantidad * e.costoUnit
    for (const p of datos.productos) if (seccion(p.codigo) === nombre) r.inventario += Math.max(p.stock, 0) * p.costo
    return r
  })

  const porProducto = new Map<string, { codigo: string; nombre: string; cantidad: number; ingresos: number; costo: number; comision: number; descuento: number }>()
  for (const v of ventas)
    for (const i of v.items) {
      const r = porProducto.get(i.productoId) ?? { codigo: i.codigo, nombre: i.nombre, cantidad: 0, ingresos: 0, costo: 0, comision: 0, descuento: 0 }
      r.cantidad += i.cantidad
      r.ingresos += i.precioUnit * i.cantidad - i.descuento
      r.costo += i.costoUnit * i.cantidad
      r.comision += i.comision ?? 0
      r.descuento += i.descuento
      porProducto.set(i.productoId, r)
    }
  const top = [...porProducto.values()].sort((a, b) => b.ingresos - b.costo - b.comision - (a.ingresos - a.costo - a.comision))

  const porDia = new Map<string, { ingresos: number; ganancia: number }>()
  for (const v of ventas) {
    const f = fechaLocal(v.fecha)
    const r = porDia.get(f) ?? { ingresos: 0, ganancia: 0 }
    for (const i of v.items) { r.ingresos += i.precioUnit * i.cantidad - i.descuento; r.ganancia += (i.precioUnit - i.costoUnit) * i.cantidad - i.descuento - (i.comision ?? 0) }
    porDia.set(f, r)
  }
  const dias = [...porDia.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  const maxDia = Math.max(1, ...dias.map(([, d]) => d.ingresos))
  const bajos = productos.filter((p) => p.stock <= p.stockMin)

  return (
    <div className="stack">
      <div className="row">
        <label className="inline">Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="inline">Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        <label className="inline">Sección
          <select value={sec} onChange={(e) => setSec(e.target.value as Seccion | '')}>
            <option value="">Todas</option>
            {SECCIONES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>

      <div className="card">
        <h2>Por sección</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Sección</th><th className="num">Ventas</th><th className="num">Ingresos</th><th className="num">Costo</th><th className="num">Ganancia</th><th className="num">Inversión periodo</th><th className="num">Inventario a costo</th></tr></thead>
            <tbody>
              {porSeccion.map((r) => (
                <tr key={r.nombre} className={sec === r.nombre ? 'selected' : ''}>
                  <td><strong>{r.nombre}</strong></td><td className="num">{r.ventas}</td>
                  <td className="num">{money(r.ingresos)}</td><td className="num">{money(r.costo)}</td>
                  <td className={'num ' + (r.ingresos - r.costo - r.comision < 0 ? 'neg' : 'pos')}>{money(r.ingresos - r.costo - r.comision)}</td>
                  <td className="num">{money(r.inversion)}</td><td className="num">{money(r.inventario)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="kpis">
        <Kpi titulo="Ventas del periodo" valor={money(ingresos)} sub={`${ventas.length} ventas`} />
        <Kpi titulo="Costo de lo vendido" valor={money(costoVendido)} />
        <Kpi titulo="Ganancia del periodo" valor={money(ganancia)} sub={`Margen ${margen.toFixed(1)}% · Rendimiento ${roi.toFixed(1)}%`} tono={ganancia < 0 ? 'neg' : 'pos'} />
        <Kpi titulo="Descuentos por promociones" valor={money(descuentos)} />
        <Kpi titulo="Comisiones de tarjeta" valor={money(comisiones)} sub="4% de lo cobrado con tarjeta" />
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
                    <td className={'num ' + (r.ingresos - r.costo - r.comision < 0 ? 'neg' : 'pos')}>{money(r.ingresos - r.costo - r.comision)}</td>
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
