import { Icon } from '../icons'
import { PAYMENTS, sumTotal, undoSale, type Sale, type State } from '../store'
import { brl, dayKey, hhmm } from '../format'

export function VendaRegistrada({ sale, state, onClose }: { sale: Sale; state: State; onClose: () => void }) {
  const dayTotal = sumTotal(state.sales.filter(s => dayKey(s.at) === dayKey(sale.at)))
  const pay = PAYMENTS.find(p => p.id === sale.payment)!.label
  const stock = sale.items.filter(i => i.productId).map(i => { const p = state.products.find(x => x.id === i.productId); return p ? `${p.name}: ${p.stock + i.qty} → ${p.stock}` : '' }).filter(Boolean)
  return (
    <div className="full blue" role="dialog" aria-modal="true" aria-label="Venda registrada">
      <div className="page" style={{ alignItems: 'center', gap: 18, paddingTop: 48 }}>
        <span className="ok-badge"><Icon name="check" size={38} sw={3} /></span>
        <div className="col" style={{ alignItems: 'center', gap: 4, textAlign: 'center' }}><h1>Venda registrada</h1><span style={{ fontSize: 15, color: '#D5DEFA' }}>{hhmm(sale.at)} · {sale.place}</span></div>
        <div className="receipt" style={{ width: '100%' }}>
          <div className="paper">
            <span className="row between"><span className="logo" style={{ fontSize: 22 }}>giro</span><span className="num mut" style={{ fontSize: 13 }}>Venda nº {sale.n}</span></span>
            <div className="dash" />
            {sale.items.map((i, k) => <div key={k} className="row between" style={{ fontSize: 15, alignItems: 'flex-start' }}><span>{i.qty}× {i.name}</span><span className="num" style={{ whiteSpace: 'nowrap' }}>{brl(i.price * i.qty)}</span></div>)}
            <div className="dash" />
            <div className="row between mut" style={{ fontSize: 14 }}><span>{pay}{sale.received != null && sale.received > sale.total ? ` · recebeu ${brl(sale.received)}` : ''}</span>{sale.received != null && sale.received > sale.total && <span className="num">troco {brl(sale.received - sale.total)}</span>}</div>
            <div className="row between" style={{ alignItems: 'baseline' }}><span style={{ fontSize: 16, fontWeight: 700 }}>Total</span><span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 30 }}>{brl(sale.total)}</span></div>
            {stock.length > 0 && <div className="row mut" style={{ alignItems: 'flex-start', gap: 8, padding: '10px 12px', borderRadius: 12, background: 'var(--creme)', fontSize: 13 }}><Icon name="estoque" size={18} /><span>Estoque atualizado. {stock.join(' · ')}</span></div>}
          </div>
          <div className="zig" />
        </div>
        <div className="row between" style={{ width: '100%', padding: '14px 18px', borderRadius: 20, background: 'var(--marinho)' }}>
          <span className="col" style={{ gap: 2 }}><span style={{ fontSize: 13, color: '#D5DEFA' }}>Total de hoje</span><span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 28 }}>{brl(dayTotal)}</span></span>
          <span className="delta num">+ {brl(sale.total)}</span>
        </div>
        <div className="col" style={{ width: '100%', gap: 6, marginTop: 'auto' }}>
          <button type="button" className="btn block" autoFocus onClick={onClose}>Nova venda</button>
          <button type="button" className="link" style={{ color: '#fff', justifyContent: 'center', gap: 8 }} onClick={() => { undoSale(sale.id); onClose() }}><Icon name="undo" size={18} />Desfazer esta venda</button>
        </div>
      </div>
    </div>
  )
}
