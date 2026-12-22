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

// A agenda: cada dia pode ter um ou mais locais marcados à mão (aba Agenda). Sem marcação, vale o dia fixo
// da semana do lugar, se ele tiver um. No dia, `current` diz em qual local a pessoa está agora.
export interface PlaceLike { id: string; name: string; area: string; lat: number; lng: number; dow?: number }
export interface DayLike { id: string; placeIds: string[]; current?: string }
export interface Fair { id: string; place: string; area: string; tone: 'cob' | 'gema' }
export interface DayPlan { places: PlaceLike[]; currentId?: string; marked: boolean }
let places: PlaceLike[] = []
let days = new Map<string, DayLike>()
export const setPlaces = (list: PlaceLike[], dayList: DayLike[] = []) => { places = list; days = new Map(dayList.map(d => [d.id, d])) }
/** Cor do lugar: alterna pela ordem de cadastro, para dois lugares vizinhos na agenda não ficarem iguais. */
export const toneOf = (p: { id?: string; dow?: number }): Fair['tone'] => {
  const i = places.findIndex(x => x.id === p.id)
  return (i >= 0 ? i % 2 === 1 : p.dow === 0) ? 'gema' : 'cob'
}
/** Os locais de um dia. `marked` diz se a pessoa marcou o dia à mão (senão veio do dia fixo). */
export function planOf(d: Date | number): DayPlan {
  const day = days.get(dayKey(d))
  const list = day
    ? day.placeIds.map(id => places.find(p => p.id === id)).filter((p): p is PlaceLike => !!p)
    : places.filter(x => x.dow === new Date(d).getDay())
  const currentId = day?.current && list.some(p => p.id === day.current) ? day.current : list[0]?.id
  return { places: list, currentId, marked: !!day }
}
/** O local em que a pessoa está (hoje) ou o primeiro local marcado (outros dias). */
export function fairOf(d: Date | number): Fair | null {
  const plan = planOf(d)
  const p = plan.places.find(x => x.id === plan.currentId)
  return p ? { id: p.id, place: p.name, area: p.area, tone: toneOf(p) } : null
}
