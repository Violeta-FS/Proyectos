import { useState } from 'react'
import { supabase } from '../supabase'

export default function Login() {
  const [modo, setModo] = useState<'entrar' | 'registro'>('entrar')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setAviso(''); setEnviando(true)
    const { data, error } = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    setEnviando(false)
    if (error) return setError(error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message)
    if (modo === 'registro' && !data.session) setAviso('Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.')
  }

  return (
    <div className="login">
      <form className="card" onSubmit={enviar}>
        <h1>Inventario</h1>
        <h2>{modo === 'entrar' ? 'Iniciar sesión' : 'Crear cuenta'}</h2>
        <label>Correo<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
        <label>Contraseña<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></label>
        {error && <p className="error">{error}</p>}
        {aviso && <p className="success">{aviso}</p>}
        <button type="submit" disabled={enviando}>{modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}</button>
        <button type="button" className="link" onClick={() => { setModo(modo === 'entrar' ? 'registro' : 'entrar'); setError(''); setAviso('') }}>
          {modo === 'entrar' ? '¿No tienes cuenta? Crear una' : 'Ya tengo cuenta'}
        </button>
      </form>
    </div>
  )
}
