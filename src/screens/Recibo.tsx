import type { ReactNode } from 'react'
import { PAYMENTS, type Sale } from '../store'
import { brl, hhmm } from '../format'

/** Recibo de papel de uma venda. `small` é a versão da lateral do caixa, com a hora e um botão no canto. */
export function Recibo({ sale, small, action, children }: { sale: Sale; small?: boolean; action?: ReactNode; children?: ReactNode }) {
  const pay = PAYMENTS.find(p => p.id === sale.payment)!.label
  const change = sale.received != null && sale.received > sale.total ? sale.received - sale.total : 0
  return (
    <div className={'receipt' + (small ? ' small' : '')} style={{ width: '100%' }}>
      <div className="paper">
        <span className="row between"><span className="logo" style={{ fontSize: 22 }}>giro</span>
          <span className="row num mut" style={{ fontSize: 13, gap: 6 }}>{small ? `${hhmm(sale.at)} · nº ${sale.n}` : `Venda nº ${sale.n}`}{action}</span></span>
        <div className="dash" />
        {sale.items.map((i, k) => <div key={k} className="row between item"><span>{i.qty}× {i.name}</span><span className="num" style={{ whiteSpace: 'nowrap' }}>{brl(i.price * i.qty)}</span></div>)}
        <div className="dash" />
        <div className="row between mut" style={{ fontSize: small ? 13 : 14 }}><span>{pay}{change ? ` · recebeu ${brl(sale.received!)}` : ''}</span>{change > 0 && <span className="num" style={{ whiteSpace: 'nowrap' }}>troco {brl(change)}</span>}</div>
        <div className="row between" style={{ alignItems: 'baseline' }}><span style={{ fontSize: small ? 14 : 16, fontWeight: 700 }}>Total</span><span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: small ? 24 : 30 }}>{brl(sale.total)}</span></div>
        {children}
      </div>
      <div className="zig" />
    </div>
  )
}
