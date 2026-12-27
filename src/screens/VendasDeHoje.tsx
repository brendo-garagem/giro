import { sumTotal, type State } from '../store'
import { brl, dayKey } from '../format'
import { AcoesVenda } from './AcoesVenda'
import { Recibo } from './Recibo'

/** Lateral do caixa no computador: as vendas de hoje empilhadas, a mais recente em cima. */
export function VendasDeHoje({ state }: { state: State }) {
  const k = dayKey(Date.now())
  const sales = state.sales.filter(s => dayKey(s.at) === k).sort((a, b) => b.at - a.at)
  return (
    <section className="col" style={{ gap: 12 }} aria-label="Vendas de hoje">
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <h2>Vendas de hoje</h2>
        {sales.length > 0 && <span className="num soft-t">{sales.length} · {brl(sumTotal(sales))}</span>}
      </div>
      {sales.length === 0 && <p className="soft-t" style={{ margin: 0 }}>Nenhuma venda ainda. Clique num produto para começar.</p>}
      {sales.map(s => <Recibo key={s.id} sale={s} small action={<AcoesVenda sale={s} state={state} />} />)}
    </section>
  )
}
