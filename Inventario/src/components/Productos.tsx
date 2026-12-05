import { useState } from 'react'
import type { Datos, Producto } from '../types'
import { money, uid, hoy, promoVigente, descripcionPromo } from '../utils'

type Props = { datos: Datos; setDatos: React.Dispatch<React.SetStateAction<Datos>> }

const nuevo = { codigo: '', nombre: '', categoria: '', costo: '', precio: '', stock: '', stockMin: '' }

export default function Productos({ datos, setDatos }: Props) {
  const [form, setForm] = useState(nuevo)
  const [editId, setEditId] = useState<string | null>(null)
  const [buscar, setBuscar] = useState('')
  const [error, setError] = useState('')

  const set = (k: keyof typeof nuevo) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value })

  const guardar = (e: React.FormEvent) => {
    e.preventDefault()
    const codigo = form.codigo.trim()
    if (!codigo || !form.nombre.trim()) return setError('Código y nombre son obligatorios.')
    if (datos.productos.some((p) => p.codigo.toLowerCase() === codigo.toLowerCase() && p.id !== editId))
      return setError('Ya existe un producto con ese código.')
    const costo = Number(form.costo) || 0
    const precio = Number(form.precio) || 0
    const stockMin = Number(form.stockMin) || 0
    if (editId) {
      setDatos((d) => ({
        ...d,
        productos: d.productos.map((p) =>
          p.id === editId ? { ...p, codigo, nombre: form.nombre.trim(), categoria: form.categoria.trim(), costo, precio, stockMin } : p,
        ),
      }))
    } else {
      const stock = Math.max(Number(form.stock) || 0, 0)
      const prod: Producto = { id: uid(), codigo, nombre: form.nombre.trim(), categoria: form.categoria.trim(), costo, precio, stock, stockMin }
      setDatos((d) => ({
        ...d,
        productos: [...d.productos, prod],
        entradas: stock > 0
          ? [...d.entradas, { id: uid(), fecha: new Date().toISOString(), productoId: prod.id, cantidad: stock, costoUnit: costo, nota: 'Inventario inicial' }]
          : d.entradas,
      }))
    }
    setForm(nuevo)
    setEditId(null)
    setError('')
  }

  const editar = (p: Producto) => {
    setEditId(p.id)
    setForm({ codigo: p.codigo, nombre: p.nombre, categoria: p.categoria, costo: String(p.costo), precio: String(p.precio), stock: String(p.stock), stockMin: String(p.stockMin) })
    setError('')
  }

  const eliminar = (p: Producto) => {
    if (!confirm(`¿Eliminar "${p.nombre}"? Su historial de ventas se conserva.`)) return
    setDatos((d) => ({ ...d, productos: d.productos.filter((x) => x.id !== p.id), promociones: d.promociones.filter((x) => x.productoId !== p.id) }))
  }

  const q = buscar.toLowerCase()
  const lista = datos.productos
    .filter((p) => !q || p.codigo.toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q))
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
  const f = hoy()

  return (
    <div className="grid">
      <form className="card" onSubmit={guardar}>
        <h2>{editId ? 'Editar producto' : 'Nuevo producto'}</h2>
        <div className="fields">
          <label>Código<input value={form.codigo} onChange={set('codigo')} placeholder="Ej. 750100012345" /></label>
          <label>Nombre<input value={form.nombre} onChange={set('nombre')} /></label>
          <label>Categoría<input value={form.categoria} onChange={set('categoria')} /></label>
          <label>Precio de costo<input type="number" step="0.01" min="0" value={form.costo} onChange={set('costo')} /></label>
          <label>Precio de venta<input type="number" step="0.01" min="0" value={form.precio} onChange={set('precio')} /></label>
          {!editId && <label>Stock inicial<input type="number" min="0" value={form.stock} onChange={set('stock')} /></label>}
          <label>Stock mínimo<input type="number" min="0" value={form.stockMin} onChange={set('stockMin')} /></label>
        </div>
        {Number(form.precio) > 0 && (
          <p className="muted">
            Ganancia por unidad: {money(Number(form.precio) - Number(form.costo))} (
            {(((Number(form.precio) - Number(form.costo)) / Number(form.precio)) * 100).toFixed(1)}% margen)
          </p>
        )}
        {editId && <p className="muted">Para aumentar el stock usa la pestaña "Entradas".</p>}
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button type="submit">{editId ? 'Guardar cambios' : 'Agregar producto'}</button>
          {editId && <button type="button" className="secondary" onClick={() => { setEditId(null); setForm(nuevo); setError('') }}>Cancelar</button>}
        </div>
      </form>

      <div className="card wide">
        <div className="row between">
          <h2>Productos ({datos.productos.length})</h2>
          <input className="search" placeholder="Buscar por código, nombre o categoría" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Código</th><th>Nombre</th><th>Categoría</th><th className="num">Costo</th><th className="num">Venta</th><th className="num">Ganancia u.</th><th className="num">Stock</th><th className="num">Inversión en stock</th><th></th></tr>
            </thead>
            <tbody>
              {lista.map((p) => {
                const promos = datos.promociones.filter((x) => x.productoId === p.id && promoVigente(x, f))
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.codigo}</td>
                    <td>
                      {p.nombre}
                      {promos.map((x) => <span key={x.id} className="badge promo" title={descripcionPromo(x)}>{x.nombre || descripcionPromo(x)}</span>)}
                    </td>
                    <td>{p.categoria}</td>
                    <td className="num">{money(p.costo)}</td>
                    <td className="num">{money(p.precio)}</td>
                    <td className={'num ' + (p.precio - p.costo < 0 ? 'neg' : 'pos')}>{money(p.precio - p.costo)}</td>
                    <td className="num">{p.stock}{p.stock <= p.stockMin && <span className="badge warn">Bajo</span>}</td>
                    <td className="num">{money(p.stock * p.costo)}</td>
                    <td className="actions">
                      <button className="link" onClick={() => editar(p)}>Editar</button>
                      <button className="link danger" onClick={() => eliminar(p)}>Eliminar</button>
                    </td>
                  </tr>
                )
              })}
              {!lista.length && <tr><td colSpan={9} className="empty">Sin productos</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
