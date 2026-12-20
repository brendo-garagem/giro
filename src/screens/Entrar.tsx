import { useEffect, useState, type FormEvent } from 'react'
import { authError, listenLoginLinks, resetPassword, signIn, signInGoogle, signUp } from '../cloud'

export function Entrar() {
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null); const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState(false)
  useEffect(() => { listenLoginLinks(() => { setWaiting(false); setMsg({ text: 'Não foi possível concluir o login com o Google. Toque em "Entrar com Google" e tente de novo.' }) }) }, [])
  const google = async () => {
    setMsg(null)
    try { await signInGoogle(); if ('__TAURI_INTERNALS__' in window) setWaiting(true) }
    catch (err) { setMsg({ text: authError(err) }) }
  }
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
          <button type="button" className="btn ghost block" onClick={google}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.800-6.800C35.800 2.400 30.300 0 24 0 14.600 0 6.500 5.400 2.600 13.200l7.900 6.100C12.400 13.600 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M46.500 24.500c0-1.600-.1-3.100-.400-4.500H24v9h12.700c-.6 3-2.300 5.500-4.800 7.200l7.600 5.900c4.500-4.100 7-10.200 7-17.600z"/><path fill="#FBBC05" d="M10.500 28.700A14.500 14.500 0 0 1 9.500 24c0-1.600.3-3.200.8-4.700l-7.900-6.100A24 24 0 0 0 0 24c0 3.900.9 7.500 2.600 10.800l7.900-6.100z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.600-5.900c-2.100 1.400-4.900 2.300-8.300 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.100C6.500 42.600 14.600 48 24 48z"/></svg>
            Entrar com Google
          </button>
          {waiting && <span role="status" style={{ fontSize: 14, fontWeight: 600, color: 'var(--cob)' }}>Abrimos o navegador. Escolha a conta lá e volte para o Giro.</span>}
          <div className="row mut" style={{ fontSize: 13 }}><span className="grow dash" />ou com e-mail<span className="grow dash" /></div>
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
