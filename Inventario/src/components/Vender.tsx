import { useMemo, useRef, useState } from 'react'
import type { Datos, ItemVenta, Venta } from '../types'
import { money, uid, mejorPromo, round2 } from '../utils'

type Props = { datos: Datos; setDatos: React.Dispatch<React.SetStateAction<Datos>> }

export default function Vender({ datos, setDatos }: Props) {
  const [carrito, setCarrito] = useState<{ productoId: string; cantidad: number }[]>([])
  const [codigo, setCodigo] = useState('')
  const [metodo, setMetodo] = useState('Efectivo')
  const [pago, setPago] = useState('')
  const [msg, setMsg] = useState<{ tipo: 'error' | 'ok'; texto: string } | null>(null)
  const ref = useRef<HTMLInputElement>(null)

  const items: ItemVenta[] = useMemo(
    () =>
      carrito.flatMap(({ productoId, cantidad }) => {
        const p = datos.productos.find((x) => x.id === productoId)
        if (!p) return []
        const best = mejorPromo(p, cantidad, datos.promociones)
        return [{
          productoId, codigo: p.codigo, nombre: p.nombre, cantidad, precioUnit: p.precio, costoUnit: p.costo,
          descuento: best?.descuento ?? 0, promo: best ? best.promo.nombre || best.promo.tipo : '',
        }]
      }),
    [carrito, datos.productos, datos.promociones],
  )

  const subtotal = round2(items.reduce((s, i) => s + i.precioUnit * i.cantidad, 0))
  const descuento = round2(items.reduce((s, i) => s + i.descuento, 0))
  const total = round2(subtotal - descuento)
  const costoTotal = round2(items.reduce((s, i) => s + i.costoUnit * i.cantidad, 0))

  const agregar = (e: React.FormEvent) => {
    e.preventDefault()
    const c = codigo.trim().toLowerCase()
    if (!c) return
    const p = datos.productos.find((x) => x.codigo.toLowerCase() === c) ?? datos.productos.find((x) => x.nombre.toLowerCase() === c)
    if (!p) { setMsg({ tipo: 'error', texto: `No se encontró el código "${codigo}".` }); return }
    const enCarrito = carrito.find((x) => x.productoId === p.id)?.cantidad ?? 0
    if (enCarrito + 1 > p.stock) setMsg({ tipo: 'error', texto: `Atención: stock insuficiente de ${p.nombre} (quedan ${p.stock}).` })
    else setMsg(null)
    setCarrito((cart) => (enCarrito ? cart.map((x) => (x.productoId === p.id ? { ...x, cantidad: x.cantidad + 1 } : x)) : [...cart, { productoId: p.id, cantidad: 1 }]))
    setCodigo('')
    ref.current?.focus()
  }

  const cambiarCant = (id: string, cant: number) =>
    setCarrito((cart) => (cant <= 0 ? cart.filter((x) => x.productoId !== id) : cart.map((x) => (x.productoId === id ? { ...x, cantidad: cant } : x))))

  const cobrar = () => {
    if (!items.length) return
    const faltantes = items.filter((i) => i.cantidad > (datos.productos.find((p) => p.id === i.productoId)?.stock ?? 0))
    if (faltantes.length && !confirm(`Stock insuficiente: ${faltantes.map((f) => f.nombre).join(', ')}. ¿Vender de todos modos?`)) return
    if (metodo === 'Efectivo' && pago !== '' && Number(pago) < total) { setMsg({ tipo: 'error', texto: 'El pago es menor al total.' }); return }
    const venta: Venta = {
      id: uid(), fecha: new Date().toISOString(), items, subtotal, descuento, total, costoTotal,
      ganancia: round2(total - costoTotal), metodoPago: metodo, cancelada: false,
    }
    setDatos((d) => ({
      ...d,
      ventas: [...d.ventas, venta],
      productos: d.productos.map((p) => {
        const it = items.find((i) => i.productoId === p.id)
        return it ? { ...p, stock: p.stock - it.cantidad } : p
      }),
    }))
    const cambio = metodo === 'Efectivo' && pago !== '' ? ` · Cambio: ${money(Number(pago) - total)}` : ''
    setMsg({ tipo: 'ok', texto: `Venta registrada por ${money(total)}${cambio}` })
    setCarrito([]); setPago('')
    ref.current?.focus()
  }

  return (
    <div className="grid">
      <div className="card wide">
        <form className="row" onSubmit={agregar}>
          <input ref={ref} className="scan" list="codigos-venta" placeholder="Escanea o escribe el código y presiona Enter" value={codigo} onChange={(e) => setCodigo(e.target.value)} autoFocus />
          <datalist id="codigos-venta">{datos.productos.map((p) => <option key={p.id} value={p.codigo}>{p.nombre} · {money(p.precio)}</option>)}</datalist>
          <button type="submit">Agregar</button>
        </form>
        {msg && <p className={msg.tipo === 'error' ? 'error' : 'success'}>{msg.texto}</p>}
        <div className="table-wrap">
          <table>
            <thead><tr><th>Código</th><th>Producto</th><th className="num">Precio</th><th className="num">Cantidad</th><th>Promoción</th><th className="num">Descuento</th><th className="num">Importe</th><th></th></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.productoId}>
                  <td className="mono">{i.codigo}</td>
                  <td>{i.nombre}</td>
                  <td className="num">{money(i.precioUnit)}</td>
                  <td className="num"><input className="qty" type="number" min="0" value={i.cantidad} onChange={(e) => cambiarCant(i.productoId, Math.floor(Number(e.target.value)))} /></td>
                  <td>{i.promo && <span className="badge promo">{i.promo}</span>}</td>
                  <td className="num">{i.descuento ? '-' + money(i.descuento) : ''}</td>
                  <td className="num">{money(i.precioUnit * i.cantidad - i.descuento)}</td>
                  <td><button className="link danger" onClick={() => cambiarCant(i.productoId, 0)}>Quitar</button></td>
                </tr>
              ))}
              {!items.length && <tr><td colSpan={8} className="empty">Carrito vacío</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Cobro</h2>
        <dl className="totals">
          <dt>Subtotal</dt><dd>{money(subtotal)}</dd>
          <dt>Descuentos (promociones)</dt><dd className="neg">-{money(descuento)}</dd>
          <dt className="big">Total</dt><dd className="big">{money(total)}</dd>
          <dt>Costo de la mercancía</dt><dd>{money(costoTotal)}</dd>
          <dt>Ganancia de esta venta</dt><dd className={total - costoTotal < 0 ? 'neg' : 'pos'}>{money(total - costoTotal)}</dd>
        </dl>
        <div className="fields">
          <label>Método de pago
            <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
              <option>Efectivo</option><option>Tarjeta</option><option>Transferencia</option>
            </select>
          </label>
          {metodo === 'Efectivo' && <label>Paga con<input type="number" step="0.01" min="0" value={pago} onChange={(e) => setPago(e.target.value)} /></label>}
        </div>
        {metodo === 'Efectivo' && pago !== '' && Number(pago) >= total && <p className="success">Cambio: {money(Number(pago) - total)}</p>}
        <div className="row">
          <button onClick={cobrar} disabled={!items.length}>Cobrar</button>
          <button className="secondary" onClick={() => { setCarrito([]); setMsg(null) }} disabled={!items.length}>Vaciar</button>
        </div>
      </div>
    </div>
  )
}
