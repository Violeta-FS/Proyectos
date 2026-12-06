import { useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useDatos, validarDatos } from './store'
import { configurado, supabase } from './supabase'
import { cargarDatos, restaurarRespaldo } from './db'
import Login from './components/Login'
import { hoy } from './utils'
import Resumen from './components/Resumen'
import Productos from './components/Productos'
import Entradas from './components/Entradas'
import Promociones from './components/Promociones'
import Vender from './components/Vender'
import Ventas from './components/Ventas'

const tabs = ['Vender', 'Resumen', 'Productos', 'Entradas', 'Promociones', 'Ventas'] as const
type Tab = (typeof tabs)[number]

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!configurado) return <div className="centrado">Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (ver README).</div>
  if (session === undefined) return <div className="centrado">Cargando…</div>
  if (!session) return <Login />
  return <Inventario email={session.user.email ?? ''} />
}

function Inventario({ email }: { email: string }) {
  const { datos, cargando, error, recargar, cargarDesde } = useDatos()
  const [tab, setTab] = useState<Tab>('Resumen')
  const file = useRef<HTMLInputElement>(null)

  const exportar = async () => {
    let todo
    try {
      todo = await cargarDatos()
    } catch (err) {
      return alert(`No se pudo respaldar: ${(err as Error).message}`)
    }
    const blob = new Blob([JSON.stringify(todo, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `inventario-respaldo-${hoy()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    let obj: unknown
    try {
      obj = JSON.parse(await f.text())
    } catch {
      obj = null
    }
    if (!validarDatos(obj)) return alert('El archivo no es un respaldo válido.')
    if (!confirm('Esto reemplazará todos los datos actuales para todos los usuarios. ¿Continuar?')) return
    try {
      await restaurarRespaldo(obj)
      await recargar()
      alert('Respaldo restaurado.')
    } catch (err) {
      alert(`No se pudo restaurar: ${(err as Error).message}`)
    }
  }

  const props = { datos, recargar }

  return (
    <div className="app">
      <header>
        <h1>Inventario</h1>
        <nav>
          {tabs.map((t) => (
            <button key={t} className={t === tab ? 'tab active' : 'tab'} onClick={() => setTab(t)}>{t}</button>
          ))}
        </nav>
        <div className="row">
          <button className="secondary small" onClick={exportar} disabled={cargando || !!error}>Respaldar</button>
          <button className="secondary small" onClick={() => file.current?.click()}>Restaurar</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={importar} />
          <span className="muted small" title={email}>{email}</span>
          <button className="secondary small" onClick={() => supabase.auth.signOut()}>Salir</button>
        </div>
      </header>
      <main>
        {error && <p className="error">Error al cargar datos: {error}</p>}
        {cargando ? <p className="muted">Cargando datos…</p> : <>
        {tab === 'Resumen' && <Resumen datos={datos} cargarDesde={cargarDesde} />}
        {tab === 'Productos' && <Productos {...props} />}
        {tab === 'Entradas' && <Entradas {...props} />}
        {tab === 'Promociones' && <Promociones {...props} />}
        {tab === 'Vender' && <Vender {...props} />}
        {tab === 'Ventas' && <Ventas {...props} cargarDesde={cargarDesde} />}
        </>}
      </main>
    </div>
  )
}
