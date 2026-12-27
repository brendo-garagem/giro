import { useState } from 'react'
import { Icon } from '../icons'
import { Lucro, Meter, Photo, Sheet, Stepper } from '../ui'
import { addStock, isLow, roomFor, soldQty, type Product, type State } from '../store'
import { brl, brlShort, dayKey } from '../format'

export function Estoque({ state, onOpen }: { state: State; onOpen: (id: string | 'new') => void }) {
  const [q, setQ] = useState(''); const [byQty, setByQty] = useState(false); const [refill, setRefill] = useState<Product | null>(null)
  const all = state.products.filter(p => !p.archived)
  const low = all.filter(isLow)
  // Um item por produto: as variações ficam dentro dele.
  const groups = new Map<string, Product[]>()
  for (const p of all) { const k = p.group ? 'g:' + p.group : p.id; groups.set(k, [...(groups.get(k) ?? []), p]) }
  const today = state.sales.filter(s => dayKey(s.at) === dayKey(Date.now()))
  const term = q.trim().toLowerCase()
  const list = [...groups].filter(([, arts]) => arts.some(p => p.name.toLowerCase().includes(term)))
    .map(([key, arts]) => ({ key, arts, name: arts.length > 1 ? arts[0].group! : arts[0].name, stock: arts.reduce((s, p) => s + p.stock, 0), max: arts[0].max }))
    .sort((a, b) => (byQty ? a.stock - b.stock : 0) || a.name.localeCompare(b.name))
  return (
    <div className="page">
      <div className="row between"><h1>Produtos</h1><button type="button" className="btn sm" onClick={() => onOpen('new')}><Icon name="plus" size={20} sw={2.4} />Produto</button></div>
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
      {all.length === 0 ? <div className="empty"><h2>Nenhum produto ainda</h2><span className="mut">Cadastre o primeiro produto para começar a contar.</span><button type="button" className="btn" onClick={() => onOpen('new')}><Icon name="plus" sw={2.4} />Cadastrar produto</button></div> : (
        <div className="plist">
          {list.map(({ key, arts, name, stock, max }) => (
            <button key={key} type="button" className="prow" onClick={() => onOpen(arts[0].id)}>
              <Photo p={{ name, photo: arts.find(p => p.photo)?.photo }} h={104} w={104} r={16} />
              <span className="col grow pbody">
                <span className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
                  <span className="col grow" style={{ gap: 3 }}><span className="pname">{name}</span><span className="num mut" style={{ fontSize: 13 }}>{brl(arts[0].price)}{arts.length > 1 ? ` · ${arts.length}\u00a0variações` : ''}</span></span>
                  {!!arts[0].cost && <span className="gain"><Lucro size={44} price={arts[0].price} cost={arts[0].cost} sold={arts.reduce((s, p) => s + soldQty(today, p.id), 0)} /></span>}
                </span>
                <span className="col" style={{ gap: 6 }}>
                  <span className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
                    <span className={'q num' + (isLow({ stock }) ? ' low' : '')}>{stock}<small>{max ? `/${max}` : stock === 1 ? ' peça' : ' peças'}</small></span>
                    <span className="num mut" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>vale {brlShort(stock * arts[0].price)}</span>
                  </span>
                  {!!max && <Meter value={stock} full={max} />}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      {refill && <Refill p={refill} room={roomFor(state, refill)} onClose={() => setRefill(null)} />}
    </div>
  )
}

function Refill({ p, room, onClose }: { p: Product; room?: number; onClose: () => void }) {
  const [n, setN] = useState(Math.min(5, room ?? 5))
  return (
    <Sheet title="Repor estoque" onClose={onClose}>
      <h2>Repor {p.name}</h2>
      <span className="mut">Hoje tem {p.stock}. {room === 0 ? `O produto já está no máximo de ${p.max} peças. Para repor, aumente o máximo no cadastro.` : `Quantas peças chegaram?${room != null ? ` ${room === 1 ? 'Cabe' : 'Cabem'} mais ${room} no máximo do produto.` : ''}`}</span>
      {room !== 0 && <><div style={{ alignSelf: 'center' }}><Stepper large value={n} min={1} max={room} label="na reposição" onChange={setN} /></div>
      <button type="button" className="btn block" onClick={() => { addStock(p.id, n); onClose() }}>Somar {n} · fica com {p.stock + n}</button></>}
    </Sheet>
  )
}
