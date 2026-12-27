import { Icon } from '../icons'
import { sumTotal, type Sale, type State } from '../store'
import { brl, dayKey, hhmm } from '../format'
import { sendReceipt, sharesReceipt } from '../recibo'
import { AcoesVenda } from './AcoesVenda'
import { Recibo } from './Recibo'
import { useVoltar } from '../voltar'

export function VendaRegistrada({ sale, state, onClose }: { sale: Sale; state: State; onClose: () => void }) {
  useVoltar(true, onClose)
  const dayTotal = sumTotal(state.sales.filter(s => dayKey(s.at) === dayKey(sale.at)))
  const stock = sale.items.filter(i => i.productId).map(i => { const p = state.products.find(x => x.id === i.productId); return p ? `${p.name}: ${p.stock + i.qty} → ${p.stock}` : '' }).filter(Boolean)
  return (
    <div className="full blue" role="dialog" aria-modal="true" aria-label="Venda registrada">
      <div className="page" style={{ alignItems: 'center', gap: 18, paddingTop: 48 }}>
        <span className="ok-badge"><Icon name="check" size={38} sw={3} /></span>
        <div className="col" style={{ alignItems: 'center', gap: 4, textAlign: 'center' }}><h1>Venda registrada</h1><span style={{ fontSize: 15, color: '#D5DEFA' }}>{hhmm(sale.at)} · {sale.place}</span></div>
        <Recibo sale={sale} action={<AcoesVenda sale={sale} state={state} />}>
          {stock.length > 0 && <div className="row mut" style={{ alignItems: 'flex-start', gap: 8, padding: '10px 12px', borderRadius: 12, background: 'var(--creme)', fontSize: 13 }}><Icon name="estoque" size={18} /><span>Estoque atualizado. {stock.join(' · ')}</span></div>}
        </Recibo>
        <div className="row between" style={{ width: '100%', padding: '14px 18px', borderRadius: 20, background: 'var(--marinho)' }}>
          <span className="col" style={{ gap: 2 }}><span style={{ fontSize: 13, color: '#D5DEFA' }}>Total de hoje</span><span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 28 }}>{brl(dayTotal)}</span></span>
          <span className="delta num">+ {brl(sale.total)}</span>
        </div>
        <div className="col" style={{ width: '100%', gap: 6, marginTop: 'auto' }}>
          <button type="button" className="btn block" autoFocus onClick={onClose}>Nova venda</button>
          <button type="button" className="link" style={{ color: '#fff', justifyContent: 'center', gap: 8 }} onClick={() => sendReceipt(sale)}><Icon name={sharesReceipt ? 'share' : 'pdf'} size={18} />{sharesReceipt ? 'Compartilhar recibo' : 'Salvar recibo em PDF'}</button>
        </div>
      </div>
    </div>
  )
}
