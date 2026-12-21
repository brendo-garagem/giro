import { useEffect, useState } from 'react'
import { Icon } from '../icons'
import { Sheet } from '../ui'
import { addExpense, removeExpense, runningOf, startTimer, stopTimer, sumExpenses, sumTotal, workedMs, type State } from '../store'
import { brl, dayKey, dur, fairOf, hhmm, parseMoney, startOfDay } from '../format'

const two = (n: number) => String(n).padStart(2, '0')
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` }

/** Contador de tempo no local: Começar e Parar. Mudar de local para o contador do local anterior. */
export function Contador({ state, onPlace }: { state: State; onPlace: () => void }) {
  const [now, setNow] = useState(Date.now())
  const run = runningOf(state, now)
  useEffect(() => { if (!run) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [run?.id])
  const fair = fairOf(now)
  const from = +startOfDay(now)
  const today = state.sessions.filter(x => x.start >= from)
  const here = today.filter(x => x.placeId === fair?.id)
  const total = workedMs(today, from, now + 1, now), atPlace = workedMs(here, from, now + 1, now)

  return (
    <div className={'timer' + (run ? ' on' : '')}>
      <button type="button" className="col grow" style={{ gap: 2, textAlign: 'left', minWidth: 0 }} aria-label="Mudar o local de hoje" onClick={onPlace}>
        <span className="row" style={{ gap: 6, fontSize: 13, fontWeight: 700 }}><span className={'dot' + (run ? '' : ' off')} /><span className="ell">{fair ? fair.place : 'Marcar local de hoje'}</span><Icon name="next" size={14} sw={2.6} /></span>
        <span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 26, lineHeight: 1 }}>{run ? clock(now - run.start) : dur(atPlace)}</span>
        <span className="num sub">{run ? `${dur(atPlace)} neste local · ${dur(total)} hoje` : total > 0 ? `Parado · ${dur(total)} trabalhados hoje` : 'Toque em Começar quando chegar'}</span>
      </button>
      {run
        ? <button type="button" className="btn dark" style={{ height: 52 }} onClick={() => { stopTimer(); setNow(Date.now()) }}><Icon name="stop" size={20} />Parar</button>
        : <button type="button" className="btn" style={{ height: 52 }} onClick={() => { startTimer(); setNow(Date.now()) }}><Icon name="play" size={20} />{total > 0 ? 'Continuar' : 'Começar'}</button>}
    </div>
  )
}

/** Saldo do dia: o que vendeu menos o que gastou. */
export function Saldo({ state }: { state: State }) {
  const [open, setOpen] = useState(false)
  const k = dayKey(Date.now())
  const sold = sumTotal(state.sales.filter(s => dayKey(s.at) === k))
  const spent = sumExpenses(state.expenses.filter(e => dayKey(e.at) === k))
  return (
    <div className="card row" style={{ gap: 12, borderRadius: 22, padding: '12px 12px 12px 16px' }}>
      <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
        <span className="lbl">Saldo de hoje</span>
        <span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 22, color: sold - spent < 0 ? 'var(--alerta)' : 'var(--tinta)' }}>{brl(sold - spent)}</span>
        <span className="mut num ell" style={{ fontSize: 12 }}>{spent > 0 ? `Vendeu ${brl(sold)} − despesas ${brl(spent)}` : 'Nenhuma despesa anotada hoje'}</span>
      </span>
      <button type="button" className="btn sm ghost" onClick={() => setOpen(true)}><Icon name="wallet" size={18} />Despesa</button>
      {open && <Despesas state={state} onClose={() => setOpen(false)} />}
    </div>
  )
}

const KINDS = ['Almoço', 'Transporte', 'Taxa da feira', 'Material', 'Outro']

export function Despesas({ state, onClose }: { state: State; onClose: () => void }) {
  const [kind, setKind] = useState(KINDS[0]); const [note, setNote] = useState(''); const [v, setV] = useState('')
  const amount = parseMoney(v)
  const today = state.expenses.filter(e => dayKey(e.at) === dayKey(Date.now()))
  const add = () => { if (amount <= 0) return; addExpense(note.trim() || kind, amount); setV(''); setNote('') }
  return (
    <Sheet title="Despesas de hoje" onClose={onClose}>
      <div className="row between"><h2>Despesas de hoje</h2><button type="button" className="round" aria-label="Fechar" onClick={onClose}><Icon name="close" size={20} /></button></div>
      <div className="chips" role="group" aria-label="Tipo de despesa">{KINDS.map(x => <button key={x} type="button" aria-pressed={kind === x} onClick={() => setKind(x)}>{x}</button>)}</div>
      <label className="field">Valor<span className="box">R$<input inputMode="decimal" autoFocus placeholder="0,00" value={v} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} /></span></label>
      <label className="field">Descrição (opcional)<span className="box"><input style={{ fontSize: 16, fontWeight: 500 }} placeholder={kind} value={note} onChange={e => setNote(e.target.value)} /></span></label>
      <button type="button" className="btn block" disabled={amount <= 0} onClick={add}>Anotar {amount > 0 ? brl(amount) : 'despesa'}</button>
      {today.length > 0 && (
        <div className="card col" style={{ gap: 4 }}>
          <span className="row between lbl" style={{ marginBottom: 6 }}><span>Anotadas hoje</span><span className="num">{brl(sumExpenses(today))}</span></span>
          {[...today].reverse().map(e => <ExpenseRow key={e.id} e={e} />)}
        </div>
      )}
    </Sheet>
  )
}

export function ExpenseRow({ e, day }: { e: State['expenses'][number]; day?: string }) {
  return (
    <div className="row" style={{ gap: 10, minHeight: 48 }}>
      <span className="col grow" style={{ gap: 2, minWidth: 0 }}><span className="ell" style={{ fontSize: 14, fontWeight: 600 }}>{e.label}</span><span className="mut num" style={{ fontSize: 12 }}>{day ? day + ' · ' : ''}{hhmm(e.at)}</span></span>
      <span className="num" style={{ fontWeight: 700, whiteSpace: 'nowrap', color: 'var(--alerta)' }}>− {brl(e.amount)}</span>
      <button type="button" className="round soft" aria-label={`Apagar despesa ${e.label}`} onClick={() => confirm(`Apagar a despesa “${e.label}” de ${brl(e.amount)}?`) && removeExpense(e.id)}><Icon name="close" size={18} /></button>
    </div>
  )
}
