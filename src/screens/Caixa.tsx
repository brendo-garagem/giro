import { useMemo, useState } from 'react'
import { Icon } from '../icons'
import { Bars, Photo, Sheet, Stepper } from '../ui'
import { isLow, loadExamples, soldQty, sumItems, sumTotal, type Product, type State } from '../store'
import { addDays, brl, dayKey, parseMoney } from '../format'
import type { CartLine } from '../App'
import { Contador, HoraDeMudar, Saldo } from './Dia'
import { Mural } from './Mural'

export function hourBuckets(sales: State['sales']) {
  const hours = sales.map(s => new Date(s.at).getHours())
  const from = Math.min(8, ...hours), to = Math.max(13, ...hours)
  return Array.from({ length: to - from + 1 }, (_, i) => ({ label: from + i + 'h', value: sumTotal(sales.filter(s => new Date(s.at).getHours() === from + i)) }))
}

export function Caixa({ state, cart, setQty, total, onCharge, onTotal, onNewProduct, onPlace }: {
  state: State; cart: CartLine[]; total: number; setQty: (l: Omit<CartLine, 'qty'>, q: number) => void; onCharge: () => void; onTotal: () => void; onNewProduct: () => void; onPlace: () => void
}) {
  const [q, setQ] = useState(''); const [byName, setByName] = useState(false); const [free, setFree] = useState(false)
  const now = new Date()
  const today = state.sales.filter(s => dayKey(s.at) === dayKey(now))
  const lastWeek = sumTotal(state.sales.filter(s => dayKey(s.at) === dayKey(addDays(now, -7))))
  const dayTotal = sumTotal(today)
  const delta = lastWeek > 0 ? Math.round(((dayTotal - lastWeek) * 100) / lastWeek) : null
  const [open, setOpen] = useState<string | null>(null)
  // As artes do mesmo produto aparecem num cartão só; a escolha de cada uma é feita ao abrir o produto.
  const products = useMemo(() => {
    const cards = new Map<string, Product[]>()
    for (const p of state.products) if (!p.archived) { const k = p.group ? 'g:' + p.group : p.id; cards.set(k, [...(cards.get(k) ?? []), p]) }
    const term = q.trim().toLowerCase()
    return [...cards].map(([key, arts]) => ({ key, arts, name: arts.length > 1 ? arts[0].group! : arts[0].name, sold: arts.reduce((s, p) => s + soldQty(state.sales, p.id), 0) }))
      .filter(c => c.arts.some(p => p.name.toLowerCase().includes(term)))
      .sort((a, b) => (byName ? 0 : b.sold - a.sold) || a.name.localeCompare(b.name))
  }, [state, q, byName])
  const opened = products.find(c => c.key === open)
  const inCart = (id: string) => cart.find(l => l.key === id)?.qty ?? 0

  return (
    <div className="page with-timer">
      <Contador state={state} onPlace={onPlace} />
      <span className="logo m-only">giro</span>
      <HoraDeMudar state={state} />
      <button type="button" className="hero" onClick={onTotal} aria-label={`Vendido hoje: ${brl(dayTotal)}. Ver finanças`}>
        <span className="row between"><span className="sub">Vendido hoje</span>
          {delta != null && <span className="delta"><Icon name={delta >= 0 ? 'up' : 'down'} size={16} sw={2.8} />{Math.abs(delta)}% vs. semana passada</span>}</span>
        <span className="big num">{brl(dayTotal)}</span>
        <span className="row between" style={{ alignItems: 'flex-end' }}>
          <span className="sub">{today.length} {today.length === 1 ? 'venda' : 'vendas'} · {sumItems(today)} {sumItems(today) === 1 ? 'peça' : 'peças'}</span>
          <span style={{ width: 160 }}><Bars data={hourBuckets(today)} height={30} /></span>
        </span>
      </button>
      <Saldo state={state} />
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
        <Mural onOpen={setOpen} items={products.map(({ key, arts, name }) => ({
          key, name, price: arts[0].price, photo: arts.find(x => x.photo)?.photo,
          count: arts.reduce((s, x) => s + inCart(x.id), 0), out: arts.every(x => x.stock === 0),
        }))} />
      )}
      {opened && <Escolher name={opened.name} arts={opened.arts} inCart={inCart} setQty={setQty} onClose={() => setOpen(null)} />}
      {free && <FreeValue onClose={() => setFree(false)} onAdd={(name, price) => { setQty({ key: 'livre-' + Date.now(), name, price }, 1); setFree(false) }} />}
    </div>
  )
}

const lineOf = (p: Product) => ({ key: p.id, productId: p.id, name: p.name, price: p.price })

/** Produto aberto no caixa: escolhe quantas peças de cada variação entram na venda. */
function Escolher({ name, arts, inCart, setQty, onClose }: { name: string; arts: Product[]; inCart: (id: string) => number; setQty: (l: Omit<CartLine, 'qty'>, q: number) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const many = arts.length > 1
  const shown = arts.filter(p => (p.art ?? '').toLowerCase().includes(q.trim().toLowerCase()))
  const n = arts.reduce((s, p) => s + inCart(p.id), 0), value = arts.reduce((s, p) => s + inCart(p.id) * p.price, 0)
  return (
    <Sheet title={name} onClose={onClose}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <span className="col grow" style={{ gap: 4 }}><h2>{name}</h2><span className="num" style={{ fontSize: 18, fontWeight: 800, color: 'var(--cob)' }}>{brl(arts[0].price)}</span></span>
        <button type="button" className="round" aria-label="Fechar" onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      {!many && <Photo p={arts[0]} h={200} r={22} />}
      <div className="col" style={{ gap: 8 }}>
        {arts.length > 5
          ? <label className="search" style={{ flex: 'none' }}><Icon name="search" size={20} /><span className="sr">Buscar variação</span><input type="search" placeholder={`Buscar entre ${arts.length} variações`} value={q} onChange={e => setQ(e.target.value)} /></label>
          : many && <span className="lbl">Escolha as variações</span>}
        {shown.length === 0 && <span className="mut" style={{ padding: '12px 4px' }}>Nenhuma variação com “{q}”.</span>}
        {shown.map(p => { const left = p.stock - inCart(p.id); return (
          <div key={p.id} className="card row" style={{ gap: 12, padding: 10, borderRadius: 20, opacity: p.stock ? 1 : 0.55 }}>
            {many && <Photo p={{ name: p.art ?? p.name, photo: p.photo }} h={60} w={60} r={14} />}
            <span className="col grow" style={{ gap: 2, paddingLeft: many ? 0 : 6 }}>
              <span style={{ fontSize: 15, fontWeight: 700 }}>{many ? p.art ?? 'Sem nome' : 'Quantidade'}</span>
              <span className={p.stock && isLow({ stock: left }) ? 'low-t num' : 'stk num'}>{p.stock ? `${left} em estoque` : 'Esgotado'}</span>
            </span>
            {p.stock > 0 && <span style={{ width: 132, flex: 'none' }}><Stepper fill value={inCart(p.id)} max={p.stock} label={p.name} onChange={v => setQty(lineOf(p), v)} /></span>}
          </div>
        ) })}
      </div>
      <button type="button" className="btn block stick" onClick={onClose}>{n ? `Pronto · ${n} ${n === 1 ? 'peça' : 'peças'} · ${brl(value)}` : 'Voltar ao caixa'}</button>
    </Sheet>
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
