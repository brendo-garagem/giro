import { useState, type FormEvent } from 'react'
import { authError, resetPassword, signIn, signUp } from '../cloud'

export function Entrar() {
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null); const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try { await (mode === 'entrar' ? signIn : signUp)(email.trim(), password) }
    catch (err) { setMsg({ text: authError(err) }); setBusy(false) }
  }
  const forgot = async () => {
    if (!email.trim()) return setMsg({ text: 'Escreva seu e-mail acima e toque de novo.' })
    try { await resetPassword(email.trim()); setMsg({ text: 'Enviamos um e-mail para você criar uma senha nova.', ok: true }) }
    catch (err) { setMsg({ text: authError(err) }) }
  }
  return (
    <div className="full blue">
      <form className="page" style={{ justifyContent: 'center', gap: 16 }} onSubmit={submit}>
        <span className="logo" style={{ color: 'var(--creme)', fontSize: 72, lineHeight: 1 }}>giro</span>
        <span style={{ fontSize: 17, color: '#D5DEFA', marginBottom: 8 }}>Vendeu? Tá no giro.</span>
        <div className="card col" style={{ gap: 14, color: 'var(--tinta)', padding: 20 }}>
          <h2>{mode === 'entrar' ? 'Entrar' : 'Criar conta'}</h2>
          <label className="field">E-mail<span className="box" style={{ background: 'var(--creme)' }}><input style={{ fontSize: 16, fontWeight: 500 }} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></span></label>
          <label className="field">Senha<span className="box" style={{ background: 'var(--creme)' }}><input style={{ fontSize: 16, fontWeight: 500 }} type="password" autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} required minLength={6} value={password} onChange={e => setPassword(e.target.value)} /></span></label>
          {msg && <span role="alert" style={{ fontSize: 14, fontWeight: 600, color: msg.ok ? 'var(--cob)' : 'var(--alerta)' }}>{msg.text}</span>}
          <button type="submit" className="btn block" disabled={busy}>{mode === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
          <div className="row between">
            <button type="button" className="link" onClick={() => { setMode(mode === 'entrar' ? 'criar' : 'entrar'); setMsg(null) }}>{mode === 'entrar' ? 'Criar conta' : 'Já tenho conta'}</button>
            {mode === 'entrar' && <button type="button" className="link quiet" onClick={forgot}>Esqueci a senha</button>}
          </div>
        </div>
      </form>
    </div>
  )
}
