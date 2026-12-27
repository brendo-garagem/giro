import { endOf, sumTotal, type Sale, type State } from './store'
import { addDays, dayKey, minutesOf, planOf, startOfDay, type PlaceLike, type PlannedStop } from './format'

/** Um passo da trilha do dia: o que foi programado, o que aconteceu, ou os dois. */
export interface Step { key: string; name: string; place?: PlaceLike; plan?: PlannedStop; start?: number; end?: number; running: boolean; ms: number; sales: Sale[]; total: number }

/** Junta o roteiro com o contador e as vendas: por onde a pessoa passou, quanto ficou e o que vendeu em cada parada. */
export function trailOf(state: State, date: Date): Step[] {
  const from = +startOfDay(date), to = +addDays(startOfDay(date), 1), now = Date.now(), inside = (t: number) => t >= from && t < to
  const steps: (Step & { placeId?: string })[] = []
  const make = (placeId: string | undefined, name: string, start: number, end: number) => {
    const place = state.places.find(p => p.id === placeId)
    const s = { key: `${placeId ?? 'sem'}-${start}`, placeId, name: place?.name ?? name, place, start, end, running: false, ms: 0, sales: [] as Sale[], total: 0 }
    steps.push(s); return s
  }
  // Pausar e continuar no mesmo local conta como uma parada só.
  let last: ReturnType<typeof make> | undefined
  for (const x of state.sessions.filter(x => inside(x.start)).sort((a, b) => a.start - b.start)) {
    const end = Math.min(endOf(x, now), to)
    if (!last || last.placeId !== x.placeId) last = make(x.placeId, x.place, x.start, end)
    last.end = Math.max(last.end, end); last.ms += end - x.start; last.running = x.end == null && dayKey(now) === dayKey(date)
  }
  for (const sale of state.sales.filter(s => inside(s.at)).sort((a, b) => a.at - b.at)) {
    const away = (s: Step) => Math.max(0, s.start! - sale.at, sale.at - s.end!)
    const step = steps.filter(s => s.placeId === sale.placeId).sort((a, b) => away(a) - away(b))[0] ?? make(sale.placeId, sale.place, sale.at, sale.at)
    step.sales.push(sale); step.start = Math.min(step.start!, sale.at); step.end = Math.max(step.end!, sale.at)
  }
  // Toque sem querer no contador (menos de um minuto e nenhuma venda) não vira parada.
  const seen: (Step & { placeId?: string })[] = steps.filter(s => s.sales.length > 0 || s.ms >= 60000 || s.running).sort((a, b) => a.start! - b.start!)
  for (const s of seen) s.total = sumTotal(s.sales)
  const planned: Step[] = []
  for (const stop of planOf(date).stops) {
    const hit = seen.find(s => !s.plan && s.placeId === stop.placeId)
    if (hit) hit.plan = stop
    else planned.push({ key: 'p-' + stop.id, name: stop.place.name, place: stop.place, plan: stop, running: false, ms: 0, sales: [], total: 0 })
  }
  const when = (s: Step) => s.start ?? (s.plan?.from ? from + minutesOf(s.plan.from) * 60000 : to)
  return [...seen, ...planned].sort((a, b) => when(a) - when(b))
}
