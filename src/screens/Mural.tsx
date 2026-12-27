import { useLayoutEffect, useEffect, useRef, useState } from 'react'
import { Photo } from '../ui'
import { brl } from '../format'

export interface MuralItem { key: string; name: string; price: number; photo?: string; count: number; out: boolean }

// Altura ÷ largura de cada foto, medida uma vez. Os limites evitam uma foto muito comprida tomar a tela.
const measured = new Map<string, number>()
const clamp = (r: number) => Math.min(1.5, Math.max(0.75, r))
/** Sem foto, a altura varia pelo nome, para o mural não virar uma grade. */
const blank = (name: string) => [1, 1.25, 0.85][[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 3]

/** Produtos empilhados em colunas, cada foto na sua proporção. Cada item vai para a coluna mais curta, mantendo a ordem da lista. */
export function Mural({ items, onOpen }: { items: MuralItem[]; onOpen: (key: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [cols, setCols] = useState(2)
  const [, redraw] = useState(0)
  useLayoutEffect(() => {
    const fit = () => setCols(Math.max(2, Math.floor(box.current!.clientWidth / 210)))
    fit(); const o = new ResizeObserver(fit); o.observe(box.current!); return () => o.disconnect()
  }, [])
  const photos = items.map(i => i.photo).filter((p): p is string => !!p)
  useEffect(() => {
    let alive = true
    const missing = [...new Set(photos)].filter(p => !measured.has(p))
    if (missing.length) Promise.all(missing.map(src => new Promise<void>(done => {
      const img = new Image()
      img.onload = () => { measured.set(src, clamp(img.naturalHeight / img.naturalWidth || 1)); done() }
      img.onerror = () => { measured.set(src, 1); done() }
      img.src = src
    }))).then(() => { if (alive) redraw(n => n + 1) })
    return () => { alive = false }
  }, [photos.length, items])

  const ratio = (i: MuralItem) => (i.photo ? measured.get(i.photo) ?? 1 : blank(i.name))
  const stacks = Array.from({ length: cols }, () => ({ h: 0, items: [] as MuralItem[] }))
  for (const i of items) { const s = stacks.reduce((a, b) => (b.h < a.h - 0.01 ? b : a)); s.items.push(i); s.h += ratio(i) + 0.3 }

  return (
    <div ref={box} className="mural">
      {stacks.map((s, c) => (
        <div key={c}>
          {s.items.map(i => (
            <button key={i.key} type="button" className={'pin' + (i.count ? ' sel' : '') + (i.out ? ' out' : '')} aria-label={`Abrir ${i.name}, ${brl(i.price)}${i.count ? `, ${i.count} na venda` : i.out ? ', esgotado' : ''}`} onClick={() => onOpen(i.key)}>
              <span className="frame" style={{ aspectRatio: `1 / ${ratio(i)}` }}>
                <Photo p={i} h="100%" r={20} />
                {i.count > 0 ? <span className="tag in num">{i.count} na venda</span> : i.out && <span className="tag">Esgotado</span>}
              </span>
              <span className="cap"><span className="nm">{i.name}</span><span className="pr num">{brl(i.price)}</span></span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}
