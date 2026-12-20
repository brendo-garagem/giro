// Dinheiro é sempre guardado em centavos (inteiro) para não errar soma.
export const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const brlShort = (c: number) => 'R$ ' + Math.round(c / 100).toLocaleString('pt-BR')

export function parseMoney(s: string): number {
  let t = s.replace(/[^\d,.]/g, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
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
export const hhmm = (d: Date | number) => { const x = new Date(d); return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}` }

// A agenda vem dos lugares cadastrados (aba Mapa): cada lugar pode ter um dia fixo da semana.
export interface PlaceLike { id: string; name: string; area: string; lat: number; lng: number; dow?: number }
export interface Fair { id: string; place: string; area: string; tone: 'cob' | 'gema' }
let places: PlaceLike[] = []
export const setPlaces = (list: PlaceLike[]) => { places = list }
export const toneOf = (p: { dow?: number }): Fair['tone'] => (p.dow === 0 ? 'gema' : 'cob')
export function fairOf(d: Date | number): Fair | null {
  const dow = new Date(d).getDay()
  const p = places.find(x => x.dow === dow)
  return p ? { id: p.id, place: p.name, area: p.area, tone: toneOf(p) } : null
}
