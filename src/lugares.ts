import { endOf, sumItems, sumTotal, workedMs, type Place, type Sale, type State } from './store'
import { addDays, dayKey, planOf, startOfDay } from './format'

export type Metric = 'total' | 'dia' | 'hora'
/** Menos que isso de contador não dá uma média por hora que valha. */
export const HALF = 30 * 60000

/** Os números de um lugar no filtro escolhido (período e dia da semana). */
export function placeStats(state: State, p: Place, from: number, dow: number | null) {
  const fits = (t: number) => t >= from && (dow == null || new Date(t).getDay() === dow), now = Date.now()
  const sales = state.sales.filter(s => fits(s.at) && (s.placeId ? s.placeId === p.id : s.place === p.name))
  const sessions = state.sessions.filter(x => fits(x.start) && x.placeId === p.id)
  const days = new Map<string, { at: number; sales: Sale[]; ms: number }>()
  const day = (t: number) => { const k = dayKey(t); if (!days.has(k)) days.set(k, { at: +startOfDay(t), sales: [], ms: 0 }); return days.get(k)! }
  for (const s of sales) day(s.at).sales.push(s)
  for (const x of sessions) { const ms = workedMs([x], x.start, endOf(x, now), now); if (ms >= 60000) day(x.start).ms += ms }
  // Dia com menos de meia hora e sem venda foi toque sem querer, não uma feira.
  const list = [...days.values()].filter(d => d.sales.length > 0 || d.ms >= HALF).sort((a, b) => b.at - a.at)
  // Por hora: só conta os dias em que o contador foi usado, senão a venda sem tempo inflaria a média.
  const timed = list.filter(d => d.ms >= HALF), ms = timed.reduce((t, d) => t + d.ms, 0), total = sumTotal(sales)
  return { p, sales, days: list, total, pieces: sumItems(sales), ms, dia: list.length ? Math.round(total / list.length) : 0, hora: ms ? Math.round((timed.reduce((t, d) => t + sumTotal(d.sales), 0) * 3600000) / ms) : 0 }
}
export type Stats = ReturnType<typeof placeStats>

/** Próximo dia programado neste lugar (contando hoje). */
export function nextAt(p: Place): Date | null {
  const today = startOfDay(new Date())
  for (let i = 0; i < 60; i++) { const d = addDays(today, i); if (planOf(d).places.some(x => x.id === p.id)) return d }
  return null
}

export interface Found { name: string; area: string; lat: number; lng: number }
/** Procura um endereço no OpenStreetMap, só na região do Rio e só quando a pessoa pede. */
export async function findAddress(q: string): Promise<Found[]> {
  const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', addressdetails: '1', limit: '5', countrycodes: 'br', 'accept-language': 'pt-BR', viewbox: '-44.6,-22.3,-42.6,-23.4', bounded: '1', q })
  const r = await fetch(url); if (!r.ok) throw new Error('busca')
  type Row = { lat: string; lon: string; name?: string; display_name: string; address?: Record<string, string> }
  return ((await r.json()) as Row[]).map(x => ({ name: x.name || x.display_name.split(',')[0], area: x.address?.suburb ?? x.address?.neighbourhood ?? x.address?.city ?? x.address?.town ?? '', lat: Number(x.lat), lng: Number(x.lon) }))
}
