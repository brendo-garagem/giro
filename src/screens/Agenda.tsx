import { useState } from 'react'
import { Icon } from '../icons'
import { sumTotal, type State } from '../store'
import { LocalDoDia } from './Local'
import { cloudEnabled, logOut } from '../cloud'
import { addDays, brl, dayKey, ddmm, dow3, dowName, fairOf, MESES, planOf, startOfDay } from '../format'

export function Agenda({ state, account, onCaixa }: { state: State; account: string | null; onCaixa: () => void }) {
  const now = startOfDay(new Date())
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1))
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const totals = state.sales.reduce<Record<string, number>>((m, s) => { const k = dayKey(s.at); m[k] = (m[k] ?? 0) + s.total; return m }, {})
  const fair = fairOf(now); const todayPlan = planOf(now)
  const [picking, setPicking] = useState<Date | null>(null)
  const next: Date[] = []; for (let d = addDays(now, fair ? 1 : 0), i = 0; next.length < 3 && i < 60; d = addDays(d, 1), i++) if (planOf(d).places.length) next.push(d)
  const todayTotal = sumTotal(state.sales.filter(s => dayKey(s.at) === dayKey(now)))
  const shift = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const rel = (d: Date) => { const n = Math.round((+d - +now) / 864e5); return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `Daqui a ${n} dias` }

  return (
    <div className="page">
      <div className="row between">
        <h1>Agenda</h1>
        <span className="pill" style={{ padding: 4, gap: 2, height: 44 }}>
          <button type="button" className="round" style={{ width: 36, height: 36 }} aria-label="Mês anterior" onClick={() => shift(-1)}><Icon name="back" size={18} /></button>
          <span style={{ fontSize: 14, padding: '0 4px', minWidth: 84, textAlign: 'center' }}>{MESES[month.getMonth()]}</span>
          <button type="button" className="round" style={{ width: 36, height: 36 }} aria-label="Próximo mês" onClick={() => shift(1)}><Icon name="next" size={18} /></button>
        </span>
      </div>
      <div className="card col" style={{ gap: 10, padding: 14, borderRadius: 24 }}>
        <div className="cal">
          {[...'DSTQQSS'].map((w, i) => <span key={i} className="w">{w}</span>)}
          {Array.from({ length: month.getDay() }, (_, i) => <span key={'e' + i} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = new Date(month.getFullYear(), month.getMonth(), i + 1); const f = fairOf(d); const t = totals[dayKey(d)]
            const cls = ['d', f?.tone, f && +d < +now ? 'past' : '', +d === +now ? 'today' : ''].filter(Boolean).join(' ')
            const names = planOf(d).places.map(p => p.name).join(', ')
            return <button key={i} type="button" className={cls} aria-label={`${ddmm(d)}: ${names || 'sem feira'}${t ? ', vendeu ' + brl(t) : ''}. Marcar local`} title={names || undefined} onClick={() => setPicking(d)}><span>{i + 1}</span>{t ? <small className="num">{Math.round(t / 100)}</small> : null}{planOf(d).places.length > 1 && <i className="more" />}</button>
          })}
        </div>
        <span className="row mut" style={{ gap: 12, fontSize: 12, flexWrap: 'wrap' }}>
          <span>Toque num dia para marcar ou mudar o local.</span>
          <span>Número = R$ vendido · ponto = mais de um local</span>
        </span>
      </div>
      <div className="today-card">
        <span className="col grow" style={{ gap: 2 }}>
          <span className="lbl" style={{ color: 'inherit' }}>Hoje · {dowName(now)}, {ddmm(now)}</span>
          <span style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 20 }}>{fair ? fair.place : 'Sem feira hoje'}</span>
          <span className="num" style={{ fontSize: 13 }}>{todayPlan.places.length > 1 ? `${todayPlan.places.length} locais hoje · ` : fair && fair.area && fair.area !== fair.place ? fair.area + ' · ' : ''}{brl(todayTotal)} até agora</span>
        </span>
        <span className="col" style={{ gap: 8 }}>
          <button type="button" className="btn dark" style={{ height: 44, borderRadius: 16, fontSize: 15 }} onClick={onCaixa}>Caixa</button>
          <button type="button" className="btn ghost" style={{ height: 44, borderRadius: 16, fontSize: 14, padding: '0 14px' }} onClick={() => setPicking(now)}>{fair ? 'Mudar local' : 'Marcar local'}</button>
        </span>
      </div>
      <span className="lbl">Próximas feiras</span>
      {next.length === 0 && <span className="mut" style={{ fontSize: 14 }}>Nenhuma feira marcada. Toque num dia do calendário para marcar.</span>}
      {next.map(d => { const f = fairOf(d)!; return (
        <button key={+d} type="button" className="card row" style={{ gap: 14, padding: '12px 16px 12px 12px', borderRadius: 20, textAlign: 'left' }} onClick={() => setPicking(d)}>
          <span className={'daybadge ' + f.tone}>{dow3(d)}<br />{d.getDate()}</span>
          <span className="col grow" style={{ gap: 2 }}><span style={{ fontSize: 15, fontWeight: 700 }}>{planOf(d).places.map(p => p.name).join(' e ')}</span><span className="mut" style={{ fontSize: 13 }}>{rel(d)} · {ddmm(d)}</span></span>
          <Icon name="next" size={18} />
        </button>
      ) })}
      <div className="card row between" style={{ borderRadius: 20, marginTop: 8 }}>
        <span className="col grow" style={{ gap: 2 }}>
          <span className="lbl">Conta · Giro {__APP_VERSION__}</span>
          <span className="ell" style={{ fontSize: 14, fontWeight: 600 }}>{account ?? 'Só neste aparelho'}</span>
          <span className="mut" style={{ fontSize: 12 }}>{account ? 'Sincroniza entre celular e computador.' : cloudEnabled ? '' : 'Sem sincronização configurada.'}</span>
        </span>
        {account && <button type="button" className="link quiet" onClick={() => confirm('Sair da conta neste aparelho?') && logOut()}>Sair</button>}
      </div>
      {picking && <LocalDoDia state={state} date={picking} onClose={() => setPicking(null)} />}
    </div>
  )
}
