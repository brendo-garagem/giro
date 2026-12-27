import { useSyncExternalStore } from 'react'
import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore'
import { db } from './cloud'
import { addDays, dayKey, fairOf, planOf, setPlaces, type Stop } from './format'

// Camada de dados. Sem conta, grava no próprio aparelho (localStorage).
// Com conta, cada usuário tem suas coleções no Firestore: users/{uid}/products, sales e moves.
export type Payment = 'pix' | 'dinheiro' | 'cartao'
export const PAYMENTS: { id: Payment; label: string }[] = [
  { id: 'pix', label: 'Pix' }, { id: 'dinheiro', label: 'Dinheiro' }, { id: 'cartao', label: 'Cartão' },
]
// Artes (variações): cada arte é um produto com estoque e foto próprios. `group` é o nome do produto que elas dividem
// (ex.: "Azulejo") e `art` o nome da arte; `name` guarda o nome completo ("Azulejo · Peixe"). Preço e custo valem para o grupo todo.
/** `max`: quantidade máxima do produto inteiro, a mesma em todas as variações, que a dividem. `full` fica só para as versões até a 0.1.9. */
export interface Product { id: string; name: string; group?: string; art?: string; price: number; cost?: number; stock: number; max?: number; full: number; photo?: string; archived?: boolean; createdAt: number }
/** `cost`: custo da peça no momento da venda, para o lucro antigo não mudar quando o custo mudar. */
export interface SaleItem { productId?: string; name: string; price: number; cost?: number; qty: number }
export interface Sale { id: string; n: number; at: number; items: SaleItem[]; total: number; payment: Payment; received?: number; place: string; placeId?: string }
/** Lugar de venda. dow = dia fixo da semana (0 domingo … 6 sábado), se tiver. */
export interface Place { id: string; name: string; area: string; lat: number; lng: number; dow?: number; createdAt: number }
export interface Move { id: string; productId: string; at: number; delta: number; reason: 'venda' | 'entrada' | 'ajuste' | 'estorno' }
/** Dia marcado na agenda. id = data (AAAA-MM-DD); stops = roteiro, em ordem; placeIds = locais dele (versões antigas só leem isso);
 *  current = onde a pessoa está agora, desde movedAt. */
export interface Day { id: string; placeIds: string[]; stops?: Stop[]; current?: string; movedAt?: number }
/** Período de trabalho num local: do "Começar" ao "Parar". Sem `end`, o contador está rodando. */
export interface Session { id: string; placeId?: string; place: string; start: number; end?: number }
/** Despesa do dia (almoço, transporte…), em centavos. */
export interface Expense { id: string; at: number; label: string; amount: number; placeId?: string }
export interface State { products: Product[]; sales: Sale[]; moves: Move[]; places: Place[]; days: Day[]; sessions: Session[]; expenses: Expense[] }
const EMPTY: State = { products: [], sales: [], moves: [], places: [], days: [], sessions: [], expenses: [] }
/** Lugares cadastrados pela pessoa. A conta começa sem nenhum. */
export const placesOf = (s: State) => s.places

const KEY = 'giro:v1'
const LOW = 2
export const isLow = (p: Pick<Product, 'stock'>) => p.stock <= LOW

let state: State = load()
const listeners = new Set<() => void>()

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...EMPTY, ...JSON.parse(raw) }
  } catch { /* começa vazio */ }
  return EMPTY
}
const COLS = ['products', 'sales', 'moves', 'places', 'days', 'sessions', 'expenses'] as const
type Row = { id: string }
const ORDER = { products: (x: Product) => x.createdAt, sales: (x: Sale) => x.at, moves: (x: Move) => x.at, places: (x: Place) => x.createdAt, days: (x: Day) => +new Date(x.id), sessions: (x: Session) => x.start, expenses: (x: Expense) => x.at }
let user: string | null = null
let unsubs: (() => void)[] = []
const emit = () => { setPlaces(placesOf(state), state.days); listeners.forEach(l => l()) }
setPlaces(placesOf(state), state.days)

function commit(next: State) {
  const prev = state
  state = next
  if (user) push(user, prev, next)
  else {
    try { localStorage.setItem(KEY, JSON.stringify(state)) }
    catch { alert('O aparelho ficou sem espaço para salvar. Remova algumas fotos de produtos.') }
  }
  emit()
}

/** Envia só o que mudou. Sem internet, o Firestore guarda na fila e envia depois. */
function push(u: string, prev: State, next: State) {
  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = []
  for (const c of COLS) {
    const before = new Map((prev[c] as Row[]).map(x => [x.id, x]))
    for (const x of next[c] as Row[]) { if (before.get(x.id) !== x) ops.push(b => b.set(doc(db!, 'users', u, c, x.id), x)); before.delete(x.id) }
    for (const id of before.keys()) ops.push(b => b.delete(doc(db!, 'users', u, c, id)))
  }
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(db!); ops.slice(i, i + 400).forEach(op => op(b))
    b.commit().catch(() => alert('Não foi possível salvar na nuvem. Confira se você ainda está logado.'))
  }
}

/** Liga (ou desliga, com null) a sincronização da conta. */
export function connectCloud(userId: string | null) {
  unsubs.forEach(u => u()); unsubs = []
  user = userId
  if (!userId || !db) { state = load(); emit(); return }
  const local = load()
  state = EMPTY; emit()
  let checked = false
  for (const c of COLS) {
    unsubs.push(onSnapshot(collection(db, 'users', userId, c), { includeMetadataChanges: true }, snap => {
      const rows = snap.docs.map(d => d.data() as never).sort((a, b) => (ORDER[c] as (x: never) => number)(a) - (ORDER[c] as (x: never) => number)(b))
      state = { ...state, [c]: rows }; emit()
      // Primeira vez nesta conta: leva para a nuvem o que já estava guardado no aparelho.
      if (c === 'products' && !checked && !snap.metadata.fromCache) {
        checked = true
        if (snap.empty && state.sales.length === 0 && local.products.length > 0) {
          push(userId, EMPTY, local)
          localStorage.setItem(KEY + ':enviado', localStorage.getItem(KEY) ?? ''); localStorage.removeItem(KEY)
        }
      }
    }))
  }
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function useStore(): State {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb) }, () => state)
}
export const getState = () => state

export const artName = (group: string, art?: string) => (art ? `${group} · ${art}` : group)
/** As artes do mesmo produto, na ordem em que foram cadastradas. */
export const artsOf = (s: State, group?: string) => (group ? s.products.filter(p => p.group === group && !p.archived) : [])

/** Quantas peças ainda cabem no máximo do produto, somando todas as variações. Sem máximo, não há limite. */
export function roomFor(s: State, p: Product): number | undefined {
  if (!p.max) return undefined
  const arts = p.group ? artsOf(s, p.group) : [p]
  return Math.max(0, p.max - arts.reduce((n, a) => n + a.stock, 0))
}
/** Uma variação na tela de cadastro. Produto sem variações tem uma linha só, sem nome. */
export interface Variation { id?: string; art?: string; stock: number; photo?: string }
/** Grava o produto inteiro: nome, preço e custo valem para todas as variações; as que saíram da lista são arquivadas. */
export function saveProduct(input: { name: string; price: number; cost?: number; max?: number; rows: Variation[]; removed?: string[] }) {
  const now = Date.now(); const moves = [...state.moves]
  const grouped = input.rows.length > 1 || !!input.rows[0]?.art
  let products = state.products.map(p => (input.removed?.includes(p.id) ? { ...p, archived: true } : p))
  input.rows.forEach((r, i) => {
    const shared = { name: grouped ? artName(input.name, r.art) : input.name, group: grouped ? input.name : undefined, art: grouped ? r.art : undefined, price: input.price, cost: input.cost, max: input.max, stock: r.stock, photo: r.photo }
    const old = r.id ? state.products.find(p => p.id === r.id) : undefined
    const id = old?.id ?? uid(); const delta = r.stock - (old?.stock ?? 0)
    if (delta) moves.push({ id: uid(), productId: id, at: now, delta, reason: delta > 0 ? 'entrada' : 'ajuste' })
    if (old) products = products.map(p => (p.id === id ? { ...p, ...shared, full: delta > 0 ? r.stock : Math.max(old.full, r.stock) } : p))
    else products = [...products, { id, ...shared, full: r.stock, createdAt: now + i }]
  })
  commit({ ...state, products, moves })
}
export function archiveProducts(ids: string[]) {
  commit({ ...state, products: state.products.map(p => ids.includes(p.id) ? { ...p, archived: true } : p) })
}
export function addStock(id: string, qty: number) {
  const p = state.products.find(x => x.id === id); if (!p || !qty) return
  const stock = Math.max(0, p.stock + qty)
  commit({
    ...state,
    products: state.products.map(x => x.id === id ? { ...x, stock, full: qty > 0 ? stock : x.full } : x),
    moves: [...state.moves, { id: uid(), productId: id, at: Date.now(), delta: stock - p.stock, reason: qty > 0 ? 'entrada' : 'ajuste' }],
  })
}
const withCost = (items: SaleItem[]) => items.map(i => (i.cost == null ? { ...i, cost: state.products.find(p => p.id === i.productId)?.cost } : i))
export function registerSale(items: SaleItem[], payment: Payment, received?: number): Sale {
  const now = Date.now()
  items = withCost(items)
  const total = items.reduce((s, i) => s + i.price * i.qty, 0)
  const sale: Sale = { id: uid(), n: Math.max(0, ...state.sales.map(s => s.n)) + 1, at: now, items, total, payment, received, place: fairOf(now)?.place ?? 'Fora da feira', placeId: fairOf(now)?.id }
  const moves = [...state.moves]
  const products = state.products.map(p => {
    const qty = items.filter(i => i.productId === p.id).reduce((s, i) => s + i.qty, 0)
    if (!qty) return p
    moves.push({ id: uid(), productId: p.id, at: now, delta: -qty, reason: 'venda' })
    return { ...p, stock: Math.max(0, p.stock - qty) }
  })
  // Vendeu com o contador parado: ele começa sozinho, para o tempo no local não ficar de fora.
  commit({ ...state, products, moves, days: pinned(now), sales: [...state.sales, sale], sessions: runningOf(state, now) ? state.sessions : opened(now) })
  return sale
}
/** Corrige uma venda: a diferença de peças volta para o estoque ou sai dele. Data, número e local continuam os mesmos. */
export function editSale(id: string, items: SaleItem[], payment: Payment) {
  const sale = state.sales.find(s => s.id === id); if (!sale) return
  items = withCost(items)
  const now = Date.now(); const moves = [...state.moves]
  const count = (list: SaleItem[], pid: string) => list.filter(i => i.productId === pid).reduce((s, i) => s + i.qty, 0)
  const products = state.products.map(p => {
    const stock = Math.max(0, p.stock + count(sale.items, p.id) - count(items, p.id))
    if (stock === p.stock) return p
    moves.push({ id: uid(), productId: p.id, at: now, delta: stock - p.stock, reason: 'ajuste' })
    return { ...p, stock }
  })
  const total = items.reduce((s, i) => s + i.price * i.qty, 0)
  // O valor recebido só continua valendo se ainda for dinheiro e cobrir o total novo.
  const received = payment === 'dinheiro' && sale.received != null && sale.received >= total ? sale.received : undefined
  commit({ ...state, products, moves, sales: state.sales.map(s => (s.id === id ? { ...s, items, total, payment, received } : s)) })
}
/** Exclui a venda e devolve as peças ao estoque. */
export function removeSale(id: string) {
  const sale = state.sales.find(s => s.id === id); if (!sale) return
  const now = Date.now(); const moves = [...state.moves]
  const products = state.products.map(p => {
    const qty = sale.items.filter(i => i.productId === p.id).reduce((s, i) => s + i.qty, 0)
    if (!qty) return p
    moves.push({ id: uid(), productId: p.id, at: now, delta: qty, reason: 'estorno' })
    return { ...p, stock: p.stock + qty }
  })
  commit({ ...state, products, moves, sales: state.sales.filter(s => s.id !== id) })
}
export function savePlace(input: Omit<Place, 'id' | 'createdAt'> & { id?: string }): string {
  const base = placesOf(state)
  const old = input.id ? base.find(p => p.id === input.id) : undefined
  const next: Place = { ...input, id: old?.id ?? uid(), createdAt: old?.createdAt ?? Date.now() }
  commit({ ...state, places: old ? base.map(p => (p.id === old.id ? next : p)) : [...base, next] })
  return next.id
}
const dayWith = (id: string, stops: Stop[], old?: Day): Day => {
  const placeIds = [...new Set(stops.map(x => x.placeId))], stays = !!old?.current && placeIds.includes(old.current)
  return { id, placeIds, stops, current: stays ? old!.current : undefined, movedAt: stays ? old!.movedAt : undefined }
}
/** Guarda o roteiro de um dia (vazio = sem feira) e, se pedido, repete nas próximas semanas, sem mexer em dia já programado. */
export function planDay(date: Date, stops: Stop[], weeks = 0) {
  const id = dayKey(date), extra = Array.from({ length: weeks }, (_, i) => dayKey(addDays(date, 7 * (i + 1)))).filter(k => !state.days.some(d => d.id === k))
  commit({ ...state, days: [...state.days.filter(d => d.id !== id), dayWith(id, stops, state.days.find(d => d.id === id)), ...extra.map(k => dayWith(k, stops))] })
}
export const newStop = (placeId: string, from?: string, to?: string): Stop => ({ id: uid(), placeId, from, to })
/** Desfaz a marcação: o dia volta a seguir o dia fixo da semana, se houver. */
export function clearDay(date: Date | number) {
  commit({ ...state, days: state.days.filter(d => d.id !== dayKey(date)) })
}
/** Mudou de local hoje: as próximas vendas caem no novo local; as anteriores ficam onde foram feitas. */
export function moveTo(placeId: string) {
  const now = Date.now(); const stops: Stop[] = planOf(now).stops.map(({ place: _p, ...x }) => x)
  const day: Day = { ...dayWith(dayKey(now), stops.some(x => x.placeId === placeId) ? stops : [...stops, newStop(placeId)]), current: placeId, movedAt: now }
  // Saiu do local: o contador de lá para. No novo local, é só tocar em Começar (ou vender).
  const run = runningOf(state, now)
  const sessions = run && run.placeId !== placeId ? closed(now) : state.sessions
  commit({ ...state, days: [...state.days.filter(d => d.id !== day.id), day], sessions })
}

/** Vai ficar mais tempo onde está: o aviso de mudança só volta na próxima parada. */
export function stayHere() {
  const now = Date.now(), current = planOf(now).currentId, id = dayKey(now)
  commit({ ...state, days: state.days.map(d => (d.id === id ? { ...d, current, movedAt: now } : d)) })
}
/** Começou a trabalhar num dia com horários: fixa o local, para ele só mudar quando a pessoa confirmar. */
function pinned(now: number): Day[] {
  const plan = planOf(now), id = dayKey(now), day = state.days.find(d => d.id === id)
  if (!day || day.current || !plan.currentId || !plan.stops.some(x => x.from)) return state.days
  return state.days.map(d => (d === day ? { ...d, current: plan.currentId, movedAt: now } : d))
}

// ----- contador de tempo -----
const endOfDay = (t: number) => { const x = new Date(t); x.setHours(23, 59, 59, 999); return +x }
/** Fim de um período: o registrado, agora (se está rodando hoje) ou o fim do dia em que começou (se ficou esquecido). */
export const endOf = (x: Session, now: number) => x.end ?? (dayKey(x.start) === dayKey(now) ? now : endOfDay(x.start))
/** O período em andamento, se houver (só vale o que começou hoje). */
export const runningOf = (s: State, now = Date.now()) => s.sessions.find(x => x.end == null && dayKey(x.start) === dayKey(now))
const closed = (now: number) => state.sessions.map(x => (x.end == null ? { ...x, end: endOf(x, now) } : x))
const opened = (now: number): Session[] => { const f = fairOf(now); return [...closed(now), { id: uid(), placeId: f?.id, place: f?.place ?? 'Sem local', start: now }] }
export function startTimer() { const now = Date.now(); if (!runningOf(state, now)) commit({ ...state, days: pinned(now), sessions: opened(now) }) }
export function stopTimer() { commit({ ...state, sessions: closed(Date.now()) }) }
/** Tempo trabalhado dentro de um intervalo, em milissegundos. */
export const workedMs = (sessions: Session[], from: number, to: number, now = Date.now()) =>
  sessions.reduce((s, x) => s + Math.max(0, Math.min(endOf(x, now), to) - Math.max(x.start, from)), 0)

// ----- despesas -----
export function addExpense(label: string, amount: number) {
  const now = Date.now()
  commit({ ...state, expenses: [...state.expenses, { id: uid(), at: now, label, amount, placeId: fairOf(now)?.id }] })
}
export function removeExpense(id: string) { commit({ ...state, expenses: state.expenses.filter(e => e.id !== id) }) }
export const sumExpenses = (list: Expense[]) => list.reduce((s, e) => s + e.amount, 0)
export function removePlace(id: string) {
  commit({ ...state, places: placesOf(state).filter(p => p.id !== id) })
}
export function loadExamples() {
  const ex: [string, number, number, number][] = [
    ['Chaveiro Coração Clássico', 1500, 600, 8], ['Ímã Coração Junino', 1200, 400, 10], ['Azulejo Riso é reza', 4500, 1800, 3],
    ['Brinco Azulejinho', 2500, 900, 6], ['Chaveiro Casa Mundi', 1800, 700, 1], ['Azulejo Molotov', 4500, 1800, 2],
  ]
  ex.forEach(([name, price, cost, stock]) => saveProduct({ name, price, cost, rows: [{ stock }] }))
}

// Consultas
export const soldQty = (sales: Sale[], productId: string) => sales.reduce((s, x) => s + x.items.filter(i => i.productId === productId).reduce((a, i) => a + i.qty, 0), 0)
export const sumTotal = (sales: Sale[]) => sales.reduce((s, x) => s + x.total, 0)
export const sumItems = (sales: Sale[]) => sales.reduce((s, x) => s + x.items.reduce((a, i) => a + i.qty, 0), 0)
