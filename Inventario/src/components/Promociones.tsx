import { useState } from 'react'
import type { PropsDatos, TipoPromo } from '../types'
import * as db from '../db'
import { hoy, promoVigente, descripcionPromo, money } from '../utils'


const vacio = { nombre: '', codigo: '', tipo: 'porcentaje' as TipoPromo, valor: '', n: '2', m: '1', inicio: hoy(), fin: '' }

export default function Promociones({ datos, recargar }: PropsDatos) {
  const [form, setForm] = useState(vacio)
  const [error, setError] = useState('')
  const set = (k: keyof typeof vacio) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value })

  const prod = datos.productos.find((p) => p.codigo.toLowerCase() === form.codigo.trim().toLowerCase())

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!prod) return setError('Selecciona un producto válido por su código.')
    const n = Number(form.n), m = Number(form.m), valor = Number(form.valor)
    if (form.tipo === 'nxm' && !(n > m && m >= 0 && Number.isInteger(n) && Number.isInteger(m))) return setError('En NxM, N debe ser mayor que M (ej. 2x1, 3x2).')
    if (form.tipo !== 'nxm' && form.valor === '') return setError('Captura el valor de la promoción.')
    if (form.tipo === 'porcentaje' && !(valor > 0 && valor <= 100)) return setError('El porcentaje debe estar entre 1 y 100.')
    if (form.tipo === 'precio' && !(valor >= 0 && valor < prod.precio)) return setError('El precio especial debe ser menor al precio de venta.')
    if (form.fin && form.fin < form.inicio) return setError('La fecha fin debe ser posterior al inicio.')
    try {
      await db.crearPromocion({ nombre: form.nombre.trim(), productoId: prod.id, tipo: form.tipo, valor, n, m, inicio: form.inicio, fin: form.fin, activa: true })
      await recargar()
      setForm({ ...vacio, inicio: hoy() })
      setError('')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const ejecutar = async (accion: Promise<void>) => {
    try {
      await accion
      await recargar()
    } catch (err) {
      alert((err as Error).message)
    }
  }
  const toggle = (id: string, activa: boolean) => ejecutar(db.actualizarPromocion(id, !activa))
  const eliminar = (id: string) => { if (confirm('¿Eliminar promoción?')) ejecutar(db.eliminarPromocion(id)) }

  const f = hoy()

  return (
    <div className="grid">
      <form className="card" onSubmit={guardar}>
        <h2>Nueva promoción</h2>
        <div className="fields">
          <label>Nombre (opcional)<input value={form.nombre} onChange={set('nombre')} placeholder="Ej. Buen Fin" /></label>
          <label>Código del producto<input list="codigos-promo" value={form.codigo} onChange={set('codigo')} /></label>
          <datalist id="codigos-promo">{datos.productos.map((p) => <option key={p.id} value={p.codigo}>{p.nombre}</option>)}</datalist>
          <label>Tipo
            <select value={form.tipo} onChange={set('tipo')}>
              <option value="porcentaje">% de descuento</option>
              <option value="precio">Precio especial</option>
              <option value="nxm">NxM (2x1, 3x2…)</option>
            </select>
          </label>
          {form.tipo === 'nxm' ? (
            <>
              <label>Lleva (N)<input type="number" min="2" value={form.n} onChange={set('n')} /></label>
              <label>Paga (M)<input type="number" min="0" value={form.m} onChange={set('m')} /></label>
            </>
          ) : (
            <label>{form.tipo === 'porcentaje' ? 'Porcentaje %' : 'Precio especial'}<input type="number" step="0.01" min="0" value={form.valor} onChange={set('valor')} /></label>
          )}
          <label>Desde<input type="date" value={form.inicio} onChange={set('inicio')} /></label>
          <label>Hasta (opcional)<input type="date" value={form.fin} onChange={set('fin')} /></label>
        </div>
        {prod && (
          <p className="muted">
            {prod.nombre} · venta {money(prod.precio)} · costo {money(prod.costo)}
            {form.tipo === 'precio' && form.valor !== '' && Number(form.valor) < prod.costo && <span className="error"> · ¡Precio por debajo del costo!</span>}
          </p>
        )}
        {error && <p className="error">{error}</p>}
        <button type="submit">Crear promoción</button>
      </form>

      <div className="card wide">
        <h2>Promociones</h2>
        <p className="muted">Al vender, se aplica automáticamente la promoción vigente que dé mayor descuento.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Estado</th><th>Nombre</th><th>Producto</th><th>Promoción</th><th>Vigencia</th><th></th></tr></thead>
            <tbody>
              {datos.promociones.map((p) => {
                const prod = datos.productos.find((x) => x.id === p.productoId)
                const vig = promoVigente(p, f)
                return (
                  <tr key={p.id}>
                    <td><span className={'badge ' + (vig ? 'ok' : 'off')}>{vig ? 'Vigente' : p.activa ? 'Fuera de fecha' : 'Pausada'}</span></td>
                    <td>{p.nombre || '—'}</td>
                    <td>{prod ? `${prod.codigo} · ${prod.nombre}` : '(eliminado)'}</td>
                    <td>{descripcionPromo(p)}</td>
                    <td>{p.inicio || '…'} → {p.fin || 'sin fin'}</td>
                    <td className="actions">
                      <button className="link" onClick={() => toggle(p.id, p.activa)}>{p.activa ? 'Pausar' : 'Activar'}</button>
                      <button className="link danger" onClick={() => eliminar(p.id)}>Eliminar</button>
                    </td>
                  </tr>
                )
              })}
              {!datos.promociones.length && <tr><td colSpan={6} className="empty">Sin promociones</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
