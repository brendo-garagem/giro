import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Icon } from '../icons'
import { Photo } from '../ui'
import { placesOf, removePlace, savePlace, sumItems, sumTotal, type Place, type State } from '../store'
import { addDays, brl, brlShort, ddmm, dur, startOfDay, toneOf } from '../format'
import { distance, gpsAvailable, locate } from '../gps'
import { useVoltar } from '../voltar'
import { findAddress, nextAt, placeStats, type Found, type Metric, type Stats } from '../lugares'
import { Colunas } from './Colunas'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const DIAS3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const RIO: L.LatLngBoundsExpression = [[-23.40, -44.60], [-22.30, -42.60]]
type Period = '30' | '90' | 'tudo'
type Draft = { id?: string; name: string; area: string; dow: string; lat?: number; lng?: number }
const METRICS: [Metric, string][] = [['total', 'Total'], ['dia', 'Por dia'], ['hora', 'Por hora']]
const n1 = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`
const compact = (c: number) => (c >= 100000 ? (c / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : Math.round(c / 100).toLocaleString('pt-BR'))

export function Mapa({ state }: { state: State }) {
  const [period, setPeriod] = useState<Period>('tudo')
  const [dow, setDow] = useState<number | null>(null)
  const [metric, setMetric] = useState<Metric>('total')
  const [sel, setSel] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const top = useRef<HTMLDivElement>(null)

  const places = placesOf(state)
  const from = period === 'tudo' ? 0 : +addDays(startOfDay(new Date()), -Number(period))
  const rows = useMemo(() => places.map(p => placeStats(state, p, from, dow)).sort((a, b) => b[metric] - a[metric] || b.total - a.total), [state, from, dow, metric])
  const known = new Set(rows.flatMap(r => r.sales.map(s => s.id)))
  const outside = state.sales.filter(s => s.at >= from && (dow == null || new Date(s.at).getDay() === dow) && !known.has(s.id))
  const all = rows.reduce((t, r) => t + r.total, 0) + sumTotal(outside), max = Math.max(1, ...rows.map(r => r[metric]))
  const dows = [...new Set([...places.flatMap(p => (p.dow == null ? [] : [p.dow])), ...state.sales.map(s => new Date(s.at).getDay())])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
  const open = rows.find(r => r.p.id === sel)
  const show = (id: string | null) => { setSel(id); top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }
  useVoltar(sel !== null, () => show(null))
  useVoltar(draft !== null, () => setDraft(null))
  const edit = (p: Place) => setDraft({ id: p.id, name: p.name, area: p.area, dow: p.dow == null ? '' : String(p.dow), lat: p.lat, lng: p.lng })

  return (
    <div className="mapa" ref={top}>
      <Tela rows={rows} metric={metric} max={max} sel={sel} draft={draft} onPick={show} onPoint={(lat, lng) => setDraft(d => d && { ...d, lat, lng })} />
      <section className="map-panel" aria-label={draft ? 'Cadastro do lugar' : open ? open.p.name : 'Lugares'}>
        {draft ? <Editor draft={draft} setDraft={setDraft} onDone={id => { setDraft(null); setSel(id) }} />
          : open ? <Detalhe r={open} all={all} state={state} onBack={() => show(null)} onEdit={() => edit(open.p)} />
          : (<>
            <div className="row between"><h1>Mapa</h1><button type="button" className="btn sm" onClick={() => setDraft({ name: '', area: '', dow: '' })}><Icon name="plus" size={20} sw={2.4} />Lugar</button></div>
            <div className="seg" role="group" aria-label="Período">{([['30', '30 dias'], ['90', '90 dias'], ['tudo', 'Tudo']] as [Period, string][]).map(([id, l]) => <button key={id} type="button" aria-pressed={period === id} onClick={() => setPeriod(id)}>{l}</button>)}</div>
            {dows.length > 1 && <div className="picks small white" role="group" aria-label="Dia da semana"><button type="button" aria-pressed={dow == null} onClick={() => setDow(null)}>Todos os dias</button>{dows.map(d => <button key={d} type="button" aria-label={DIAS[d]} aria-pressed={dow === d} onClick={() => setDow(d)}>{DIAS3[d]}</button>)}</div>}
            {places.length === 0 ? (
              <div className="empty" style={{ padding: '28px 0' }}><h2>Nenhum lugar ainda</h2><span className="mut">Cadastre onde você vende para ver qual ponto rende mais.</span><button type="button" className="btn" onClick={() => setDraft({ name: '', area: '', dow: '' })}><Icon name="plus" sw={2.4} />Cadastrar lugar</button></div>
            ) : (
              <div className="card col" style={{ gap: 6, padding: 12 }}>
                <div className="row between" style={{ padding: '2px 4px 6px', flexWrap: 'wrap', gap: '4px 12px' }}><h2 style={{ fontSize: 17 }}>Onde rende mais</h2><div className="tabs" role="group" aria-label="Comparar por">{METRICS.map(([id, l]) => <button key={id} type="button" aria-pressed={metric === id} onClick={() => setMetric(id)}>{l}</button>)}</div></div>
                {rows.map((r, i) => (
                  <button key={r.p.id} type="button" className="place-row" onClick={() => show(r.p.id)}>
                    <span className={'stepn ' + (r[metric] ? toneOf(r.p) : 'none')}>{i + 1}</span>
                    <span className="col grow" style={{ gap: 5, minWidth: 0 }}>
                      <span className="row between" style={{ fontSize: 15, gap: 8 }}><strong className="ell grow">{r.p.name}</strong><strong className="num" style={{ whiteSpace: 'nowrap' }}>{r[metric] ? brl(r[metric]) : '–'}</strong></span>
                      <span className={'meter ' + toneOf(r.p)}><i style={{ width: Math.round((r[metric] * 100) / max) + '%' }} /></span>
                      <span className="mut num" style={{ fontSize: 12 }}>{r.days.length === 0 ? 'Nenhuma feira neste período' : metric === 'hora' ? (r.ms ? `${dur(r.ms)} de trabalho` : 'Sem tempo marcado no contador') : `${n1(r.days.length, 'dia', 'dias')} · ${n1(r.sales.length, 'venda', 'vendas')}`}</span>
                    </span>
                    <Icon name="next" size={16} />
                  </button>
                ))}
                {outside.length > 0 && <span className="mut num" style={{ fontSize: 12, padding: '4px 4px 2px' }}>Mais {n1(outside.length, 'venda', 'vendas')} fora desses lugares: {brl(sumTotal(outside))}.</span>}
              </div>
            )}
          </>)}
      </section>
    </div>
  )
}

/** O mapa em si: uma bolha por lugar, maior e com o valor de quem vende mais. */
function Tela({ rows, metric, max, sel, draft, onPick, onPoint }: { rows: Stats[]; metric: Metric; max: number; sel: string | null; draft: Draft | null; onPick: (id: string) => void; onPoint: (lat: number, lng: number) => void }) {
  const el = useRef<HTMLDivElement>(null), map = useRef<L.Map>(), layer = useRef<L.LayerGroup>()
  const cb = useRef({ onPick, onPoint, drafting: !!draft }); cb.current = { onPick, onPoint, drafting: !!draft }
  /** No computador o painel cobre a esquerda do mapa; o enquadramento desconta essa faixa. */
  const pad = (): L.FitBoundsOptions => ({ paddingTopLeft: el.current!.offsetWidth >= 700 ? [470, 90] : [60, 80], paddingBottomRight: el.current!.offsetWidth >= 700 ? [90, 90] : [60, 70], maxZoom: 15 })

  useEffect(() => {
    const m = L.map(el.current!, { maxBounds: RIO, maxBoundsViscosity: 1, minZoom: 9, zoomControl: false }).setView([-22.93, -43.19], 13)
    L.control.zoom({ position: 'topright' }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m)
    layer.current = L.layerGroup().addTo(m); map.current = m
    m.on('click', e => { if (cb.current.drafting) cb.current.onPoint(e.latlng.lat, e.latlng.lng) })
    const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(el.current!)
    return () => { ro.disconnect(); m.remove() }
  }, [])

  useEffect(() => {
    const g = layer.current!; g.clearLayers()
    for (const r of rows) {
      if (draft?.id === r.p.id) continue
      const v = r[metric], size = v ? Math.round(46 + 44 * Math.sqrt(v / max)) : 26, on = sel === r.p.id
      // Com um vizinho logo ao sul, o nome vai para cima, senão a outra bolha o cobre.
      const up = rows.some(o => o.p.id !== r.p.id && o.p.lat < r.p.lat && distance(o.p, r.p) < 6000)
      const box = document.createElement('div'); box.className = 'bub'
      const val = document.createElement('b'); val.textContent = v ? compact(v) : ''; if (v) { const cur = document.createElement('small'); cur.textContent = 'R$'; box.append(cur) }
      const name = document.createElement('span'); name.textContent = r.p.name; box.append(val, name)
      L.marker([r.p.lat, r.p.lng], { title: `${r.p.name}: ${v ? brlShort(v) : 'sem vendas'}`, alt: r.p.name, zIndexOffset: on ? 5000 : 0, icon: L.divIcon({ className: `bubble ${toneOf(r.p)}${v ? '' : ' none'}${up ? ' up' : ''}${on ? ' on' : ''}${draft || (sel && !on) ? ' dim' : ''}`, html: box, iconSize: [size, size] }) })
        .on('click', () => { if (!cb.current.drafting) cb.current.onPick(r.p.id) }).addTo(g)
    }
    if (draft?.lat != null) {
      const pin = L.marker([draft.lat, draft.lng!], { draggable: true, zIndexOffset: 9000, title: 'Arraste para ajustar', icon: L.divIcon({ className: 'drop', html: '<i></i>', iconSize: [40, 40], iconAnchor: [20, 44] }) }).addTo(g)
      pin.on('dragend', () => { const p = pin.getLatLng(); cb.current.onPoint(p.lat, p.lng) })
    }
  }, [rows, metric, max, sel, draft?.id, draft?.lat, draft?.lng, !!draft])

  // Enquadra todos os lugares, ou só o escolhido.
  const one = rows.find(r => r.p.id === sel)?.p, spots = rows.map(r => r.p.lat + ',' + r.p.lng).sort().join('|')
  useEffect(() => {
    const pts = one ? [one] : rows.map(r => r.p); if (!pts.length || draft) return
    map.current!.invalidateSize()
    map.current!.fitBounds(L.latLngBounds(pts.map(p => [p.lat, p.lng] as [number, number])), pad())
  }, [one?.id, spots])
  // Ponto escolhido na busca ou no GPS pode estar fora da tela: leva o mapa até ele.
  useEffect(() => {
    if (draft?.lat == null || map.current!.getBounds().pad(-0.15).contains([draft.lat, draft.lng!])) return
    map.current!.fitBounds(L.latLngBounds([[draft.lat, draft.lng!]]), { ...pad(), maxZoom: 16 })
  }, [draft?.lat, draft?.lng])

  return <div className={'map big' + (draft ? ' picking' : '')}><div ref={el} style={{ height: '100%' }} />{draft && draft.lat == null && <span className="map-hint">Toque no mapa para marcar o ponto</span>}</div>
}

/** Tudo sobre um lugar: quanto rende, em que horas, o que sai mais e como foram as últimas feiras. */
function Detalhe({ r, all, state, onBack, onEdit }: { r: Stats; all: number; state: State; onBack: () => void; onEdit: () => void }) {
  const next = nextAt(r.p), away = next ? Math.round((+next - +startOfDay(new Date())) / 864e5) : 0
  const hours = r.sales.map(s => new Date(s.at).getHours()), h0 = Math.min(...hours), h1 = Math.max(...hours)
  const items = Object.values(r.sales.flatMap(s => s.items).reduce<Record<string, { name: string; id?: string; qty: number; total: number }>>((m, i) => { const k = i.productId ?? i.name; const x = m[k] ?? { name: i.name, id: i.productId, qty: 0, total: 0 }; x.qty += i.qty; x.total += i.qty * i.price; m[k] = x; return m }, {})).sort((a, b) => b.total - a.total).slice(0, 3)
  const best = Math.max(0, ...r.days.map(d => sumTotal(d.sales)))
  return (<>
    <div className="row">
      <button type="button" className="round white" aria-label="Voltar para todos os lugares" onClick={onBack}><Icon name="back" size={20} /></button>
      <span className="col grow" style={{ gap: 1, minWidth: 0 }}><h2 className="ell">{r.p.name}</h2><span className="mut ell" style={{ fontSize: 13 }}>{[r.p.area !== r.p.name && r.p.area, r.p.dow != null && `${DIAS[r.p.dow]} fixo`].filter(Boolean).join(' · ') || 'Sem dia fixo'}</span></span>
      <button type="button" className="btn sm ghost" onClick={onEdit}><Icon name="edit" size={18} />Editar</button>
    </div>
    <div className="hero place">
      <span className="row between"><span className="sub">Vendido aqui</span>{all > 0 && r.total > 0 && <span className="delta">{Math.round((r.total * 100) / all)}% de tudo</span>}</span>
      <span className="big num">{brl(r.total)}</span>
      <div className="trio num"><span><small>Por dia</small><strong>{r.dia ? brlShort(r.dia) : '–'}</strong></span><span><small>Por hora</small><strong>{r.hora ? brlShort(r.hora) : '–'}</strong></span><span><small>Peças</small><strong>{r.pieces.toLocaleString('pt-BR')}</strong></span></div>
    </div>
    {next && <span className="note"><strong>Próxima feira aqui:</strong> {away === 0 ? 'hoje' : away === 1 ? 'amanhã' : `${DIAS3[next.getDay()]}, ${ddmm(next)}`}</span>}
    {r.sales.length === 0 && <span className="mut" style={{ fontSize: 14 }}>Nenhuma venda aqui no período escolhido.</span>}
    {r.sales.length > 0 && h1 > h0 && (
      <div className="card col" style={{ gap: 12 }}><strong>Melhores horários</strong>
        <Colunas height={96} groups={[{ cols: Array.from({ length: h1 - h0 + 1 }, (_, k) => { const l = r.sales.filter(s => new Date(s.at).getHours() === h0 + k); return { label: `${h0 + k}h`, title: `${h0 + k}h às ${h0 + k + 1}h`, value: sumTotal(l), note: l.length ? n1(l.length, 'venda', 'vendas') : undefined } }) }]} />
      </div>
    )}
    {items.length > 0 && (
      <div className="card col" style={{ gap: 12 }}><strong>O que mais sai aqui</strong>
        {items.map(i => <span key={i.id ?? i.name} className="row" style={{ gap: 12 }}><Photo p={state.products.find(p => p.id === i.id) ?? { name: i.name }} h={42} w={42} r={12} /><span className="col grow" style={{ gap: 1, minWidth: 0 }}><strong className="ell" style={{ fontSize: 14 }}>{i.name}</strong><span className="mut num" style={{ fontSize: 12 }}>{n1(i.qty, 'peça', 'peças')}</span></span><span className="num" style={{ fontWeight: 700 }}>{brl(i.total)}</span></span>)}
      </div>
    )}
    {r.days.length > 0 && (
      <div className="card col" style={{ gap: 12 }}><strong>Últimas feiras</strong>
        {r.days.slice(0, 5).map(d => { const t = sumTotal(d.sales); return (
          <span key={d.at} className="col" style={{ gap: 5 }}>
            <span className="row between num" style={{ fontSize: 14 }}><span><strong>{DIAS3[new Date(d.at).getDay()]}, {ddmm(d.at)}</strong> <span className="mut">{[d.ms >= 60000 && dur(d.ms), n1(sumItems(d.sales), 'peça', 'peças')].filter(Boolean).join(' · ')}</span></span><strong>{brl(t)}</strong></span>
            <span className={'meter ' + toneOf(r.p)}><i style={{ width: (best ? Math.round((t * 100) / best) : 0) + '%' }} /></span>
          </span>
        ) })}
      </div>
    )}
  </>)
}

/** Cadastro: acha pelo endereço, pelo GPS ou tocando no mapa; o ponto pode ser arrastado depois. */
function Editor({ draft, setDraft, onDone }: { draft: Draft; setDraft: (d: Draft) => void; onDone: (id: string | null) => void }) {
  const [q, setQ] = useState(''); const [found, setFound] = useState<Found[] | null>(null)
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null)
  const search = async () => {
    if (!q.trim() || busy) return
    setBusy(true); setMsg(null); setFound(null)
    try { const l = await findAddress(q.trim()); setFound(l); if (!l.length) setMsg('Não achei esse endereço na região do Rio. Tente só a rua e o bairro.') } catch { setMsg('A busca precisa de internet. Você também pode tocar no mapa.') }
    setBusy(false)
  }
  const here = async () => { setBusy(true); setMsg(null); try { const p = await locate(); setDraft({ ...draft, ...p }) } catch { setMsg('Não consegui a sua localização. Busque o endereço ou toque no mapa.') } setBusy(false) }
  const pick = (f: Found) => { setDraft({ ...draft, lat: f.lat, lng: f.lng, name: draft.name || f.name, area: draft.area || f.area }); setFound(null); setQ('') }
  const valid = !!draft.name.trim() && draft.lat != null
  const save = () => { if (valid) onDone(savePlace({ id: draft.id, name: draft.name.trim(), area: draft.area.trim(), lat: draft.lat!, lng: draft.lng!, dow: draft.dow === '' ? undefined : Number(draft.dow) })) }
  return (<>
    <div className="row"><button type="button" className="round white" aria-label="Cancelar" onClick={() => onDone(draft.id ?? null)}><Icon name="back" size={20} /></button><h2 className="grow">{draft.id ? 'Editar lugar' : 'Novo lugar'}</h2></div>
    <div className="card col" style={{ gap: 12 }}>
      <strong>Onde fica</strong>
      <form className="find" onSubmit={e => { e.preventDefault(); search() }}><input aria-label="Buscar endereço" placeholder="Rua, praça ou bairro" value={q} onChange={e => setQ(e.target.value)} /><button type="submit" disabled={!q.trim() || busy}>{busy ? '…' : 'Buscar'}</button></form>
      {found && found.length > 0 && <div className="found">{found.map((f, i) => <button key={i} type="button" onClick={() => pick(f)}><Icon name="mapa" size={18} /><span className="col grow" style={{ minWidth: 0 }}><strong className="ell">{f.name}</strong>{f.area && <span className="mut ell">{f.area}</span>}</span></button>)}</div>}
      {gpsAvailable && <button type="button" className="link" disabled={busy} onClick={here}><Icon name="mapa" size={18} />Estou neste lugar agora</button>}
      {msg && <span className="warn" role="status">{msg}</span>}
      <span style={{ fontSize: 13, fontWeight: 600, color: draft.lat == null ? 'var(--mut)' : 'var(--cob)' }}>{draft.lat == null ? 'Ou toque no mapa para marcar o ponto.' : 'Ponto marcado. Arraste o pino para ajustar.'}</span>
    </div>
    <div className="card col" style={{ gap: 14 }}>
      <label className="field">Nome<span className="box" style={{ background: 'var(--creme)' }}><input style={{ fontSize: 16, fontWeight: 500 }} placeholder="Ex.: Feira da Praça XV" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></span></label>
      <label className="field">Bairro (opcional)<span className="box" style={{ background: 'var(--creme)' }}><input style={{ fontSize: 16, fontWeight: 500 }} value={draft.area} onChange={e => setDraft({ ...draft, area: e.target.value })} /></span></label>
      <div className="field">Dia fixo da semana
        <div className="picks small" role="group" aria-label="Dia fixo da semana"><button type="button" aria-pressed={draft.dow === ''} onClick={() => setDraft({ ...draft, dow: '' })}>Nenhum</button>{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} type="button" aria-label={DIAS[d]} aria-pressed={draft.dow === String(d)} onClick={() => setDraft({ ...draft, dow: String(d) })}>{DIAS3[d]}</button>)}</div>
        {draft.dow !== '' && <span style={{ fontWeight: 400 }}>Entra sozinho na Agenda toda semana.</span>}
      </div>
    </div>
    <button type="button" className="btn block" disabled={!valid} onClick={save}>Salvar lugar</button>
    {draft.id && <button type="button" className="link" style={{ color: 'var(--alerta)', alignSelf: 'center' }} onClick={() => { if (confirm(`Excluir “${draft.name}”? As vendas feitas lá continuam no histórico.`)) { removePlace(draft.id!); onDone(null) } }}>Excluir lugar</button>}
  </>)
}
