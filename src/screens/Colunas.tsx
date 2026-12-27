import { useState } from 'react'
import { brl } from '../format'

export interface Coluna { label: string; title: string; value: number; note?: string; onPick?: () => void }
/** Arredonda o topo do gráfico para um valor fácil de ler (100, 200, 250, 500, 1.000…). */
const niceTop = (v: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(100, v))); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= v)! }
const tick = (c: number) => (c / 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })

/** Gráfico de colunas. A maior fica em destaque; passar o mouse, focar ou tocar mostra o valor de cada uma. */
export function Colunas({ groups, height, dark, max }: { groups: { title?: string; total?: number; cols: Coluna[] }[]; height: number; dark?: boolean; /** topo comum, para comparar gráficos vizinhos */ max?: number }) {
  const [on, setOn] = useState<string | null>(null)
  const best = Math.max(0, ...groups.flatMap(g => g.cols.map(c => c.value)))
  const top = niceTop(Math.max(best, max ?? 0))
  return (
    <div className={'cols' + (dark ? ' dark' : '')}>
      <span className="axis num" aria-hidden="true" style={{ height, marginTop: groups.some(g => g.title) ? 26 : 0 }}><span>{tick(top)}</span><span>{tick(top / 2)}</span><span>0</span></span>
      {groups.map((g, gi) => {
        const every = Math.ceil(g.cols.length / (groups.length > 1 ? 5 : 11))
        return (
          <div key={gi} className="grow">
            {g.title && <div className="row between gt"><span>{g.title}</span><strong className="num">{brl(g.total ?? 0)}</strong></div>}
            <div className="plot" style={{ height }} onPointerLeave={() => setOn(null)}>
              {g.cols.map((c, i) => {
                const key = gi + '-' + i, at = (i + 0.5) / g.cols.length
                return (
                  <button key={key} type="button" className={c.value === best && best > 0 ? 'hi' : ''} aria-label={`${c.title}: ${brl(c.value)}${c.note ? ', ' + c.note : ''}`}
                    onPointerEnter={() => setOn(key)} onFocus={() => setOn(key)} onBlur={() => setOn(null)} onClick={() => (c.onPick && c.value > 0 ? c.onPick() : setOn(key))}>
                    <i style={{ height: c.value > 0 ? `max(4px, ${(c.value * 100) / top}%)` : 0 }} />
                    {on === key && <span className={'tip num' + (at < 0.25 ? ' l' : at > 0.75 ? ' r' : '')} style={{ bottom: `min(calc(${(c.value * 100) / top}% + 8px), ${height - 30}px)` }}><strong>{brl(c.value)}</strong><span>{c.title}{c.note ? ` · ${c.note}` : ''}</span></span>}
                  </button>
                )
              })}
            </div>
            <div className="ticks num" aria-hidden="true">{g.cols.map((c, i) => <span key={i}>{i % every === 0 ? c.label : ''}</span>)}</div>
          </div>
        )
      })}
    </div>
  )
}
