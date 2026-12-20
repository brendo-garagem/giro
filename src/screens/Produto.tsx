import { useRef, useState } from 'react'
import { Icon } from '../icons'
import { Meter, Photo, Stepper } from '../ui'
import { archiveProduct, saveProduct, soldQty, type State } from '../store'
import { brl, dayKey, ddmm, moneyInput, parseMoney } from '../format'

/** Reduz a foto para caber no armazenamento do aparelho (lado maior de 640 px). */
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file)
  const k = Math.min(1, 640 / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.72)
}
const REASON = { venda: 'vendeu', entrada: 'entrada', ajuste: 'ajuste', estorno: 'venda desfeita' }

export function Produto({ state, id, onClose }: { state: State; id?: string; onClose: () => void }) {
  const old = id ? state.products.find(p => p.id === id) : undefined
  const [name, setName] = useState(old?.name ?? '')
  const [price, setPrice] = useState(moneyInput(old?.price))
  const [cost, setCost] = useState(moneyInput(old?.cost))
  const [stock, setStock] = useState(old?.stock ?? 1)
  const [photo, setPhoto] = useState(old?.photo)
  const file = useRef<HTMLInputElement>(null)
  const pr = parseMoney(price), co = parseMoney(cost)
  const margin = pr > 0 && co > 0 ? Math.round(((pr - co) * 100) / pr) : null
  const C = 2 * Math.PI * 26
  const todaySold = old ? soldQty(state.sales.filter(s => dayKey(s.at) === dayKey(Date.now())), old.id) : 0
  const moves = old ? state.moves.filter(m => m.productId === old.id).slice(-4).reverse() : []
  const valid = name.trim().length > 0 && pr > 0
  const save = () => { if (!valid) return; saveProduct({ id: old?.id, name: name.trim(), price: pr, cost: co || undefined, stock, photo }); onClose() }

  return (
    <div className="full" role="dialog" aria-modal="true" aria-label={old ? 'Editar produto' : 'Novo produto'}>
      <div className="page" style={{ paddingTop: 6 }}>
        <div className="row between">
          <button type="button" className="link" onClick={onClose}><Icon name="back" size={20} />Voltar</button>
          {old && <button type="button" className="link quiet" onClick={() => { if (confirm(`Arquivar “${old.name}”? Ele some do caixa e do estoque, mas as vendas antigas continuam.`)) { archiveProduct(old.id); onClose() } }}>Arquivar</button>}
        </div>
        <div style={{ position: 'relative' }}>
          <Photo p={{ name: name || '?', photo }} h={210} r={26} />
          <button type="button" className="pill" style={{ position: 'absolute', right: 12, top: 12, height: 40 }} onClick={() => file.current?.click()}><Icon name="camera" size={18} />{photo ? 'Trocar foto' : 'Adicionar foto'}</button>
          <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={async e => { const f = e.target.files?.[0]; if (f) setPhoto(await shrink(f)) }} />
        </div>
        <label><span className="sr">Nome do produto</span><input className="name-input" placeholder="Nome do produto" value={name} autoFocus={!old} onChange={e => setName(e.target.value)} /></label>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
          <label className="field">Preço de venda<span className="box">R$<input inputMode="decimal" placeholder="0,00" value={price} onChange={e => setPrice(e.target.value)} /></span></label>
          <label className="field">Custo (opcional)<span className="box">R$<input inputMode="decimal" placeholder="0,00" value={cost} onChange={e => setCost(e.target.value)} /></span></label>
        </div>
        {margin != null && (
          <div className="card row" style={{ gap: 14, padding: '12px 16px 12px 12px' }}>
            <span style={{ position: 'relative', display: 'flex' }}>
              <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--linha)" strokeWidth="8" /><circle cx="32" cy="32" r="26" fill="none" stroke="var(--cob)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(C * Math.max(0, margin)) / 100} ${C}`} transform="rotate(-90 32 32)" /></svg>
              <span className="num" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700 }}>{margin}%</span>
            </span>
            <span className="col grow" style={{ gap: 2 }}><span style={{ fontSize: 15, fontWeight: 700 }}>Lucro de {brl(pr - co)} por peça</span>
              {todaySold > 0 && <span className="mut" style={{ fontSize: 13 }}>Hoje vendeu {todaySold} e lucrou <strong className="num" style={{ color: 'var(--cob)' }}>{brl((pr - co) * todaySold)}</strong></span>}</span>
          </div>
        )}
        <div className="card col" style={{ gap: 12 }}>
          <div className="row between">
            <span className="col" style={{ gap: 2 }}><span style={{ fontSize: 15, fontWeight: 700 }}>Em estoque</span><span className="mut num" style={{ fontSize: 13 }}>{pr > 0 ? `Vale ${brl(pr * stock)}` : 'Quantas peças você tem'}</span></span>
            <Stepper large value={stock} label="no estoque" onChange={setStock} />
          </div>
          {old && <Meter value={stock} full={Math.max(old.full, stock)} />}
          {moves.map(m => <div key={m.id} className="row between mut" style={{ fontSize: 13 }}><span>{ddmm(m.at)} · {REASON[m.reason]}</span><span className="num" style={{ fontWeight: 600, color: m.delta > 0 ? 'var(--cob)' : 'var(--alerta)' }}>{m.delta > 0 ? '+' : ''}{m.delta}</span></div>)}
        </div>
        <button type="button" className="btn block" style={{ marginTop: 'auto' }} disabled={!valid} onClick={save}>{old ? 'Salvar' : 'Cadastrar produto'}</button>
      </div>
    </div>
  )
}
