import { useState } from 'react'
import { Icon } from '../icons'
import { Bars, Photo } from '../ui'
import { PAYMENTS, placesOf, sumExpenses, sumItems, sumTotal, undoSale, workedMs, type Sale, type State } from '../store'
import { ExpenseRow } from './Dia'
import { addDays, brl, brlShort, dayKey, ddmm, dow3, dur, fairOf, hhmm, MESES, startOfDay } from '../format'
import { hourBuckets } from './Caixa'

type Period = 'hoje' | 'fds' | 'mes'
const COLORS = { pix: 'var(--cob)', dinheiro: 'var(--gema)', cartao: 'var(--tinta)' }

function range(period: Period, now: Date): [Date, Date, string] {
  const t = startOfDay(now)
  if (period === 'hoje') return [t, addDays(t, 1), `${dow3(now)[0] + dow3(now).slice(1).toLowerCase()}, ${ddmm(now)}${fairOf(now) ? ' · ' + fairOf(now)!.place : ''}`]
  if (period === 'fds') { const sat = addDays(t, -((t.getDay() + 1) % 7)); return [sat, addDays(sat, 2), `Sábado ${ddmm(sat)} e domingo ${ddmm(addDays(sat, 1))}`] }
  const a = new Date(t.getFullYear(), t.getMonth(), 1); return [a, new Date(t.getFullYear(), t.getMonth() + 1, 1), `${MESES[t.getMonth()]} de ${t.getFullYear()}`]
}

export function Vendas({ state }: { state: State }) {
  const [period, setPeriod] = useState<Period>('hoje'); const [showAll, setShowAll] = useState(false)
  const now = new Date(); const [from, to, title] = range(period, now)
  const sales = state.sales.filter(s => s.at >= +from && s.at < +to)
  const total = sumTotal(sales)
  const expenses = state.expenses.filter(e => e.at >= +from && e.at < +to); const spent = sumExpenses(expenses)
  const sessions = state.sessions.filter(x => x.start >= +from && x.start < +to); const worked = workedMs(sessions, +from, +to)
  const perHour = (value: number, ms: number) => (ms >= 60000 ? brl(Math.round((value * 3600000) / ms)) + ' por hora' : null)
  // Por local: quanto tempo ficou e quanto vendeu em cada um, para comparar o movimento.
  // Locais já excluídos continuam na conta, com o nome que tinham na época.
  const names = new Map<string | undefined, string>([[undefined, 'Sem local']])
  for (const x of [...sales, ...sessions]) if (x.placeId) names.set(x.placeId, x.place)
  for (const p of placesOf(state)) names.set(p.id, p.name)
  const byPlace = [...names].map(([id, name]) => ({ id, name })).map(p => {
    const list = sales.filter(s => s.placeId === p.id)
    return { ...p, value: sumTotal(list), n: list.length, ms: workedMs(sessions.filter(x => x.placeId === p.id), +from, +to) }
  }).filter(p => p.n > 0 || p.ms > 0).sort((a, b) => b.value - a.value)
  const buckets = period === 'hoje' ? hourBuckets(sales)
    : [...new Set(period === 'fds' ? [dayKey(from), dayKey(addDays(from, 1))] : sales.map(s => dayKey(s.at)))].map(k => ({ label: k.slice(8) + '/' + k.slice(5, 7), value: sumTotal(sales.filter(s => dayKey(s.at) === k)) }))
  const byPay = PAYMENTS.map(p => ({ ...p, value: sumTotal(sales.filter(s => s.payment === p.id)) }))
  const top = Object.values(sales.flatMap(s => s.items).reduce<Record<string, { name: string; id?: string; qty: number; value: number }>>((m, i) => {
    const k = i.productId ?? i.name; m[k] ??= { name: i.name, id: i.productId, qty: 0, value: 0 }; m[k].qty += i.qty; m[k].value += i.qty * i.price; return m
  }, {})).sort((a, b) => b.value - a.value)
  const C = 2 * Math.PI * 48; let off = 0

  return (
    <div className="page">
      <div className="col" style={{ gap: 2 }}><h1>Vendas</h1><span className="mut" style={{ fontSize: 14 }}>{title}</span></div>
      <div className="seg" role="group" aria-label="Período">
        {([['hoje', 'Hoje'], ['fds', 'Fim de semana'], ['mes', 'Mês']] as [Period, string][]).map(([id, l]) => <button key={id} type="button" aria-pressed={period === id} onClick={() => setPeriod(id)}>{l}</button>)}
      </div>
      <div className="hero" style={{ gap: 14 }}>
        <span className="big num">{brl(total)}</span>
        <span className="sub">{sales.length} {sales.length === 1 ? 'venda' : 'vendas'} · {sumItems(sales)} peças{sales.length > 0 && ` · média ${brl(Math.round(total / sales.length))}`}</span>
        {total > 0 && <Bars data={buckets} height={66} values />}
      </div>
      {(spent > 0 || worked > 0) && (
        <div className="card col" style={{ gap: 10 }}>
          <div className="row between"><span className="lbl">Saldo</span><span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 22, color: total - spent < 0 ? 'var(--alerta)' : 'var(--tinta)' }}>{brl(total - spent)}</span></div>
          <div className="row between num" style={{ fontSize: 14 }}><span className="mut">Vendido</span><span style={{ fontWeight: 600 }}>{brl(total)}</span></div>
          <div className="row between num" style={{ fontSize: 14 }}><span className="mut">Despesas</span><span style={{ fontWeight: 600, color: spent ? 'var(--alerta)' : undefined }}>− {brl(spent)}</span></div>
          {worked > 0 && <div className="row between num" style={{ fontSize: 14 }}><span className="mut">Tempo trabalhado</span><span style={{ fontWeight: 600 }}>{dur(worked)}{perHour(total - spent, worked) ? ` · ${perHour(total - spent, worked)}` : ''}</span></div>}
        </div>
      )}
      {byPlace.length > 0 && (worked > 0 || byPlace.length > 1) && (
        <div className="card col" style={{ gap: 12 }}>
          <span className="lbl">Por local</span>
          {byPlace.map(p => (
            <div key={p.id ?? 'sem'} className="col" style={{ gap: 6 }}>
              <span className="row between" style={{ fontSize: 14 }}><span className="ell" style={{ fontWeight: 600 }}>{p.name}</span><span className="num" style={{ fontWeight: 700 }}>{brl(p.value)}</span></span>
              <span className="meter"><i style={{ width: Math.round((p.value * 100) / Math.max(1, byPlace[0].value)) + '%' }} /></span>
              <span className="mut num" style={{ fontSize: 12 }}>{p.n} {p.n === 1 ? 'venda' : 'vendas'}{p.ms > 0 ? ` · ${dur(p.ms)}` : ''}{perHour(p.value, p.ms) ? ` · ${perHour(p.value, p.ms)}` : ''}</span>
            </div>
          ))}
        </div>
      )}
      {expenses.length > 0 && (
        <div className="card col" style={{ gap: 4 }}>
          <span className="lbl" style={{ marginBottom: 6 }}>Despesas</span>
          {[...expenses].reverse().map(e => <ExpenseRow key={e.id} e={e} day={period !== 'hoje' ? ddmm(e.at) : undefined} />)}
        </div>
      )}
      {sales.length === 0 ? <div className="empty mut">Nenhuma venda neste período ainda.</div> : (<>
        <div className="card row" style={{ gap: 16 }}>
          <span style={{ position: 'relative', display: 'flex' }}>
            <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
              {byPay.filter(p => p.value > 0).map(p => { const L = (C * p.value) / total; const el = <circle key={p.id} cx="60" cy="60" r="48" fill="none" stroke={COLORS[p.id]} strokeWidth="18" strokeDasharray={`${Math.max(0, L - 3)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" />; off += L; return el })}
            </svg>
            <span className="col" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}><span className="mut" style={{ fontSize: 11 }}>recebido</span><span className="num" style={{ fontSize: 15, fontWeight: 800 }}>{brlShort(total)}</span></span>
          </span>
          <div className="col grow" style={{ gap: 12 }}>
            {byPay.map(p => <div key={p.id} className="legend"><i style={{ background: COLORS[p.id] }} /><span className="col grow"><span style={{ fontWeight: 600 }}>{p.label}</span><span className="num mut" style={{ fontSize: 12 }}>{total ? Math.round((p.value * 100) / total) : 0}%</span></span><span className="num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{brl(p.value)}</span></div>)}
          </div>
        </div>
        <div className="card col" style={{ gap: 12 }}>
          <span className="lbl">Mais vendidos</span>
          {top.slice(0, 5).map(t => (
            <div key={t.id ?? t.name} className="row" style={{ gap: 12 }}>
              <Photo p={state.products.find(p => p.id === t.id) ?? { name: t.name }} h={44} w={44} r={12} />
              <span className="col grow" style={{ gap: 6 }}>
                <span className="row between" style={{ fontSize: 14 }}><span className="ell" style={{ fontWeight: 600 }}>{t.name}</span><span className="num" style={{ fontWeight: 700 }}>{brl(t.value)}</span></span>
                <span className="row" style={{ gap: 8 }}><span className="meter grow"><i style={{ width: Math.round((t.value * 100) / top[0].value) + '%' }} /></span><span className="num mut" style={{ fontSize: 12 }}>{t.qty} un.</span></span>
              </span>
            </div>
          ))}
        </div>
        <div className="card col" style={{ gap: 4 }}>
          <span className="lbl" style={{ marginBottom: 6 }}>Venda a venda</span>
          {[...sales].reverse().slice(0, showAll ? undefined : 5).map(s => <SaleRow key={s.id} s={s} withDay={period !== 'hoje'} />)}
          {sales.length > 5 && !showAll && <button type="button" className="link" onClick={() => setShowAll(true)}>Ver as {sales.length} vendas</button>}
        </div>
      </>)}
    </div>
  )
}

function SaleRow({ s, withDay }: { s: Sale; withDay: boolean }) {
  return (
    <div className="row" style={{ gap: 10, minHeight: 48 }}>
      <span className="col grow" style={{ gap: 2 }}>
        <span className="ell" style={{ fontSize: 14, fontWeight: 600 }}>{s.items.map(i => `${i.qty}× ${i.name}`).join(', ')}</span>
        <span className="mut num" style={{ fontSize: 12 }}>{withDay ? ddmm(s.at) + ' · ' : ''}{hhmm(s.at)} · {PAYMENTS.find(p => p.id === s.payment)!.label}</span>
      </span>
      <span className="num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{brl(s.total)}</span>
      <button type="button" className="round soft" aria-label={`Desfazer venda de ${brl(s.total)}`} onClick={() => confirm(`Desfazer a venda de ${brl(s.total)}? As peças voltam para o estoque.`) && undoSale(s.id)}><Icon name="undo" size={18} /></button>
    </div>
  )
}
