import { useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { Lucro, Meter, Photo, Sheet, Stepper } from '../ui'
import { archiveProducts, artsOf, saveProduct, soldQty, type Product, type State, type Variation } from '../store'
import { brl, dayKey, ddmm, moneyInput, parseMoney } from '../format'
import { useVoltar } from '../voltar'

/** Reduz a foto para caber no armazenamento do aparelho (lado maior de 640 px). */
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file)
  const k = Math.min(1, 640 / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.72)
}
const REASON = { venda: 'vendeu', entrada: 'entrada', ajuste: 'ajuste', estorno: 'venda excluída' }

/** Cadastro do produto inteiro. Sem variações, tem uma foto e um estoque; com variações, cada uma tem os seus. */
export function Produto({ state, id, onClose }: { state: State; id?: string; onClose: () => void }) {
  const old = id ? state.products.find(p => p.id === id) : undefined
  const [arts] = useState<Product[]>(() => (old ? (old.group ? artsOf(state, old.group) : [old]) : []))
  const [name, setName] = useState(old?.group ?? old?.name ?? '')
  const [price, setPrice] = useState(moneyInput(old?.price)); const [cost, setCost] = useState(moneyInput(old?.cost))
  const [maxText, setMax] = useState(old?.max ? String(old.max) : '')
  const [rows, setRows] = useState<Row[]>(() => (arts.length ? arts.map(p => ({ key: p.id, id: p.id, art: p.group ? p.art ?? '' : undefined, stock: p.stock, photo: p.photo })) : [{ key: 'nova', stock: 1 }]))
  const many = rows[0].art !== undefined
  const patch = (key: string, v: Partial<Row>) => setRows(l => l.map(r => (r.key === key ? { ...r, ...v } : r)))
  // A primeira variação herda a foto e o estoque que o produto já tinha.
  const addRow = () => setRows(l => [...l.map(r => ({ ...r, art: r.art ?? '' })), { key: 'n' + Date.now(), art: '', stock: room === 0 ? 0 : 1 }])

  const pr = parseMoney(price), co = parseMoney(cost)
  const ids = arts.map(p => p.id)
  const today = state.sales.filter(s => dayKey(s.at) === dayKey(Date.now()))
  const todaySold = ids.reduce((s, i) => s + soldQty(today, i), 0)
  const moves = state.moves.filter(m => ids.includes(m.productId)).slice(-4).reverse()
  const pieces = rows.reduce((s, r) => s + r.stock, 0)
  // O máximo é do produto inteiro: o que uma variação usa deixa de caber nas outras.
  const max = Number(maxText) || undefined
  const room = max ? Math.max(0, max - pieces) : undefined
  const limit = (r: Row) => (room == null ? undefined : r.stock + room)

  const names = rows.map(r => (r.art ?? '').trim().toLowerCase())
  const clash = state.products.some(p => !p.archived && !ids.includes(p.id) && (p.group ?? p.name).toLowerCase() === name.trim().toLowerCase())
  const problem = !name.trim() ? 'Dê um nome ao produto.' : clash ? 'Já existe um produto com esse nome.' : pr <= 0 ? 'Coloque o preço de venda.'
    : rows.length > 1 && names.some(n => !n) ? 'Dê um nome a cada variação.' : new Set(names).size < names.length ? 'Há duas variações com o mesmo nome.'
    : max && pieces > max ? `São ${pieces} peças, mais que o máximo de ${max}. Aumente o máximo ou tire peças.` : null
  useVoltar(true, onClose)
  const save = () => {
    if (problem) return
    const kept = rows.map(r => r.id)
    saveProduct({ name: name.trim(), price: pr, cost: co || undefined, max, removed: ids.filter(i => !kept.includes(i)), rows: rows.map(({ id, art, stock, photo }) => ({ id, art: art?.trim() || undefined, stock, photo })) })
    onClose()
  }

  return (
    <div className="full" role="dialog" aria-modal="true" aria-label={old ? 'Editar produto' : 'Novo produto'}>
      <div className="page" style={{ paddingTop: 6 }}>
        <div className="row between">
          <button type="button" className="link" onClick={onClose}><Icon name="back" size={20} />Voltar</button>
          {old && <button type="button" className="link quiet" onClick={() => { if (confirm(`Arquivar “${old.group ?? old.name}”${arts.length > 1 ? ' e todas as variações' : ''}? Ele some do caixa e dos produtos, mas as vendas antigas continuam.`)) { archiveProducts(ids); onClose() } }}>Arquivar</button>}
        </div>
        {!many && (
          <div style={{ position: 'relative' }}>
            <Photo p={{ name: name || '?', photo: rows[0].photo }} h={210} r={26} />
            <PickPhoto className="pill" style={{ position: 'absolute', right: 12, top: 12, height: 40 }} label={rows[0].photo ? 'Trocar foto' : 'Adicionar foto'} onPick={photo => patch(rows[0].key, { photo })}><Icon name="camera" size={18} />{rows[0].photo ? 'Trocar foto' : 'Adicionar foto'}</PickPhoto>
          </div>
        )}
        <label><span className="sr">Nome do produto</span><input className="name-input" placeholder="Nome do produto" value={name} autoFocus={!old} onChange={e => setName(e.target.value)} /></label>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
          <label className="field">Preço de venda<span className="box">R$<input inputMode="decimal" placeholder="0,00" value={price} onChange={e => setPrice(e.target.value)} /></span></label>
          <label className="field">Custo (opcional)<span className="box">R$<input inputMode="decimal" placeholder="0,00" value={cost} onChange={e => setCost(e.target.value)} /></span></label>
        </div>
        {pr > 0 && co > 0 && <div className="card row" style={{ gap: 14, padding: '12px 16px 12px 12px' }}><Lucro price={pr} cost={co} sold={todaySold} /></div>}

        <div className="card row between" style={{ flexWrap: 'wrap' }}>
          <label className="col grow" style={{ gap: 2 }} htmlFor="max"><span style={{ fontSize: 15, fontWeight: 700 }}>Quantidade máxima</span><span className="mut" style={{ fontSize: 13 }}>{room == null ? (many ? 'Opcional. Dividida entre as variações' : 'Opcional') : room > 0 ? `${room === 1 ? 'Cabe' : 'Cabem'} mais ${room}${many ? ' entre as variações' : ''}` : pieces > max! ? 'Passou do máximo' : 'Completo'}</span></label>
          <input id="max" className="max-input num" inputMode="numeric" placeholder="–" maxLength={5} value={maxText} onChange={e => setMax(e.target.value.replace(/\D/g, ''))} />
          {max && <span style={{ flex: '1 0 100%' }}><Meter value={pieces} full={max} /></span>}
        </div>

        {many ? (
          <section className="col" style={{ gap: 10 }} aria-label="Variações">
            <div className="row between" style={{ alignItems: 'baseline', marginTop: 6 }}><h2>Variações <span className="mut">{rows.length}</span></h2><span className="mut num" style={{ fontSize: 13 }}>{pieces}{max ? ` de ${max}` : ''} {pieces === 1 && !max ? 'peça' : 'peças'}{pr > 0 ? ` · vale ${brl(pr * pieces)}` : ''}</span></div>
            {rows.map((r, i) => (
              <div key={r.key} className="card row" style={{ gap: 12, padding: 10 }}>
                <PickPhoto style={{ position: 'relative', borderRadius: 16 }} label={`${r.photo ? 'Trocar' : 'Adicionar'} foto da variação ${r.art || i + 1}`} onPick={photo => patch(r.key, { photo })}>
                  <Photo p={{ name: r.art || name || '?', photo: r.photo }} h={92} w={92} r={16} />
                  <span className="cam"><Icon name="camera" size={16} /></span>
                </PickPhoto>
                <span className="col grow" style={{ gap: 8 }}>
                  <input className="var-input" aria-label={`Nome da variação ${i + 1}`} placeholder="Ex.: Peixe, Azul, Grande" value={r.art ?? ''} autoFocus={!r.id && !r.art && i === rows.findIndex(x => !x.art)} onChange={e => patch(r.key, { art: e.target.value })} />
                  <span className="row between">
                    <span style={{ width: 132 }}><Stepper fill value={r.stock} max={limit(r)} label={`no estoque de ${r.art || 'variação ' + (i + 1)}`} onChange={stock => patch(r.key, { stock })} /></span>
                    {rows.length > 1 && <button type="button" className="round" aria-label={`Tirar a variação ${r.art || i + 1}`} title="Tirar variação" onClick={() => setRows(l => l.filter(x => x.key !== r.key))}><Icon name="trash" size={18} /></button>}
                  </span>
                </span>
              </div>
            ))}
          </section>
        ) : (
          <div className="card row between">
            <span className="col" style={{ gap: 2 }}><span style={{ fontSize: 15, fontWeight: 700 }}>Em estoque</span><span className="mut num" style={{ fontSize: 13 }}>{pr > 0 ? `Vale ${brl(pr * pieces)}` : 'Quantas peças você tem'}</span></span>
            <span style={{ width: 144 }}><Stepper fill value={rows[0].stock} max={limit(rows[0])} label="no estoque" onChange={stock => patch(rows[0].key, { stock })} /></span>
          </div>
        )}
        <button type="button" className="add-var" onClick={addRow}><Icon name="plus" size={20} sw={2.4} /><span className="col" style={{ gap: 1 }}><strong>Adicionar variação</strong>{!many && <span className="mut" style={{ fontSize: 13 }}>Desenhos, cores ou tamanhos, cada um com foto e estoque</span>}</span></button>

        {moves.length > 0 && (
          <div className="card col" style={{ gap: 10 }}>
            <span className="lbl">Últimos movimentos</span>
            {moves.map(m => { const a = arts.find(p => p.id === m.productId)?.art; return <div key={m.id} className="row between mut" style={{ fontSize: 13 }}><span>{ddmm(m.at)} · {REASON[m.reason]}{a ? ` · ${a}` : ''}</span><span className="num" style={{ fontWeight: 600, color: m.delta > 0 ? 'var(--cob)' : 'var(--alerta)' }}>{m.delta > 0 ? '+' : ''}{m.delta}</span></div> })}
          </div>
        )}
        <div className="col" style={{ gap: 8, marginTop: 'auto' }}>
          {problem && name.trim() && <span className="mut" role="status" style={{ fontSize: 14, textAlign: 'center' }}>{problem}</span>}
          <button type="button" className="btn block" disabled={!!problem} onClick={save}>{old ? 'Salvar' : 'Cadastrar produto'}</button>
        </div>
      </div>
    </div>
  )
}

type Row = Variation & { key: string }

function PickPhoto({ label, onPick, children, className, style }: { label: string; onPick: (photo: string) => void; children: ReactNode; className?: string; style?: CSSProperties }) {
  const camera = useRef<HTMLInputElement>(null), gallery = useRef<HTMLInputElement>(null)
  const [asking, setAsking] = useState(false)
  const picked = async (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(await shrink(f)) }
  // No celular pergunta de onde vem a foto; no computador abre direto a escolha de arquivo.
  const open = () => (matchMedia('(pointer: coarse)').matches ? setAsking(true) : gallery.current?.click())
  const from = (input: HTMLInputElement | null) => { input?.click(); setAsking(false) }
  return (<>
    <button type="button" className={className} style={style} aria-label={label} onClick={open}>{children}</button>
    <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={picked} />
    <input ref={gallery} type="file" accept="image/*" hidden onChange={picked} />
    {asking && createPortal(<Sheet title="Foto do produto" onClose={() => setAsking(false)}>
      <h2>Foto do produto</h2>
      <button type="button" className="btn block" onClick={() => from(camera.current)}><Icon name="camera" size={20} />Tirar foto</button>
      <button type="button" className="btn ghost block" onClick={() => from(gallery.current)}>Escolher da galeria</button>
    </Sheet>, document.body)}
  </>)
}
