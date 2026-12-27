import { ReactNode, useEffect, useRef, useState } from 'react'
import { Icon } from './icons'
import type { Product } from './store'
import { brl } from './format'
import { useVoltar } from './voltar'

const TINTS = ['#F7DCD0', '#FBEBC2', '#DCE3F3', '#E4E9F6', '#EFE6D3', '#DDE6F5']
const tintOf = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]

/** Foto do produto; sem foto, mostra a inicial sobre o padrão de azulejo. */
export function Photo({ p, h, w, r = 15 }: { p: Pick<Product, 'name' | 'photo'>; h: number | '100%'; w?: number; r?: number }) {
  return (
    <div className="photo" style={{ height: h, width: w ?? '100%', borderRadius: r, backgroundColor: tintOf(p.name), fontSize: h === '100%' ? 64 : Math.min(h, w ?? h) * 0.5 }}>
      {p.photo ? <img src={p.photo} alt="" /> : (p.name.trim()[0] ?? '?').toUpperCase()}
    </div>
  )
}

export function Stepper({ value, onChange, label, large, fill, min = 0, max }: { value: number; onChange: (v: number) => void; label: string; large?: boolean; fill?: boolean; min?: number; max?: number }) {
  return (
    <span className={'stepper' + (large ? ' lg' : '') + (fill ? ' fill' : '')}>
      <button type="button" aria-label={`Tirar 1 ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Icon name="minus" size={18} sw={2.4} /></button>
      <b className="num">{value}</b>
      <button type="button" className="p" aria-label={`Somar 1 ${label}`} disabled={max != null && value >= max} onClick={() => onChange(value + 1)}><Icon name="plus" size={18} sw={2.6} /></button>
    </span>
  )
}

export function Meter({ value, full }: { value: number; full: number }) {
  const pct = full > 0 ? Math.min(100, Math.round((value * 100) / full)) : 0
  return <span className={'meter' + (value <= 2 ? ' low' : '')}><i style={{ width: pct + '%' }} /></span>
}

/** Margem e lucro por peça, com o que já rendeu hoje. Usado no produto e na lista; some quando não há custo. */
export function Lucro({ price, cost, sold, size = 64 }: { price: number; cost?: number; sold: number; size?: number }) {
  if (!cost || price <= 0) return null
  const each = price - cost, pct = Math.round((each * 100) / price), C = 2 * Math.PI * 26, small = size < 60
  const color = each < 0 ? 'var(--alerta)' : 'var(--cob)'
  return (<>
    <span style={{ position: 'relative', display: 'flex', flex: 'none' }}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--linha)" strokeWidth="8" />{each > 0 && <circle cx="32" cy="32" r="26" fill="none" stroke="var(--cob)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(C * pct) / 100} ${C}`} transform="rotate(-90 32 32)" />}</svg>
      <span className="num" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: small ? 11 : 14, fontWeight: 700 }}>{pct}%</span>
    </span>
    <span className="col grow info" style={{ gap: 2 }}><span className="num" style={{ fontSize: small ? 13 : 15, fontWeight: 700 }}>{each < 0 ? 'Prejuízo' : 'Lucro'} de {brl(Math.abs(each))} por peça</span>
      {sold > 0 && <span className="mut" style={{ fontSize: small ? 12 : 13 }}>Hoje vendeu {sold} e {each < 0 ? 'perdeu' : 'lucrou'} <strong className="num" style={{ color: small ? 'inherit' : color }}>{brl(Math.abs(each * sold))}</strong></span>}</span>
  </>)
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useVoltar(true, onClose)
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="scrim" onClick={e => e.target === e.currentTarget && onClose()}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <span className="grab" />
        {children}
      </section>
    </div>
  )
}

/** Deslizar para confirmar: evita cobrar sem querer. Enter ou espaço também confirmam. */
export function Swipe({ label, onConfirm, disabled }: { label: string; onConfirm: () => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [x, setX] = useState(0)
  const start = useRef<number | null>(null)
  const max = () => (ref.current?.clientWidth ?? 300) - 64
  return (
    <div ref={ref} className="swipe" role="button" tabIndex={0} aria-label={label} aria-disabled={disabled} style={{ opacity: disabled ? 0.45 : 1 }}
      onKeyDown={e => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onConfirm() } }}
      onPointerDown={e => { if (disabled) return; start.current = e.clientX - x; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={e => { if (start.current != null) setX(Math.max(0, Math.min(max(), e.clientX - start.current))) }}
      onPointerUp={() => { if (start.current == null) return; start.current = null; if (x > max() * 0.7) onConfirm(); setX(0) }}
      onPointerCancel={() => { start.current = null; setX(0) }}>
      <span className="thumb" style={{ transform: `translateX(${x}px)` }}><Icon name="next" size={24} sw={2.6} /></span>
      <span style={{ opacity: 1 - x / (max() || 1) }}>{label} »</span>
    </div>
  )
}

export function Bars({ data, height, values }: { data: { label: string; value: number }[]; height: number; values?: boolean }) {
  const mx = Math.max(1, ...data.map(d => d.value))
  // Com muitas colunas, mostra só parte dos rótulos para o gráfico caber no cartão.
  const step = Math.ceil(data.length / (values ? 12 : 6))
  return (
    <span className="bars" style={{ height: height + (values ? 34 : 18) }}>
      {data.map((d, i) => (
        <span key={i}>
          {values && d.value > 0 && <b className="num">{Math.round(d.value / 100)}</b>}
          <i className={d.value === mx && d.value > 0 ? 'hi' : ''} style={{ height: Math.round((d.value * height) / mx) }} />
          {i % step === 0 ? d.label : '\u00a0'}
        </span>
      ))}
    </span>
  )
}
