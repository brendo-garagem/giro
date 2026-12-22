import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { Photo, Stepper, Swipe } from '../ui'
import { PAYMENTS, getState, type Payment } from '../store'
import { brl, parseMoney } from '../format'
import type { CartLine } from '../App'

export function Cobrar({ cart, total, setQty, onClear, onConfirm, panel }: {
  cart: CartLine[]; total: number; setQty: (l: Omit<CartLine, 'qty'>, q: number) => void; onClear: () => void; onConfirm: (p: Payment, received?: number) => void; panel: boolean
}) {
  const [pay, setPay] = useState<Payment>('pix')
  const [bill, setBill] = useState<number | 'exato' | 'outro'>('exato')
  const [other, setOther] = useState('')
  const received = pay !== 'dinheiro' || bill === 'exato' ? total : bill === 'outro' ? parseMoney(other) : bill
  const troco = received - total
  const ok = troco >= 0
  const confirm = () => ok && onConfirm(pay, pay === 'dinheiro' ? received : undefined)
  const products = getState().products
  const bills = [2000, 5000, 10000].filter(b => b > total).slice(0, 2)

  // Enter fecha a venda, menos quando a pessoa está digitando fora deste painel (busca) ou com uma janela aberta (despesa, valor livre).
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!panel) return
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.target instanceof HTMLButtonElement || document.querySelector('[role=dialog]')) return
      if (e.target instanceof HTMLInputElement && !box.current?.contains(e.target)) return
      confirm()
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  })

  return (
    <section ref={box} className="sheet" role={panel ? undefined : 'dialog'} aria-label="Cobrar">
      <span className="grab" />
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <h1 style={{ fontSize: 28 }}>{panel ? 'Venda atual' : 'Cobrar'}</h1>
        {panel ? <button type="button" className="link quiet" style={{ fontSize: 14 }} onClick={onClear}>Limpar</button> : <span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 28 }}>{brl(total)}</span>}
      </div>
      <div className="card col" style={{ gap: 12, padding: panel ? 0 : 14 }}>
        {cart.map(l => {
          const p = products.find(x => x.id === l.productId)
          return (
            <div key={l.key} className="row" style={{ gap: 12 }}>
              <Photo p={p ?? { name: l.name }} h={48} w={48} r={14} />
              <span className="col grow" style={{ gap: 2 }}><span style={{ fontSize: 15, fontWeight: 600 }}>{l.name}</span><span className="num mut" style={{ fontSize: 13 }}>{l.qty} × {brl(l.price)}</span></span>
              <Stepper value={l.qty} max={p?.stock} label={l.name} onChange={v => setQty(l, v)} />
            </div>
          )
        })}
      </div>
      <div className="col" style={{ gap: 8 }}>
        <span className="lbl">Como pagou</span>
        <div className="pay">{PAYMENTS.map(p => <button key={p.id} type="button" aria-pressed={pay === p.id} onClick={() => setPay(p.id)}><Icon name={p.id} />{p.label}</button>)}</div>
      </div>
      {pay === 'dinheiro' && (
        <div className="col" style={{ gap: 10 }}>
          <div className="bills">
            <button type="button" aria-pressed={bill === 'exato'} onClick={() => setBill('exato')}>Exato</button>
            {bills.map(b => <button key={b} type="button" aria-pressed={bill === b} onClick={() => setBill(b)}>R$ {b / 100}</button>)}
            <button type="button" aria-pressed={bill === 'outro'} onClick={() => setBill('outro')}>Outro</button>
          </div>
          {bill === 'outro' && <label className="field">Quanto recebeu<span className="box">R$<input inputMode="decimal" autoFocus placeholder="0,00" value={other} onChange={e => setOther(e.target.value)} /></span></label>}
          {bill !== 'exato' && (
            <div className={'troco' + (ok ? '' : ' neg')}>
              <span className="col"><span style={{ fontSize: 13, fontWeight: 600 }}>Recebeu {brl(received)}</span><span style={{ fontSize: 15, fontWeight: 700 }}>{ok ? 'Troco' : 'Faltam'}</span></span>
              <strong className="num">{brl(Math.abs(troco))}</strong>
            </div>
          )}
        </div>
      )}
      {panel ? (<>
        <div className="row between" style={{ alignItems: 'baseline' }}><span style={{ fontSize: 17, fontWeight: 700 }}>Total</span><span className="num" style={{ fontFamily: 'var(--titulo)', fontWeight: 800, fontSize: 36 }}>{brl(total)}</span></div>
        <button type="button" className="btn block" style={{ height: 60 }} disabled={!ok} onClick={confirm}>Cobrar {brl(total)} <span style={{ opacity: 0.7, fontWeight: 500 }}>· Enter</span></button>
      </>) : <Swipe label="Deslize para cobrar" disabled={!ok} onConfirm={confirm} />}
    </section>
  )
}
