import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Icon } from '../icons'
import { placesOf, removePlace, savePlace, sumTotal, type Place, type Sale, type State } from '../store'
import { addDays, brl, brlShort, dayKey, startOfDay, toneOf } from '../format'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const DIAS3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const RIO: L.LatLngBoundsExpression = [[-23.10, -43.80], [-22.74, -43.09]]
type Period = '30' | '90' | 'tudo'
type Draft = { id?: string; name: string; area: string; dow: string; lat?: number; lng?: number }

const ofPlace = (sales: Sale[], p: Place) => sales.filter(s => (s.placeId ? s.placeId === p.id : s.place === p.name))

export function Mapa({ state }: { state: State }) {
  const [period, setPeriod] = useState<Period>('tudo')
  const [dow, setDow] = useState<number | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const el = useRef<HTMLDivElement>(null); const map = useRef<L.Map>(); const layer = useRef<L.LayerGroup>()
  const draftRef = useRef(draft); draftRef.current = draft

  const places = placesOf(state)
  const sales = useMemo(() => {
    const from = period === 'tudo' ? 0 : +addDays(startOfDay(new Date()), -Number(period))
    return state.sales.filter(s => s.at >= from && (dow == null || new Date(s.at).getDay() === dow))
  }, [state.sales, period, dow])
  const rows = useMemo(() => places.map(p => {
    const list = ofPlace(sales, p); const days = new Set(list.map(s => dayKey(s.at))).size
    return { p, total: sumTotal(list), n: list.length, days }
  }).sort((a, b) => b.total - a.total), [places, sales])
  const max = Math.max(1, ...rows.map(r => r.total))
  const dows = [...new Set([...places.map(p => p.dow).filter((d): d is number => d != null), ...state.sales.map(s => new Date(s.at).getDay())])].sort((a, b) => ((a + 1) % 7) - ((b + 1) % 7))
  const outside = sales.filter(s => !places.some(p => (s.placeId ? s.placeId === p.id : s.place === p.name)))

  // Cria o mapa uma vez, preso ao Rio de Janeiro.
  useEffect(() => {
    const m = L.map(el.current!, { maxBounds: RIO, maxBoundsViscosity: 1, minZoom: 10, zoomControl: true, attributionControl: true }).setView([-22.93, -43.19], 13)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    m.on('click', e => { if (draftRef.current) setDraft(d => d && { ...d, lat: e.latlng.lat, lng: e.latlng.lng }) })
    map.current = m
    return () => { m.remove() }
  }, [])

  // Redesenha os círculos: quanto maior, mais vendeu no filtro escolhido.
  useEffect(() => {
    const g = layer.current!; g.clearLayers()
    for (const { p, total } of rows) {
      if (draft?.id === p.id) continue
      const gema = toneOf(p) === 'gema'
      L.circleMarker([p.lat, p.lng], { radius: 10 + 34 * Math.sqrt(total / max), color: gema ? '#C98F00' : '#12307F', weight: 2, fillColor: gema ? '#FFC21A' : '#1E47C9', fillOpacity: total ? 0.55 : 0.25 })
        .bindTooltip(`${p.name}<br>${total ? brlShort(total) : 'sem vendas'}`, { permanent: true, direction: 'top', className: 'lbl-tip', offset: [0, -8] })
        .on('click', ev => { L.DomEvent.stopPropagation(ev); edit(p) }).addTo(g)
    }
    if (draft?.lat != null) L.circleMarker([draft.lat, draft.lng!], { radius: 12, color: '#1B1A17', weight: 3, fillColor: '#FFC21A', fillOpacity: 1 }).addTo(g)
  }, [rows, max, draft])

  const edit = (p: Place) => setDraft({ id: p.id, name: p.name, area: p.area, dow: p.dow == null ? '' : String(p.dow), lat: p.lat, lng: p.lng })
  const valid = draft && draft.name.trim() && draft.lat != null
  const save = () => {
    if (!draft || !valid) return
    savePlace({ id: draft.id, name: draft.name.trim(), area: draft.area.trim(), lat: draft.lat!, lng: draft.lng!, dow: draft.dow === '' ? undefined : Number(draft.dow) })
    setDraft(null)
  }

  return (
    <div className="page">
      <div className="row between">
        <div className="col" style={{ gap: 2 }}><h1>Mapa</h1><span className="mut" style={{ fontSize: 14 }}>Onde você mais vende no Rio</span></div>
        {!draft && <button type="button" className="btn sm" onClick={() => setDraft({ name: '', area: '', dow: '' })}><Icon name="plus" size={20} sw={2.4} />Lugar</button>}
      </div>
      <div className="seg" role="group" aria-label="Período">
        {([['30', '30 dias'], ['90', '90 dias'], ['tudo', 'Tudo']] as [Period, string][]).map(([id, l]) => <button key={id} type="button" aria-pressed={period === id} onClick={() => setPeriod(id)}>{l}</button>)}
      </div>
      <div className="chips" role="group" aria-label="Dia da semana">
        <button type="button" aria-pressed={dow == null} onClick={() => setDow(null)}>Todos os dias</button>
        {dows.map(d => <button key={d} type="button" aria-pressed={dow === d} onClick={() => setDow(d)}>{DIAS3[d]}</button>)}
      </div>
      <div className={'map' + (draft ? ' picking' : '')}><div ref={el} style={{ height: '100%' }} /></div>

      {draft ? (
        <div className="card col" style={{ gap: 12, borderRadius: 24 }}>
          <h2>{draft.id ? 'Editar lugar' : 'Novo lugar'}</h2>
          <span style={{ fontSize: 14, fontWeight: 600, color: draft.lat == null ? 'var(--alerta)' : 'var(--cob)' }}>{draft.lat == null ? 'Toque no mapa para marcar onde fica.' : 'Posição marcada. Toque no mapa de novo para mudar.'}</span>
          <label className="field">Nome<span className="box" style={{ background: 'var(--creme)' }}><input style={{ fontSize: 16, fontWeight: 500 }} placeholder="Ex.: Feira da Praça XV" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></span></label>
          <label className="field">Bairro<span className="box" style={{ background: 'var(--creme)' }}><input style={{ fontSize: 16, fontWeight: 500 }} value={draft.area} onChange={e => setDraft({ ...draft, area: e.target.value })} /></span></label>
          <label className="field">Dia fixo da semana
            <select className="box" style={{ background: 'var(--creme)' }} value={draft.dow} onChange={e => setDraft({ ...draft, dow: e.target.value })}>
              <option value="">Sem dia fixo</option>{DIAS.map((d, i) => <option key={i} value={i}>{d}</option>)}
            </select>
          </label>
          <span className="mut" style={{ fontSize: 13 }}>O dia fixo é opcional: ele já deixa o lugar marcado na Agenda toda semana. Sem dia fixo, marque os dias na Agenda.</span>
          <button type="button" className="btn block" disabled={!valid} onClick={save}>Salvar lugar</button>
          <div className="row between">
            <button type="button" className="link quiet" onClick={() => setDraft(null)}>Cancelar</button>
            {draft.id && <button type="button" className="link" style={{ color: 'var(--alerta)' }} onClick={() => { if (confirm(`Excluir “${draft.name}”? As vendas feitas lá continuam no histórico.`)) { removePlace(draft.id!); setDraft(null) } }}>Excluir lugar</button>}
          </div>
        </div>
      ) : (
        <div className="card col" style={{ gap: 14, borderRadius: 24 }}>
          <span className="lbl">Lugares · {dow == null ? 'todos os dias' : DIAS[dow].toLowerCase()}</span>
          {rows.length === 0 && <span className="mut" style={{ fontSize: 14 }}>Nenhum lugar cadastrado. Toque em "Lugar" e marque o ponto no mapa.</span>}
          {rows.map(({ p, total, n, days }) => (
            <button key={p.id} type="button" className="row" style={{ gap: 12, textAlign: 'left' }} onClick={() => { edit(p); map.current?.panTo([p.lat, p.lng]) }}>
              <span className={'daybadge ' + toneOf(p)}><Icon name="mapa" size={20} /></span>
              <span className="col grow" style={{ gap: 6 }}>
                <span className="row between" style={{ fontSize: 15 }}><span className="ell" style={{ fontWeight: 700 }}>{p.name}</span><span className="num" style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{brl(total)}</span></span>
                <span className="meter"><i style={{ width: Math.round((total * 100) / max) + '%' }} /></span>
                <span className="mut num" style={{ fontSize: 12 }}>{p.dow != null ? DIAS3[p.dow] + ' · ' : ''}{n} {n === 1 ? 'venda' : 'vendas'}{days > 0 && ` · ${days} ${days === 1 ? 'dia' : 'dias'} · média ${brl(Math.round(total / days))} por dia`}</span>
              </span>
            </button>
          ))}
          {outside.length > 0 && <span className="mut num" style={{ fontSize: 13 }}>Fora desses lugares: {outside.length} {outside.length === 1 ? 'venda' : 'vendas'}, {brl(sumTotal(outside))}.</span>}
        </div>
      )}
    </div>
  )
}
