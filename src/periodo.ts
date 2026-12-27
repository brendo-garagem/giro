import { addDays, ddmm, dow3, dowName, MESES, startOfDay } from './format'

// Os períodos da tela de Finanças. `anchor` é um dia qualquer dentro do período que está aberto.
export type Kind = 'dia' | 'fds' | 'mes' | 'ano'
export interface Period { from: Date; to: Date; title: string; current: boolean; prevFrom: Date; prevTo: Date; prevLabel: string }

const begin = (kind: Kind, anchor: Date): Date => {
  const t = startOfDay(anchor)
  if (kind === 'dia') return t
  if (kind === 'fds') return addDays(t, -((t.getDay() + 1) % 7))
  return new Date(t.getFullYear(), kind === 'mes' ? t.getMonth() : 0, 1)
}
/** Começo do período `n` passos adiante (ou atrás). Um dia anda de um em um; o resto, de período em período. */
export const step = (kind: Kind, anchor: Date, n: number): Date => {
  const a = begin(kind, anchor)
  if (kind === 'dia') return addDays(a, n)
  if (kind === 'fds') return addDays(a, 7 * n)
  return kind === 'mes' ? new Date(a.getFullYear(), a.getMonth() + n, 1) : new Date(a.getFullYear() + n, 0, 1)
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function periodOf(kind: Kind, anchor: Date, now: Date): Period {
  const from = begin(kind, anchor)
  const to = kind === 'dia' ? addDays(from, 1) : kind === 'fds' ? addDays(from, 2) : step(kind, from, 1)
  const current = +now >= +from && +now < +to
  // Um dia se compara com o mesmo dia da semana anterior: sábado com sábado, não com sexta.
  const prevFrom = kind === 'dia' ? addDays(from, -7) : step(kind, from, -1)
  const prevEnd = kind === 'dia' ? addDays(prevFrom, 1) : kind === 'fds' ? addDays(prevFrom, 2) : from
  // Período ainda aberto: compara só com o trecho equivalente do anterior, senão ele sempre pareceria pior.
  const prevTo = current ? new Date(Math.min(+prevEnd, +prevFrom + (+now - +from))) : prevEnd
  const sameDay = +from === +startOfDay(now)
  const title = kind === 'dia' ? `${sameDay ? 'Hoje' : cap(dowName(from))}, ${ddmm(from)}` : kind === 'fds' ? `Sáb ${ddmm(from)} e dom ${ddmm(addDays(from, 1))}`
    : kind === 'mes' ? `${MESES[from.getMonth()]} de ${from.getFullYear()}` : String(from.getFullYear())
  const name = kind === 'dia' ? `${dow3(prevFrom).toLowerCase()} ${ddmm(prevFrom)}` : kind === 'fds' ? 'fim de semana anterior' : kind === 'mes' ? MESES[prevFrom.getMonth()].toLowerCase() : String(prevFrom.getFullYear())
  const until = !current ? '' : kind === 'dia' ? ' até esta hora' : kind === 'fds' ? ' até este momento' : ` até ${ddmm(prevTo)}`
  return { from, to, title, current, prevFrom, prevTo, prevLabel: name + until }
}
