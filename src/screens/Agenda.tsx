import { useState } from 'react'
import { Icon } from '../icons'
import { type State } from '../store'
import { LocalDeHoje } from './Local'
import { HoraDeMudar } from './Dia'
import { ProgramarDia } from './Programar'
import { Trilha } from './Trilha'
import { cloudEnabled, logOut } from '../cloud'
import { addDays, brl, dayKey, ddmm, dow3, dowName, fairOf, MESES, planOf, startOfDay, toneOf } from '../format'

export function Agenda({ state, account, onCaixa }: { state: State; account: string | null; onCaixa: () => void }) {
  const now = startOfDay(new Date())
  const [sel, setSel] = useState(now); const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1))
  const [sheet, setSheet] = useState<'plan' | 'where' | null>(null)
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const totals = state.sales.reduce<Record<string, number>>((m, s) => { const k = dayKey(s.at); m[k] = (m[k] ?? 0) + s.total; return m }, {})
  const next: Date[] = []; for (let d = addDays(now, 1), i = 0; next.length < 4 && i < 60; d = addDays(d, 1), i++) if (planOf(d).places.length) next.push(d)
  const shift = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const rel = (d: Date) => { const n = Math.round((+d - +now) / 864e5); return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n === -1 ? 'Ontem' : n > 0 ? `Daqui a ${n} dias` : `Há ${-n} dias` }
  const pick = (d: Date) => { setSel(d); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)) }
  const plan = planOf(sel), today = +sel === +now, sold = totals[dayKey(sel)] ?? 0, empty = plan.stops.length === 0 && !sold && !state.sessions.some(x => dayKey(x.start) === dayKey(sel))

  return (
    <div className="page agenda">
      <h1>Agenda</h1>
      <div className="card col cal-card" style={{ gap: 10, padding: 14, borderRadius: 24 }}>
        <div className="row between">
          <button type="button" className="round" aria-label="Mês anterior" onClick={() => shift(-1)}><Icon name="back" size={18} /></button>
          <h2 style={{ fontSize: 18 }} aria-live="polite">{MESES[month.getMonth()]} <span className="mut">{month.getFullYear()}</span></h2>
          <button type="button" className="round" aria-label="Próximo mês" onClick={() => shift(1)}><Icon name="next" size={18} /></button>
        </div>
        <div className="cal">
          {[...'DSTQQSS'].map((w, i) => <span key={i} className="w">{w}</span>)}
          {Array.from({ length: month.getDay() }, (_, i) => <span key={'e' + i} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = new Date(month.getFullYear(), month.getMonth(), i + 1); const f = fairOf(d); const t = totals[dayKey(d)]; const list = planOf(d).places
            const cls = ['d', f?.tone, f && +d < +now ? 'past' : '', +d === +now ? 'today' : '', +d === +sel ? 'sel' : ''].filter(Boolean).join(' ')
            return <button key={i} type="button" className={cls} aria-pressed={+d === +sel} aria-label={`${ddmm(d)}: ${list.map(p => p.name).join(', ') || 'sem feira'}${t ? ', vendeu ' + brl(t) : ''}`} title={list.map(p => p.name).join(' e depois ') || undefined} onClick={() => setSel(d)}><span>{i + 1}</span>{t ? <small className="num">{Math.round(t / 100)}</small> : null}{list.length > 1 && <i className="more" />}</button>
          })}
        </div>
        <span className="row between mut" style={{ fontSize: 12 }}><span>Número: R$ vendido · ponto: mais de um local</span>{!today && <button type="button" className="link" style={{ fontSize: 13, minHeight: 0 }} onClick={() => pick(now)}>Hoje</button>}</span>
      </div>

      <section className="card col day-card" aria-label={`Dia ${ddmm(sel)}`}>
        <div className="row between" style={{ flexWrap: 'wrap' }}>
          <span className="col" style={{ gap: 2 }}><span className="lbl">{rel(sel)}</span><h2 style={{ textTransform: 'capitalize' }}>{dowName(sel)}, {ddmm(sel)}</h2></span>
          {!empty && <button type="button" className="btn sm ghost" onClick={() => setSheet('plan')}><Icon name="edit" size={18} />{plan.stops.some(s => s.from) ? 'Editar roteiro' : 'Programar horários'}</button>}
        </div>
        {today && <HoraDeMudar state={state} />}
        {empty ? (
          <div className="empty" style={{ padding: '24px 0' }}><h2>Sem feira neste dia</h2><span className="mut">Monte o roteiro: onde ficar, de que horas até que horas, e para onde ir depois.</span><button type="button" className="btn" onClick={() => setSheet('plan')}><Icon name="plus" sw={2.4} />Programar o dia</button></div>
        ) : <Trilha key={dayKey(sel)} state={state} date={sel} currentId={plan.currentId} />}
        {today && !empty && <div className="row"><button type="button" className="btn ghost grow" onClick={() => setSheet('where')}>Mudar de local</button><button type="button" className="btn dark grow" onClick={onCaixa}>Ir para o Caixa</button></div>}
      </section>

      <div className="col next-days" style={{ gap: 10 }}>
        <span className="lbl">Próximas feiras</span>
        {next.length === 0 && <span className="mut" style={{ fontSize: 14 }}>Nenhuma feira programada. Escolha um dia no calendário.</span>}
        {next.map(d => (
          <button key={+d} type="button" className="card row" style={{ gap: 14, padding: '12px 16px 12px 12px', borderRadius: 20, textAlign: 'left' }} onClick={() => pick(d)}>
            <span className={'daybadge ' + fairOf(d)!.tone}>{dow3(d)}<br />{d.getDate()}</span>
            <span className="col grow" style={{ gap: 3 }}>
              {planOf(d).stops.map(s => <span key={s.id} className="row" style={{ gap: 8, fontSize: 14 }}><i className={'tone ' + toneOf(s.place)} /><strong className="ell grow">{s.place.name}</strong>{s.from && <span className="mut num" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{s.from}{s.to ? '–' + s.to : ''}</span>}</span>)}
              <span className="mut" style={{ fontSize: 12 }}>{rel(d)}</span>
            </span>
          </button>
        ))}
        <div className="card row between" style={{ borderRadius: 20, marginTop: 8 }}>
          <span className="col grow" style={{ gap: 2 }}>
            <span className="lbl">Conta · Giro {__APP_VERSION__}</span>
            <span className="ell" style={{ fontSize: 14, fontWeight: 600 }}>{account ?? 'Só neste aparelho'}</span>
            <span className="mut" style={{ fontSize: 12 }}>{account ? 'Sincroniza entre celular e computador.' : cloudEnabled ? '' : 'Sem sincronização configurada.'}</span>
          </span>
          {account && <button type="button" className="link quiet" onClick={() => confirm('Sair da conta neste aparelho?') && logOut()}>Sair</button>}
        </div>
      </div>
      {sheet === 'plan' && <ProgramarDia state={state} date={sel} onClose={() => setSheet(null)} />}
      {sheet === 'where' && <LocalDeHoje state={state} onClose={() => setSheet(null)} />}
    </div>
  )
}
