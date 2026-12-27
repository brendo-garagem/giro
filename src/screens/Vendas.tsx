import { useState, type ReactNode } from 'react'
import { Icon } from '../icons'
import { Photo } from '../ui'
import { PAYMENTS, placesOf, sumExpenses, sumItems, sumTotal, workedMs, type Payment, type Sale, type State } from '../store'
import { AcoesVenda } from './AcoesVenda'
import { Colunas, type Coluna } from './Colunas'
import { ExpenseRow } from './Dia'
import { addDays, brl, dayKey, ddmm, dow3, dur, hhmm, MESES } from '../format'
import { periodOf, step, type Kind } from '../periodo'
import { HALF } from '../lugares'

const PAY_COLOR: Record<Payment, string> = { pix: 'var(--cob)', dinheiro: 'var(--gema)', cartao: 'var(--tinta)' }
const KINDS: [Kind, string][] = [['dia', 'Dia'], ['fds', 'Fim de semana'], ['mes', 'Mês'], ['ano', 'Ano']]
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`
const share = (v: number, all: number) => (all > 0 ? Math.round((v * 100) / all) : 0)

/** Tudo que a tela mostra sobre um trecho de tempo; usado no período aberto e no anterior, para comparar. */
function measure(state: State, from: number, to: number) {
  const inside = (t: number) => t >= from && t < to
  const sales = state.sales.filter(s => inside(s.at)), expenses = state.expenses.filter(e => inside(e.at))
  const costs = new Map(state.products.map(p => [p.id, p.cost]))
  const costOf = (i: Sale['items'][number]) => i.cost ?? (i.productId ? costs.get(i.productId) : undefined)
  let cost = 0, noCost = 0
  for (const i of sales.flatMap(s => s.items)) { const c = costOf(i); if (c) cost += c * i.qty; else noCost += i.qty }
  const total = sumTotal(sales), spent = sumExpenses(expenses), ms = workedMs(state.sessions, from, to)
  return { sales, expenses, costOf, total, cost, noCost, spent, ms, profit: total - cost - spent, n: sales.length, pieces: sumItems(sales), ticket: sales.length ? Math.round(total / sales.length) : 0, perHour: ms >= HALF ? Math.round((total * 3600000) / ms) : 0 }
}

export function Vendas({ state }: { state: State }) {
  const [kind, setKind] = useState<Kind>('dia'); const [anchor, setAnchor] = useState<Date | null>(null); const [showAll, setShowAll] = useState(false)
  const now = new Date(), p = periodOf(kind, anchor ?? now, now)
  const m = measure(state, +p.from, +p.to), before = measure(state, +p.prevFrom, +p.prevTo)
  const latest = +step(kind, p.from, 1) > +now
  const open = (k: Kind, at: Date | null) => { setKind(k); setAnchor(at); setShowAll(false) }

  return (
    <div className="page fin">
      <div className="row between" style={{ flexWrap: 'wrap' }}>
        <h1>Finanças</h1>
        <div className="seg auto" role="group" aria-label="Período">{KINDS.map(([id, l]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => open(id, anchor)}>{l}</button>)}</div>
      </div>
      <div className="row between">
        <button type="button" className="round white" aria-label="Período anterior" onClick={() => open(kind, step(kind, p.from, -1))}><Icon name="back" size={20} /></button>
        <span className="col" style={{ alignItems: 'center' }}><h2 style={{ fontSize: 20 }} aria-live="polite">{p.title}</h2>{!latest && <button type="button" className="link" style={{ fontSize: 13 }} onClick={() => open(kind, null)}>{kind === 'dia' ? 'Voltar para hoje' : 'Voltar para o mais recente'}</button>}</span>
        <button type="button" className="round white" aria-label="Próximo período" disabled={latest} onClick={() => open(kind, step(kind, p.from, 1))}><span style={{ display: 'flex', transform: 'scaleX(-1)' }}><Icon name="back" size={20} /></span></button>
      </div>

      <div className="dash-grid">
        <section className="hero s8" aria-label="Vendido">
          <span className="sub">Vendido</span>
          <span className="row" style={{ flexWrap: 'wrap', gap: '8px 12px' }}><span className="big num">{brl(m.total)}</span><Delta now={m.total} before={before.total} chip /></span>
          {before.total > 0 && <span className="sub">{p.prevLabel[0].toUpperCase() + p.prevLabel.slice(1)}: {brl(before.total)}</span>}
          {m.total > 0 ? <Colunas dark height={150} groups={mainChart(m.sales, kind, p.from, open)} /> : <span className="sub" style={{ padding: '30px 0' }}>Nenhuma venda neste período.</span>}
        </section>
        <Lucro m={m} />

        <div className="kpis s12">
          <Kpi label="Vendas" value={m.n.toLocaleString('pt-BR')} now={m.n} before={before.n} />
          <Kpi label="Média por venda" value={brl(m.ticket)} now={m.ticket} before={before.ticket} />
          <Kpi label="Peças vendidas" value={m.pieces.toLocaleString('pt-BR')} now={m.pieces} before={before.pieces} />
          {m.perHour > 0 && <Kpi label="Vendido por hora" value={brl(m.perHour)} now={m.perHour} before={before.perHour} hint={`${dur(m.ms)} de trabalho`} />}
        </div>

        {m.n > 0 && (<>
          <TopProdutos state={state} m={m} />
          <Locais state={state} m={m} from={+p.from} to={+p.to} />
          {kind !== 'dia' && <Card title="Melhores horários" hint={bestHour(m.sales)} className="s7"><Colunas height={120} groups={[{ cols: hourCols(m.sales) }]} /></Card>}
          <Pagamentos m={m} wide={kind === 'dia'} />
        </>)}

        {m.n > 0 && (
          <Card title="Venda a venda" className={m.expenses.length ? 's7' : 's12'}>
            <div className="col">
              {[...m.sales].reverse().slice(0, showAll ? undefined : 6).map(s => <SaleRow key={s.id} s={s} state={state} withDay={kind !== 'dia'} />)}
              {m.n > 6 && !showAll && <button type="button" className="link" onClick={() => setShowAll(true)}>Ver as {m.n} vendas</button>}
            </div>
          </Card>
        )}
        {m.expenses.length > 0 && <Card title="Despesas" hint={brl(m.spent)} className={m.n ? 's5' : 's12'}>
          {kind === 'dia' || kind === 'fds' ? <div className="col">{[...m.expenses].reverse().map(e => <ExpenseRow key={e.id} e={e} day={kind === 'fds' ? ddmm(e.at) : undefined} />)}</div> : <TiposDespesa m={m} />}
        </Card>}
      </div>
    </div>
  )
}

// ----- gráficos -----
const sumCol = (list: Sale[], c: Omit<Coluna, 'value' | 'note'>): Coluna => ({ ...c, value: sumTotal(list), note: list.length ? plural(list.length, 'venda', 'vendas') : undefined })
function hourCols(sales: Sale[], span = sales): Coluna[] {
  const hours = span.map(s => new Date(s.at).getHours()), a = Math.min(8, ...hours), b = Math.max(13, ...hours)
  return Array.from({ length: b - a + 1 }, (_, i) => sumCol(sales.filter(s => new Date(s.at).getHours() === a + i), { label: `${a + i}h`, title: `${a + i}h às ${a + i + 1}h` }))
}
function bestHour(sales: Sale[]) { const c = hourCols(sales).reduce((x, y) => (y.value > x.value ? y : x)); return c.title }
/** Dia: por hora. Fim de semana: os dois dias por hora, na mesma escala. Mês: por dia. Ano: por mês. Tocar abre o detalhe. */
function mainChart(sales: Sale[], kind: Kind, from: Date, open: (k: Kind, at: Date) => void) {
  if (kind === 'dia') return [{ cols: hourCols(sales) }]
  if (kind === 'fds') return ['Sáb', 'Dom'].map((title, i) => { const list = sales.filter(s => dayKey(s.at) === dayKey(addDays(from, i))); return { title, total: sumTotal(list), cols: hourCols(list, sales) } })
  if (kind === 'mes') return [{ cols: Array.from({ length: new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate() }, (_, i) => { const d = addDays(from, i); return sumCol(sales.filter(s => dayKey(s.at) === dayKey(d)), { label: String(i + 1), title: `${dow3(d).toLowerCase()} ${ddmm(d)}`, onPick: () => open('dia', d) }) }) }]
  return [{ cols: MESES.map((name, i) => sumCol(sales.filter(s => new Date(s.at).getMonth() === i), { label: name[0], title: name, onPick: () => open('mes', new Date(from.getFullYear(), i, 1)) })) }]
}

// ----- cartões -----
type M = ReturnType<typeof measure>
function Card({ title, hint, className, children }: { title: string; hint?: string; className: string; children: ReactNode }) {
  return <section className={'card col ' + className} style={{ gap: 14 }} aria-label={title}><div className="row between" style={{ alignItems: 'baseline' }}><h2 style={{ fontSize: 18 }}>{title}</h2>{hint && <span className="mut num" style={{ fontSize: 13 }}>{hint}</span>}</div>{children}</section>
}
function Delta({ now, before, chip }: { now: number; before: number; chip?: boolean }) {
  if (before <= 0) return null
  const d = Math.round(((now - before) * 100) / before)
  return <span className={(chip ? 'delta' : 'var') + ' num' + (d < 0 ? ' down' : '')}>{d === 0 ? 'Igual' : <>{d > 0 ? '▲' : '▼'} {Math.abs(d)}%<span className="sr">{d < 0 ? ' a menos' : ' a mais'} que no período anterior</span></>}</span>
}
function Kpi({ label, value, now, before, hint }: { label: string; value: string; now: number; before: number; hint?: string }) {
  return <div className="card kpi"><span className="mut">{label}</span><strong className="num">{value}</strong><span className="row" style={{ gap: 8, minHeight: 18 }}><Delta now={now} before={before} />{hint && <span className="mut num" style={{ fontSize: 12 }}>{hint}</span>}</span></div>
}
function Lucro({ m }: { m: M }) {
  const parts = [{ label: 'Lucro', value: Math.max(0, m.profit), color: 'var(--cob)' }, { label: 'Custo das peças', value: m.cost, color: 'var(--gema)' }, { label: 'Despesas', value: m.spent, color: 'var(--tinta)' }]
  return (
    <section className="card col s4" style={{ gap: 14, justifyContent: 'space-between' }} aria-label="Lucro">
      <div className="col" style={{ gap: 4 }}><h2 style={{ fontSize: 18 }}>{m.profit < 0 ? 'Prejuízo' : 'Lucro'}</h2>
        <strong className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 36, lineHeight: 1.1, letterSpacing: '-.02em', color: m.profit < 0 ? 'var(--alerta)' : undefined }}>{brl(Math.abs(m.profit))}</strong>
        <span className="mut" style={{ fontSize: 13 }}>{m.total > 0 && m.profit >= 0 ? `De cada R$ 100 vendidos, sobram R$ ${share(m.profit, m.total)}` : 'O que sobra depois das peças e das despesas'}</span></div>
      {m.total + m.spent > 0 && <Split parts={parts} />}
      <div className="col" style={{ gap: 10 }}>
        <div className="row between num" style={{ fontSize: 14 }}><span className="mut">Vendido</span><span style={{ fontWeight: 700 }}>{brl(m.total)}</span></div>
        {parts.slice(1).map(x => <div key={x.label} className="legend"><i style={{ background: x.color }} /><span className="grow">{x.label}</span><span className="num" style={{ fontWeight: 700 }}>{x.value ? '− ' : ''}{brl(x.value)}</span></div>)}
        <div className="legend"><i style={{ background: parts[0].color }} /><span className="grow" style={{ fontWeight: 700 }}>{m.profit < 0 ? 'Prejuízo' : 'Lucro'}</span><span className="num" style={{ fontWeight: 800 }}>{brl(Math.abs(m.profit))}</span></div>
      </div>
      {m.noCost > 0 && <span className="warn">{plural(m.noCost, 'peça vendida está', 'peças vendidas estão')} sem custo cadastrado, então o lucro real é menor.</span>}
    </section>
  )
}
function Split({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  return <span className="split" aria-hidden="true">{parts.filter(x => x.value > 0).map(x => <i key={x.label} style={{ flexGrow: x.value, background: x.color }} />)}</span>
}
function TopProdutos({ state, m }: { state: State; m: M }) {
  const [by, setBy] = useState<'value' | 'profit' | 'qty'>('value')
  const rows = new Map<string, { name: string; photo?: string; qty: number; value: number; profit: number; known: boolean }>()
  for (const i of m.sales.flatMap(s => s.items)) {
    // As variações contam juntas, como na tela de Produtos.
    const prod = state.products.find(x => x.id === i.productId), key = prod?.group ? 'g:' + prod.group : i.productId ?? i.name, cost = m.costOf(i)
    const r = rows.get(key) ?? { name: prod?.group ?? prod?.name ?? i.name, qty: 0, value: 0, profit: 0, known: true }
    rows.set(key, { ...r, photo: r.photo ?? prod?.photo, qty: r.qty + i.qty, value: r.value + i.qty * i.price, profit: r.profit + i.qty * (i.price - (cost ?? 0)), known: r.known && !!cost })
  }
  const list = [...rows.values()].filter(r => by !== 'profit' || r.known).sort((a, b) => b[by] - a[by]).slice(0, 5), top = Math.max(1, list[0]?.[by] ?? 1)
  return (
    <Card title="Mais vendidos" className="s7">
      <div className="seg soft" role="group" aria-label="Ordenar por">{([['value', 'Valor'], ['profit', 'Lucro'], ['qty', 'Peças']] as const).map(([id, l]) => <button key={id} type="button" aria-pressed={by === id} onClick={() => setBy(id)}>{l}</button>)}</div>
      {list.length === 0 && <span className="mut" style={{ fontSize: 14 }}>Cadastre o custo dos produtos para ver o lucro de cada um.</span>}
      {list.map((r, i) => (
        <div key={r.name + i} className="row" style={{ gap: 12 }}>
          <Photo p={r} h={48} w={48} r={12} />
          <span className="col grow" style={{ gap: 5 }}>
            <span className="row between" style={{ fontSize: 14 }}><span className="ell" style={{ fontWeight: 600 }}>{r.name}</span><strong className="num" style={{ whiteSpace: 'nowrap' }}>{by === 'qty' ? plural(r.qty, 'peça', 'peças') : brl(r[by])}</strong></span>
            <span className="meter"><i style={{ width: Math.max(0, (r[by] * 100) / top) + '%' }} /></span>
            <span className="mut num" style={{ fontSize: 12 }}>{by === 'qty' ? brl(r.value) : plural(r.qty, 'peça', 'peças')}{by !== 'profit' && r.known ? ` · lucro ${brl(r.profit)}` : by === 'profit' ? ` · vendeu ${brl(r.value)}` : ''}</span>
          </span>
        </div>
      ))}
    </Card>
  )
}
function Locais({ state, m, from, to }: { state: State; m: M; from: number; to: number }) {
  // Locais já excluídos continuam na conta, com o nome que tinham na época.
  const names = new Map<string | undefined, string>([[undefined, 'Sem local']])
  const sessions = state.sessions.filter(x => x.start >= from && x.start < to)
  for (const x of [...m.sales, ...sessions]) if (x.placeId) names.set(x.placeId, x.place)
  for (const x of placesOf(state)) names.set(x.id, x.name)
  const list = [...names].map(([id, name]) => {
    const sales = m.sales.filter(s => s.placeId === id), ms = workedMs(sessions.filter(x => x.placeId === id), from, to), value = sumTotal(sales)
    return { id, name, value, n: sales.length, ms, perHour: ms >= HALF ? Math.round((value * 3600000) / ms) : 0 }
  }).filter(x => x.n > 0 || x.ms > 0).sort((a, b) => b.value - a.value)
  const best = list.filter(x => x.perHour).sort((a, b) => b.perHour - a.perHour)[0]
  return (
    <Card title="Por local" className="s5">
      {list.map(x => (
        <div key={x.id ?? 'sem'} className="col" style={{ gap: 6 }}>
          <span className="row between" style={{ fontSize: 14 }}><span className="ell" style={{ fontWeight: 600 }}>{x.name}</span><strong className="num" style={{ whiteSpace: 'nowrap' }}>{brl(x.value)}</strong></span>
          <span className="meter"><i style={{ width: (x.value * 100) / Math.max(1, list[0].value) + '%' }} /></span>
          <span className="mut num" style={{ fontSize: 12 }}>{plural(x.n, 'venda', 'vendas')}{x.ms >= 60000 ? ` · ${dur(x.ms)}` : ''}{x.perHour ? ` · ${brl(x.perHour)} por hora` : ''}</span>
        </div>
      ))}
      {best && list.filter(x => x.perHour).length > 1 && <span className="note"><strong>{best.name}</strong> rende mais por hora trabalhada: {brl(best.perHour)}.</span>}
    </Card>
  )
}
/** No mês e no ano, as despesas vêm somadas por tipo; uma a uma ficam no dia e no fim de semana. */
function TiposDespesa({ m }: { m: M }) {
  const types = new Map<string, { label: string; n: number; value: number }>()
  for (const e of m.expenses) { const k = e.label.trim().toLowerCase(), t = types.get(k) ?? { label: e.label, n: 0, value: 0 }; types.set(k, { ...t, n: t.n + 1, value: t.value + e.amount }) }
  const list = [...types.values()].sort((a, b) => b.value - a.value)
  return <>{list.map(t => (
    <div key={t.label} className="col" style={{ gap: 6 }}>
      <span className="row between" style={{ fontSize: 14 }}><span className="ell" style={{ fontWeight: 600 }}>{t.label}</span><strong className="num">{brl(t.value)}</strong></span>
      <span className="meter ink"><i style={{ width: (t.value * 100) / list[0].value + '%' }} /></span>
      <span className="mut num" style={{ fontSize: 12 }}>{t.n}× · {share(t.value, m.spent)}% das despesas</span>
    </div>
  ))}</>
}
function Pagamentos({ m, wide }: { m: M; wide: boolean }) {
  const parts = PAYMENTS.map(x => ({ label: x.label, id: x.id, value: sumTotal(m.sales.filter(s => s.payment === x.id)), color: PAY_COLOR[x.id] }))
  return (
    <Card title="Como pagaram" className={wide ? 's12' : 's5'}>
      <Split parts={parts} />
      <div className={wide ? 'paylist wide' : 'paylist'}>{parts.map(x => <div key={x.id} className="legend"><i style={{ background: x.color }} /><span className="grow" style={{ fontWeight: 600 }}>{x.label} <span className="mut num" style={{ fontWeight: 400 }}>{share(x.value, m.total)}%</span></span><span className="num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{brl(x.value)}</span></div>)}</div>
    </Card>
  )
}

function SaleRow({ s, state, withDay }: { s: Sale; state: State; withDay: boolean }) {
  return (
    <div className="row" style={{ gap: 10, minHeight: 52 }}>
      <span className="col grow" style={{ gap: 2 }}>
        <span className="ell" style={{ fontSize: 14, fontWeight: 600 }}>{s.items.map(i => `${i.qty}× ${i.name}`).join(', ')}</span>
        <span className="mut num" style={{ fontSize: 12 }}>{withDay ? ddmm(s.at) + ' · ' : ''}{hhmm(s.at)} · {PAYMENTS.find(p => p.id === s.payment)!.label}</span>
      </span>
      <span className="num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{brl(s.total)}</span>
      <AcoesVenda sale={s} state={state} />
    </div>
  )
}
