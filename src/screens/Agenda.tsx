import { useState } from 'react'
import { Icon } from '../icons'
import { placesOf, sumTotal, type State } from '../store'
import { cloudEnabled, logOut } from '../cloud'
import { addDays, brl, dayKey, ddmm, dow3, dowName, fairOf, MESES, startOfDay, toneOf } from '../format'

export function Agenda({ state, account, onCaixa }: { state: State; account: string | null; onCaixa: () => void }) {
  const now = startOfDay(new Date())
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1))
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const totals = state.sales.reduce<Record<string, number>>((m, s) => { const k = dayKey(s.at); m[k] = (m[k] ?? 0) + s.total; return m }, {})
  const fair = fairOf(now)
  const next: Date[] = []; for (let d = addDays(now, fair ? 1 : 0), i = 0; next.length < 3 && i < 60; d = addDays(d, 1), i++) if (fairOf(d)) next.push(d)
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
            return <span key={i} className={cls} title={t ? brl(t) : undefined}><span>{i + 1}</span>{t ? <small className="num">{Math.round(t / 100)}</small> : null}</span>
          })}
        </div>
        <span className="row mut" style={{ gap: 12, fontSize: 12, flexWrap: 'wrap' }}>
          {placesOf(state).filter(p => p.dow != null).map(p => <span key={p.id} className="legend" style={{ gap: 6, fontSize: 12 }}><i style={{ background: `var(--${toneOf(p)})`, width: 10, height: 10 }} />{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][p.dow!]} · {p.name}</span>)}
          <span>número = R$ vendido</span>
        </span>
      </div>
      <div className="today-card">
        <span className="col grow" style={{ gap: 2 }}>
          <span className="lbl" style={{ color: 'inherit' }}>Hoje · {dowName(now)}, {ddmm(now)}</span>
          <span style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 20 }}>{fair ? fair.place : 'Sem feira hoje'}</span>
          <span className="num" style={{ fontSize: 13 }}>{fair && fair.area !== fair.place ? fair.area + ' · ' : ''}{brl(todayTotal)} até agora</span>
        </span>
        <button type="button" className="btn dark" style={{ height: 48, borderRadius: 16, fontSize: 15 }} onClick={onCaixa}>Caixa</button>
      </div>
      <span className="lbl">Próximas feiras</span>
      {next.map(d => { const f = fairOf(d)!; return (
        <div key={+d} className="card row" style={{ gap: 14, padding: '12px 16px 12px 12px', borderRadius: 20 }}>
          <span className={'daybadge ' + f.tone}>{dow3(d)}<br />{d.getDate()}</span>
          <span className="col grow" style={{ gap: 2 }}><span style={{ fontSize: 15, fontWeight: 700 }}>{f.place}</span><span className="mut" style={{ fontSize: 13 }}>{rel(d)} · {ddmm(d)}</span></span>
        </div>
      ) })}
      <div className="card row between" style={{ borderRadius: 20, marginTop: 8 }}>
        <span className="col grow" style={{ gap: 2 }}>
          <span className="lbl">Conta · Giro {__APP_VERSION__}</span>
          <span className="ell" style={{ fontSize: 14, fontWeight: 600 }}>{account ?? 'Só neste aparelho'}</span>
          <span className="mut" style={{ fontSize: 12 }}>{account ? 'Sincroniza entre celular e computador.' : cloudEnabled ? '' : 'Sem sincronização configurada.'}</span>
        </span>
        {account && <button type="button" className="link quiet" onClick={() => confirm('Sair da conta neste aparelho?') && logOut()}>Sair</button>}
      </div>
    </div>
  )
}
