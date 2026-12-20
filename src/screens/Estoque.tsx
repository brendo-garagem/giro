import { useState } from 'react'
import { Icon } from '../icons'
import { Meter, Photo, Sheet, Stepper } from '../ui'
import { addStock, isLow, type Product, type State } from '../store'
import { brl, brlShort } from '../format'

export function Estoque({ state, onOpen }: { state: State; onOpen: (id: string | 'new') => void }) {
  const [q, setQ] = useState(''); const [byQty, setByQty] = useState(false); const [refill, setRefill] = useState<Product | null>(null)
  const all = state.products.filter(p => !p.archived)
  const low = all.filter(isLow)
  const list = all.filter(p => p.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (byQty ? a.stock - b.stock : 0) || a.name.localeCompare(b.name))
  return (
    <div className="page">
      <div className="row between"><h1>Estoque</h1><button type="button" className="btn sm" onClick={() => onOpen('new')}><Icon name="plus" size={20} sw={2.4} />Produto</button></div>
      <div className="duo">
        <div className="a"><span style={{ color: '#6B4E00' }}>Peças</span><strong className="num">{all.reduce((s, p) => s + p.stock, 0)}</strong></div>
        <div className="b"><span style={{ color: '#D5DEFA' }}>Valor em estoque</span><strong className="num" style={{ fontSize: 30 }}>{brl(all.reduce((s, p) => s + p.stock * p.price, 0))}</strong></div>
      </div>
      {low.length > 0 && (
        <div className="col" style={{ gap: 10 }}>
          <span className="lbl">Precisa repor · {low.length}</span>
          <div className="hscroll">
            {low.map(p => (
              <div key={p.id} className="alert">
                <div style={{ position: 'relative' }}><Photo p={p} h={72} r={12} /><span className={'tag' + (p.stock ? ' low' : '')}>{p.stock ? `Só ${p.stock}` : 'Esgotado'}</span></div>
                <span className="ell" style={{ fontSize: 13, fontWeight: 600, padding: '0 4px' }}>{p.name}</span>
                <button type="button" className="btn ghost" style={{ height: 40, borderRadius: 12, fontSize: 13 }} onClick={() => setRefill(p)}>+ Repor</button>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="row">
        <label className="search"><Icon name="search" size={20} /><span className="sr">Buscar produto</span><input type="search" placeholder="Buscar produto" value={q} onChange={e => setQ(e.target.value)} /></label>
        <button type="button" className="round" style={{ width: 50, height: 50, background: byQty ? 'var(--tinta)' : '#fff', color: byQty ? '#fff' : 'inherit' }} aria-pressed={byQty} aria-label="Ordenar por menor estoque" onClick={() => setByQty(v => !v)}><Icon name="sort" size={20} /></button>
      </div>
      {all.length === 0 ? <div className="empty"><h2>Estoque vazio</h2><span className="mut">Cadastre o primeiro produto para começar a contar.</span><button type="button" className="btn" onClick={() => onOpen('new')}><Icon name="plus" sw={2.4} />Cadastrar produto</button></div> : (
        <div className="col" style={{ gap: 8 }}>
          {list.map(p => (
            <button key={p.id} type="button" className="prow" onClick={() => onOpen(p.id)}>
              <Photo p={p} h={56} w={56} r={14} />
              <span className="col grow" style={{ gap: 6 }}>
                <span className="ell" style={{ fontSize: 15, fontWeight: 600 }}>{p.name}</span>
                <span className="row" style={{ gap: 8 }}><span style={{ width: 64 }}><Meter value={p.stock} full={p.full} /></span><span className="num mut" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{brl(p.price)} cada</span></span>
              </span>
              <span className="col" style={{ alignItems: 'flex-end' }}><span className={'q num' + (isLow(p) ? ' low' : '')}>{p.stock}</span><span className="num mut" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>vale {brlShort(p.stock * p.price)}</span></span>
            </button>
          ))}
        </div>
      )}
      {refill && <Refill p={refill} onClose={() => setRefill(null)} />}
    </div>
  )
}

function Refill({ p, onClose }: { p: Product; onClose: () => void }) {
  const [n, setN] = useState(5)
  return (
    <Sheet title="Repor estoque" onClose={onClose}>
      <h2>Repor {p.name}</h2>
      <span className="mut">Hoje tem {p.stock}. Quantas peças chegaram?</span>
      <div style={{ alignSelf: 'center' }}><Stepper large value={n} min={1} label="na reposição" onChange={setN} /></div>
      <button type="button" className="btn block" onClick={() => { addStock(p.id, n); onClose() }}>Somar {n} · fica com {p.stock + n}</button>
    </Sheet>
  )
}
