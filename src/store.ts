import { useSyncExternalStore } from 'react'
import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore'
import { db } from './cloud'
import { dayKey, fairOf, planOf, setPlaces } from './format'

// Camada de dados. Sem conta, grava no próprio aparelho (localStorage).
// Com conta, cada usuário tem suas coleções no Firestore: users/{uid}/products, sales e moves.
export type Payment = 'pix' | 'dinheiro' | 'cartao'
export const PAYMENTS: { id: Payment; label: string }[] = [
  { id: 'pix', label: 'Pix' }, { id: 'dinheiro', label: 'Dinheiro' }, { id: 'cartao', label: 'Cartão' },
]
// Artes (variações): cada arte é um produto com estoque e foto próprios. `group` é o nome do produto que elas dividem
// (ex.: "Azulejo") e `art` o nome da arte; `name` guarda o nome completo ("Azulejo · Peixe"). Preço e custo valem para o grupo todo.
export interface Product { id: string; name: string; group?: string; art?: string; price: number; cost?: number; stock: number; full: number; photo?: string; archived?: boolean; createdAt: number }
export interface SaleItem { productId?: string; name: string; price: number; qty: number }
export interface Sale { id: string; n: number; at: number; items: SaleItem[]; total: number; payment: Payment; received?: number; place: string; placeId?: string }
/** Lugar de venda. dow = dia fixo da semana (0 domingo … 6 sábado), se tiver. */
export interface Place { id: string; name: string; area: string; lat: number; lng: number; dow?: number; createdAt: number }
export interface Move { id: string; productId: string; at: number; delta: number; reason: 'venda' | 'entrada' | 'ajuste' | 'estorno' }
/** Dia marcado na agenda. id = data (AAAA-MM-DD); placeIds = locais do dia, na ordem; current = onde a pessoa está agora. */
export interface Day { id: string; placeIds: string[]; current?: string }
/** Período de trabalho num local: do "Começar" ao "Parar". Sem `end`, o contador está rodando. */
export interface Session { id: string; placeId?: string; place: string; start: number; end?: number }
/** Despesa do dia (almoço, transporte…), em centavos. */
export interface Expense { id: string; at: number; label: string; amount: number; placeId?: string }
export interface State { products: Product[]; sales: Sale[]; moves: Move[]; places: Place[]; days: Day[]; sessions: Session[]; expenses: Expense[] }
const EMPTY: State = { products: [], sales: [], moves: [], places: [], days: [], sessions: [], expenses: [] }
// Lugares iniciais, com posição aproximada; dá para ajustar na aba Mapa.
const DEFAULT_PLACES: Place[] = [
  { id: 'glicerio', name: 'General Glicério', area: 'Laranjeiras', lat: -22.9372, lng: -43.1893, dow: 6, createdAt: 1 },
  { id: 'gloria', name: 'Glória', area: 'Glória', lat: -22.9203, lng: -43.1762, dow: 0, createdAt: 2 },
]
/** Lugares em uso: os cadastrados ou, enquanto ninguém mexeu, os iniciais. */
export const placesOf = (s: State) => (s.places.length ? s.places : DEFAULT_PLACES)

const KEY = 'giro:v1'
const LOW = 2
export const isLow = (p: Product) => p.stock <= LOW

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

export function saveProduct(input: { id?: string; name: string; group?: string; art?: string; price: number; cost?: number; stock: number; photo?: string }): string {
  const now = Date.now()
  const old = input.id ? state.products.find(p => p.id === input.id) : undefined
  // Nome, preço e custo do produto valem para todas as artes dele.
  const oldGroup = old?.group ?? input.group
  const shared = (list: Product[], selfId: string) => !input.group ? list : list.map(p =>
    p.id !== selfId && p.group === oldGroup && (p.group !== input.group || p.price !== input.price || p.cost !== input.cost)
      ? { ...p, group: input.group, name: artName(input.group!, p.art), price: input.price, cost: input.cost } : p)
  if (old) {
    const delta = input.stock - old.stock
    const moves = delta ? [...state.moves, { id: uid(), productId: old.id, at: now, delta, reason: (delta > 0 ? 'entrada' : 'ajuste') as Move['reason'] }] : state.moves
    const full = delta > 0 ? input.stock : Math.max(old.full, input.stock)
    commit({ ...state, moves, products: shared(state.products.map(p => p.id === old.id ? { ...p, ...input, id: old.id, full } : p), old.id) })
    return old.id
  }
  const id = uid()
  const p: Product = { id, name: input.name, group: input.group, art: input.art, price: input.price, cost: input.cost, stock: input.stock, full: input.stock, photo: input.photo, createdAt: now }
  const moves = input.stock ? [...state.moves, { id: uid(), productId: id, at: now, delta: input.stock, reason: 'entrada' as const }] : state.moves
  commit({ ...state, products: shared([...state.products, p], id), moves })
  return id
}
export function archiveProduct(id: string) {
  commit({ ...state, products: state.products.map(p => p.id === id ? { ...p, archived: true } : p) })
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
export function registerSale(items: SaleItem[], payment: Payment, received?: number): Sale {
  const now = Date.now()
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
  commit({ ...state, products, moves, sales: [...state.sales, sale], sessions: runningOf(state, now) ? state.sessions : opened(now) })
  return sale
}
export function undoSale(id: string) {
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
const putDay = (day: Day) => commit({ ...state, days: [...state.days.filter(d => d.id !== day.id), day] })
/** Marca os locais de um dia (lista vazia = sem feira nesse dia). */
export function setDay(date: Date | number, placeIds: string[]) {
  const id = dayKey(date); const old = state.days.find(d => d.id === id)
  putDay({ id, placeIds, current: old?.current && placeIds.includes(old.current) ? old.current : undefined })
}
/** Desfaz a marcação: o dia volta a seguir o dia fixo da semana, se houver. */
export function clearDay(date: Date | number) {
  commit({ ...state, days: state.days.filter(d => d.id !== dayKey(date)) })
}
/** Mudou de local hoje: as próximas vendas caem no novo local; as anteriores ficam onde foram feitas. */
export function moveTo(placeId: string) {
  const now = Date.now(); const ids = planOf(now).places.map(p => p.id)
  const day: Day = { id: dayKey(now), placeIds: ids.includes(placeId) ? ids : [...ids, placeId], current: placeId }
  // Saiu do local: o contador de lá para. No novo local, é só tocar em Começar (ou vender).
  const run = runningOf(state, now)
  const sessions = run && run.placeId !== placeId ? closed(now) : state.sessions
  commit({ ...state, days: [...state.days.filter(d => d.id !== day.id), day], sessions })
}

// ----- contador de tempo -----
const endOfDay = (t: number) => { const x = new Date(t); x.setHours(23, 59, 59, 999); return +x }
/** Fim de um período: o registrado, agora (se está rodando hoje) ou o fim do dia em que começou (se ficou esquecido). */
export const endOf = (x: Session, now: number) => x.end ?? (dayKey(x.start) === dayKey(now) ? now : endOfDay(x.start))
/** O período em andamento, se houver (só vale o que começou hoje). */
export const runningOf = (s: State, now = Date.now()) => s.sessions.find(x => x.end == null && dayKey(x.start) === dayKey(now))
const closed = (now: number) => state.sessions.map(x => (x.end == null ? { ...x, end: endOf(x, now) } : x))
const opened = (now: number): Session[] => { const f = fairOf(now); return [...closed(now), { id: uid(), placeId: f?.id, place: f?.place ?? 'Sem local', start: now }] }
export function startTimer() { const now = Date.now(); if (!runningOf(state, now)) commit({ ...state, sessions: opened(now) }) }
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
  ex.forEach(([name, price, cost, stock]) => saveProduct({ name, price, cost, stock }))
}

// Consultas
export const soldQty = (sales: Sale[], productId: string) => sales.reduce((s, x) => s + x.items.filter(i => i.productId === productId).reduce((a, i) => a + i.qty, 0), 0)
export const sumTotal = (sales: Sale[]) => sales.reduce((s, x) => s + x.total, 0)
export const sumItems = (sales: Sale[]) => sales.reduce((s, x) => s + x.items.reduce((a, i) => a + i.qty, 0), 0)
