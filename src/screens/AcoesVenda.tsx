import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { Photo, Sheet, Stepper } from '../ui'
import { editSale, PAYMENTS, removeSale, type Sale, type SaleItem, type State } from '../store'
import { brl, hhmm } from '../format'
import { sendReceipt, sharesReceipt } from '../recibo'
import { useVoltar } from '../voltar'

/** Botões de uma venda: enviar o recibo e o menu de três pontinhos, com Editar e Excluir. */
export function AcoesVenda({ sale, state }: { sale: Sale; state: State }) {
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState(false)
  useVoltar(open, () => setOpen(false))
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('pointerdown', out); window.addEventListener('keydown', esc)
    return () => { window.removeEventListener('pointerdown', out); window.removeEventListener('keydown', esc) }
  }, [open])
  const send = sharesReceipt ? 'Compartilhar recibo' : 'Salvar recibo em PDF'
  return (
    <span className="acts" ref={box}>
      <button type="button" aria-label={send} title={send} onClick={() => sendReceipt(sale)}><Icon name={sharesReceipt ? 'share' : 'pdf'} size={18} /></button>
      <button type="button" aria-label={`Opções da venda nº ${sale.n}`} title="Opções" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(v => !v)}><Icon name="dots" size={18} /></button>
      {open && (
        <span className="menu" role="menu">
          <button type="button" role="menuitem" onClick={() => { setOpen(false); setEditing(true) }}><Icon name="edit" size={18} />Editar</button>
          <button type="button" role="menuitem" className="bad" onClick={() => { setOpen(false); if (confirm(`Excluir a venda nº ${sale.n}, de ${brl(sale.total)}? As peças voltam para o estoque.`)) removeSale(sale.id) }}><Icon name="trash" size={18} />Excluir</button>
        </span>
      )}
      {editing && createPortal(<EditarVenda sale={sale} state={state} onClose={() => setEditing(false)} />, document.body)}
    </span>
  )
}

/** Corrige uma venda já feita: quantidades, itens e forma de pagamento. O estoque acompanha a diferença. */
function EditarVenda({ sale, state, onClose }: { sale: Sale; state: State; onClose: () => void }) {
  const [items, setItems] = useState<SaleItem[]>(sale.items)
  const [pay, setPay] = useState(sale.payment); const [adding, setAdding] = useState(false)
  const total = items.reduce((s, i) => s + i.price * i.qty, 0)
  const had = (id?: string) => (id ? sale.items.filter(i => i.productId === id).reduce((s, i) => s + i.qty, 0) : 0)
  const others = state.products.filter(p => !p.archived && p.stock + had(p.id) > 0 && !items.some(i => i.productId === p.id)).sort((a, b) => a.name.localeCompare(b.name))
  const kept = items.filter(i => i.qty > 0)
  return (
    <Sheet title="Editar venda" onClose={onClose}>
      <div className="row between">
        <span className="col" style={{ gap: 2 }}><h2>Editar venda</h2><span className="mut num" style={{ fontSize: 13 }}>nº {sale.n} · {hhmm(sale.at)}</span></span>
        <button type="button" className="round" aria-label="Fechar" onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      <div className="col" style={{ gap: 8 }}>
        {items.map((i, k) => {
          const p = state.products.find(x => x.id === i.productId)
          return (
            <div key={k} className="card row" style={{ gap: 12, padding: 10, borderRadius: 20, opacity: i.qty ? 1 : 0.55 }}>
              <Photo p={p ?? { name: i.name }} h={52} w={52} r={14} />
              <span className="col grow" style={{ gap: 2 }}><span style={{ fontSize: 14, fontWeight: 700 }}>{i.name}</span><span className="num mut" style={{ fontSize: 12 }}>{i.qty ? `${brl(i.price)} cada` : 'Sai da venda'}</span></span>
              <span style={{ width: 132, flex: 'none' }}><Stepper fill value={i.qty} max={p ? p.stock + had(p.id) : undefined} label={i.name} onChange={qty => setItems(l => l.map((x, n) => (n === k ? { ...x, qty } : x)))} /></span>
            </div>
          )
        })}
        {others.length > 0 && !adding && <button type="button" className="add-var" onClick={() => setAdding(true)}><Icon name="plus" size={20} sw={2.4} /><strong>Adicionar produto</strong></button>}
        {adding && (
          <div className="more-items" role="group" aria-label="Escolha o produto">
            {others.map(p => <button key={p.id} type="button" onClick={() => { setItems(l => [...l, { productId: p.id, name: p.name, price: p.price, qty: 1 }]); setAdding(false) }}><Photo p={p} h={40} w={40} r={11} /><strong className="grow">{p.name}</strong><span className="num">{brl(p.price)}</span></button>)}
          </div>
        )}
      </div>
      <div className="pay">{PAYMENTS.map(p => <button key={p.id} type="button" aria-pressed={pay === p.id} onClick={() => setPay(p.id)}><Icon name={p.id} />{p.label}</button>)}</div>
      {kept.length === 0 && <span className="mut" style={{ fontSize: 14 }}>A venda ficou sem itens. Para apagar, use Excluir nos três pontinhos.</span>}
      <button type="button" className="btn block stick" disabled={kept.length === 0} onClick={() => { editSale(sale.id, kept, pay); onClose() }}>Salvar · {brl(total)}</button>
    </Sheet>
  )
}
