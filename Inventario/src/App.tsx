import { useRef, useState } from 'react'
import { useDatos, validarDatos } from './store'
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
  const [datos, setDatos] = useDatos()
  const [tab, setTab] = useState<Tab>('Resumen')
  const file = useRef<HTMLInputElement>(null)

  const exportar = () => {
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' })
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
    try {
      const obj = JSON.parse(await f.text())
      if (!validarDatos(obj)) throw new Error()
      if (confirm('Esto reemplazará todos los datos actuales. ¿Continuar?')) setDatos(obj)
    } catch {
      alert('El archivo no es un respaldo válido.')
    }
  }

  const props = { datos, setDatos }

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
          <button className="secondary small" onClick={exportar}>Respaldar</button>
          <button className="secondary small" onClick={() => file.current?.click()}>Restaurar</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={importar} />
        </div>
      </header>
      <main>
        {tab === 'Resumen' && <Resumen datos={datos} />}
        {tab === 'Productos' && <Productos {...props} />}
        {tab === 'Entradas' && <Entradas {...props} />}
        {tab === 'Promociones' && <Promociones {...props} />}
        {tab === 'Vender' && <Vender {...props} />}
        {tab === 'Ventas' && <Ventas {...props} />}
      </main>
    </div>
  )
}
