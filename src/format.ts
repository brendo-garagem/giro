// Dinheiro é sempre guardado em centavos (inteiro) para não errar soma.
export const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const brlShort = (c: number) => 'R$ ' + Math.round(c / 100).toLocaleString('pt-BR')

export function parseMoney(s: string): number {
  let t = s.replace(/[^\d,.]/g, '')
  // Sem vírgula, ponto seguido de três números é milhar: "1.500" são mil e quinhentos reais.
  if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.')
  const n = parseFloat(t)
  return isNaN(n) ? 0 : Math.round(n * 100)
}
export const moneyInput = (c?: number) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','))

export const dayKey = (d: Date | number) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const startOfDay = (d: Date | number) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }

const DOW = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const DOW3 = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export const dowName = (d: Date) => DOW[d.getDay()]
export const dow3 = (d: Date) => DOW3[d.getDay()]
export const ddmm = (d: Date | number) => { const x = new Date(d); return `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}` }
/** Duração curta: "45 min", "2h 05". */
export const dur = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}` }
export const hhmm = (d: Date | number) => { const x = new Date(d); return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}` }

// A agenda: cada dia tem um roteiro de paradas (local e, se a pessoa quiser, horário). Sem marcação, vale o dia fixo
// da semana do lugar, se ele tiver um. No dia, `current` diz em qual local a pessoa está e `movedAt` desde quando.
export interface PlaceLike { id: string; name: string; area: string; lat: number; lng: number; dow?: number }
/** Parada do roteiro. Horários em "HH:MM"; sem eles, é só um local marcado no dia. */
export interface Stop { id: string; placeId: string; from?: string; to?: string }
export interface DayLike { id: string; placeIds: string[]; stops?: Stop[]; current?: string; movedAt?: number }
export interface Fair { id: string; place: string; area: string; tone: 'cob' | 'gema' }
export type PlannedStop = Stop & { place: PlaceLike }
export interface DayPlan { places: PlaceLike[]; stops: PlannedStop[]; currentId?: string; marked: boolean }
let places: PlaceLike[] = []
let days = new Map<string, DayLike>()
export const setPlaces = (list: PlaceLike[], dayList: DayLike[] = []) => { places = list; days = new Map(dayList.map(d => [d.id, d])) }
/** Cor do lugar: alterna pela ordem de cadastro, para dois lugares vizinhos na agenda não ficarem iguais. */
export const toneOf = (p: { id?: string; dow?: number }): Fair['tone'] => {
  const i = places.findIndex(x => x.id === p.id)
  return (i >= 0 ? i % 2 === 1 : p.dow === 0) ? 'gema' : 'cob'
}
/** A última parada que já deveria ter começado, pelo horário. */
const dueStop = (stops: PlannedStop[], now: number) => { const t = hhmm(now); return stops.filter(s => s.from && s.from <= t).pop() }
/** O roteiro de um dia. `marked` diz se a pessoa marcou o dia à mão (senão veio do dia fixo). */
export function planOf(d: Date | number): DayPlan {
  const day = days.get(dayKey(d))
  const raw: Stop[] = day ? day.stops ?? day.placeIds.map(id => ({ id, placeId: id })) : places.filter(x => x.dow === new Date(d).getDay()).map(p => ({ id: p.id, placeId: p.id }))
  const stops = raw.flatMap(s => { const place = places.find(p => p.id === s.placeId); return place ? [{ ...s, place }] : [] })
  const list = [...new Set(stops.map(s => s.place))]
  const now = Date.now()
  // Enquanto a pessoa não começou o dia, o local segue o horário; depois, só muda quando ela confirma.
  const byTime = dayKey(d) === dayKey(now) ? dueStop(stops, now)?.placeId : undefined
  const currentId = day?.current && list.some(p => p.id === day.current) ? day.current : byTime ?? list[0]?.id
  return { places: list, stops, currentId, marked: !!day }
}
/** Hora de mudar: a parada que já devia ter começado, em outro local, depois da última vez que a pessoa disse onde está. */
export function moveDue(now: number): PlannedStop | null {
  const plan = planOf(now), due = dueStop(plan.stops, now), day = days.get(dayKey(now))
  if (!due || due.placeId === plan.currentId) return null
  const [h, m] = due.from!.split(':').map(Number)
  return +startOfDay(now) + (h * 60 + m) * 60000 > (day?.movedAt ?? 0) ? due : null
}
export const minutesOf = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const timeOf = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
export const hoursOf = (s: Stop) => (s.from ? (s.to ? `${s.from} às ${s.to}` : `a partir das ${s.from}`) : '')
/** O local em que a pessoa está (hoje) ou o primeiro local marcado (outros dias). */
export function fairOf(d: Date | number): Fair | null {
  const plan = planOf(d)
  const p = plan.places.find(x => x.id === plan.currentId)
  return p ? { id: p.id, place: p.name, area: p.area, tone: toneOf(p) } : null
}
