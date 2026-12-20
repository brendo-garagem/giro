import { useMemo, useState } from 'react'
import { Icon } from '../icons'
import { Bars, Meter, Photo, Sheet, Stepper } from '../ui'
import { isLow, loadExamples, soldQty, sumItems, sumTotal, type State } from '../store'
import { addDays, brl, dayKey, fairOf, parseMoney } from '../format'
import type { CartLine } from '../App'

export function hourBuckets(sales: State['sales']) {
  const hours = sales.map(s => new Date(s.at).getHours())
  const from = Math.min(8, ...hours), to = Math.max(13, ...hours)
  return Array.from({ length: to - from + 1 }, (_, i) => ({ label: from + i + 'h', value: sumTotal(sales.filter(s => new Date(s.at).getHours() === from + i)) }))
}

export function Caixa({ state, cart, setQty, total, onCharge, onTotal, onNewProduct, onPlace }: {
  state: State; cart: CartLine[]; total: number; setQty: (l: Omit<CartLine, 'qty'>, q: number) => void; onCharge: () => void; onTotal: () => void; onNewProduct: () => void; onPlace: () => void
}) {
  const [q, setQ] = useState(''); const [byName, setByName] = useState(false); const [free, setFree] = useState(false)
  const now = new Date(); const fair = fairOf(now)
  const today = state.sales.filter(s => dayKey(s.at) === dayKey(now))
  const lastWeek = sumTotal(state.sales.filter(s => dayKey(s.at) === dayKey(addDays(now, -7))))
  const dayTotal = sumTotal(today)
  const delta = lastWeek > 0 ? Math.round(((dayTotal - lastWeek) * 100) / lastWeek) : null
  const products = useMemo(() => {
    const list = state.products.filter(p => !p.archived && p.name.toLowerCase().includes(q.trim().toLowerCase()))
    return byName ? list.sort((a, b) => a.name.localeCompare(b.name)) : list.sort((a, b) => soldQty(state.sales, b.id) - soldQty(state.sales, a.id) || a.name.localeCompare(b.name))
  }, [state, q, byName])
  const inCart = (id: string) => cart.find(l => l.key === id)?.qty ?? 0

  return (
    <div className="page">
      <div className="row between">
        <span className="logo m-only">giro</span>
        <button type="button" className="pill" aria-label="Mudar o local de hoje" onClick={onPlace}><span className={'dot' + (fair ? '' : ' off')} />{fair ? `${fair.place} · ao vivo` : 'Marcar local de hoje'}<Icon name="next" size={14} sw={2.6} /></button>
      </div>
      <button type="button" className="hero" onClick={onTotal} aria-label={`Vendido hoje: ${brl(dayTotal)}. Ver vendas`}>
        <span className="row between"><span className="sub">Vendido hoje</span>
          {delta != null && <span className="delta"><Icon name={delta >= 0 ? 'up' : 'down'} size={16} sw={2.8} />{Math.abs(delta)}% vs. semana passada</span>}</span>
        <span className="big num">{brl(dayTotal)}</span>
        <span className="row between" style={{ alignItems: 'flex-end' }}>
          <span className="sub">{today.length} {today.length === 1 ? 'venda' : 'vendas'} · {sumItems(today)} {sumItems(today) === 1 ? 'peça' : 'peças'}</span>
          <span style={{ width: 160 }}><Bars data={hourBuckets(today)} height={30} /></span>
        </span>
      </button>
      <div className="row">
        <label className="search"><Icon name="search" size={20} /><span className="sr">Buscar produto</span><input type="search" placeholder="Buscar produto" value={q} onChange={e => setQ(e.target.value)} /></label>
        <button type="button" className="btn sm dark" style={{ height: 50 }} onClick={() => setFree(true)}><Icon name="keypad" size={18} />Valor livre</button>
      </div>
      <div className="row between">
        <h2>Produtos <span className="mut">{products.length}</span></h2>
        <button type="button" className="link" style={{ color: 'var(--tinta)', fontSize: 14, fontWeight: 700 }} onClick={() => setByName(v => !v)}><Icon name="sort" size={18} />{byName ? 'A–Z' : 'Mais vendidos'}</button>
      </div>

      {state.products.filter(p => !p.archived).length === 0 ? (
        <div className="empty">
          <h2>Nenhum produto ainda</h2>
          <span className="mut">Cadastre o que você vende, com preço e quantidade. Depois é só tocar para vender.</span>
          <button type="button" className="btn" onClick={onNewProduct}><Icon name="plus" sw={2.4} />Cadastrar produto</button>
          <button type="button" className="link" onClick={loadExamples}>Carregar produtos de exemplo</button>
        </div>
      ) : products.length === 0 ? <div className="empty mut">Nenhum produto com “{q}”.</div> : (
        <div className="grid">
          {products.map(p => {
            const n = inCart(p.id); const left = p.stock - n; const line = { key: p.id, productId: p.id, name: p.name, price: p.price }
            return (
              <div key={p.id} className={'tile' + (n ? ' sel' : '') + (p.stock === 0 ? ' out' : '')}>
                {!n && p.stock > 0 && <button type="button" className="hit" aria-label={`Somar ${p.name}, ${brl(p.price)}`} onClick={() => setQty(line, 1)} />}
                <div style={{ position: 'relative' }}>
                  <Photo p={p} h={112} />
                  {p.stock === 0 ? <span className="tag">Esgotado</span> : n ? <span className="act"><Stepper value={n} max={p.stock} label={p.name} onChange={v => setQty(line, v)} /></span>
                    : <span className="act round gema" aria-hidden="true"><Icon name="plus" size={20} sw={2.6} /></span>}
                </div>
                <div className="info">
                  <span className="nm">{p.name}</span>
                  <span className="row between"><span className="pr num">{brl(p.price)}</span>
                    {p.stock === 0 ? <span className="stk">Sem estoque</span> : isLow({ ...p, stock: left }) ? <span className="low-t">Só {left}</span> : <span className="stk">{left} un.</span>}</span>
                  <Meter value={left} full={p.full} />
                </div>
              </div>
            )
          })}
        </div>
      )}
      {free && <FreeValue onClose={() => setFree(false)} onAdd={(name, price) => { setQty({ key: 'livre-' + Date.now(), name, price }, 1); setFree(false) }} />}
    </div>
  )
}

function FreeValue({ onClose, onAdd }: { onClose: () => void; onAdd: (name: string, price: number) => void }) {
  const [name, setName] = useState(''); const [v, setV] = useState('')
  const price = parseMoney(v)
  return (
    <Sheet title="Valor livre" onClose={onClose}>
      <h2>Valor livre</h2>
      <span className="mut">Para vender algo que não está cadastrado. Não mexe no estoque.</span>
      <label className="field">Valor<span className="box">R$<input inputMode="decimal" autoFocus placeholder="0,00" value={v} onChange={e => setV(e.target.value)} /></span></label>
      <label className="field">Descrição (opcional)<span className="box"><input style={{ fontSize: 16, fontWeight: 500 }} placeholder="Ex.: peça avulsa" value={name} onChange={e => setName(e.target.value)} /></span></label>
      <button type="button" className="btn block" disabled={price <= 0} onClick={() => onAdd(name.trim() || 'Valor livre', price)}>Somar {price > 0 ? brl(price) : ''}</button>
    </Sheet>
  )
}
