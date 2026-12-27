import { HALF } from '../lugares'
import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Colunas } from './Colunas'
import { sumItems, sumTotal, type State } from '../store'
import { brl, brlShort, dayKey, dur, hhmm, hoursOf, startOfDay, toneOf } from '../format'
import { distance } from '../gps'
import { trailOf, type Step } from '../trilha'

const span = (s: Step) => (s.start == null ? hoursOf(s.plan!) || 'Sem horário' : s.running ? `${hhmm(s.start)} até agora` : s.end! - s.start < 60000 ? hhmm(s.start) : `${hhmm(s.start)} às ${hhmm(s.end!)}`)
/** Média por hora; com menos de meia hora no local o número não diz nada. */
const perHour = (s: Step) => (s.ms >= HALF && s.total > 0 ? Math.round((s.total * 3600000) / s.ms) : 0)

/** O dia no mapa e na linha do tempo: cada parada com o tempo, as vendas e os horários. */
export function Trilha({ state, date, currentId }: { state: State; date: Date; currentId?: string }) {
  const steps = useMemo(() => trailOf(state, date), [state, +date, Math.floor(Date.now() / 60000)])
  const been = steps.filter(s => s.start != null), sales = been.flatMap(s => s.sales), ms = been.reduce((t, s) => t + s.ms, 0), total = sumTotal(sales)
  const hours = sales.map(s => new Date(s.at).getHours()), h0 = Math.min(...hours), h1 = Math.max(...hours)
  const past = +startOfDay(date) < +startOfDay(new Date()), today = dayKey(date) === dayKey(Date.now())
  const top = Math.max(0, ...been.map(s => s.total))
  if (steps.length === 0) return null
  return (<>
    {been.length > 0 && (
      <div className="facts num">
        <span><small>Vendido</small><strong>{brl(total)}</strong></span>
        <span><small>Tempo</small><strong>{ms >= 60000 ? dur(ms) : '–'}</strong></span>
        <span><small>{been.length === 1 ? 'Local' : 'Paradas'}</small><strong>{been.length}</strong></span>
      </div>
    )}
    <MapaTrilha steps={steps} />
    <ol className="trail">
      {steps.map((s, i) => {
        const prev = steps[i - 1], here = today && (s.running || (s.start == null ? false : s.place?.id === currentId && i === steps.map(x => x.start != null && x.place?.id === currentId).lastIndexOf(true)))
        const gap = prev && s.start != null && prev.end != null ? s.start - prev.end : 0
        const far = prev?.place && s.place && prev.place.id !== s.place.id ? distance(prev.place, s.place) : 0
        return (
          <li key={s.key} className={s.start == null ? 'todo' : ''}>
            {prev && (gap >= 60000 || far > 50) && <span className="hop mut num">{gap >= 60000 ? `${dur(gap)} de intervalo` : 'Mudança'}{far > 50 ? ` · ${far < 1000 ? Math.round(far / 10) * 10 + ' m' : (far / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' km'} em linha reta` : ''}</span>}
            <span className={'stepn ' + (s.place ? toneOf(s.place) : 'none')}>{i + 1}</span>
            <div className="col grow" style={{ gap: 6 }}>
              <span className="row between" style={{ alignItems: 'flex-start' }}>
                <span className="col grow" style={{ gap: 2 }}><strong style={{ fontSize: 16 }}>{s.name}</strong><span className="mut num" style={{ fontSize: 13 }}>{span(s)}</span></span>
                {here ? <span className="badge on">Você está aqui</span> : s.start == null ? <span className="badge">{past ? 'Não foi' : 'Programado'}</span> : <strong className="num" style={{ fontSize: 17, whiteSpace: 'nowrap' }}>{brl(s.total)}</strong>}
              </span>
              {s.start != null && (<>
                <span className="num" style={{ fontSize: 13 }}>
                  {here && <><strong>{brl(s.total)}</strong> · </>}{s.ms >= 60000 ? <>Ficou <strong>{dur(s.ms)}</strong> · </> : ''}{s.sales.length} {s.sales.length === 1 ? 'venda' : 'vendas'} · {sumItems(s.sales)} {sumItems(s.sales) === 1 ? 'peça' : 'peças'}{perHour(s) ? <> · <strong>{brl(perHour(s))}</strong> por hora</> : ''}
                </span>
                {s.plan?.from && <span className="mut num" style={{ fontSize: 12 }}>Programado: {hoursOf(s.plan)}</span>}
                {s.sales.length > 0 && (<>
                  <span className="mut num" style={{ fontSize: 12 }}>{s.sales.length === 1 ? `Venda às ${hhmm(s.sales[0].at)}` : `Primeira venda às ${hhmm(s.sales[0].at)}, última às ${hhmm(s.sales[s.sales.length - 1].at)}`}</span>
                  {h1 > h0 && <Colunas height={64} max={topHour(been)} groups={[{ cols: Array.from({ length: h1 - h0 + 1 }, (_, k) => { const list = s.sales.filter(v => new Date(v.at).getHours() === h0 + k); return { label: `${h0 + k}h`, title: `${h0 + k}h às ${h0 + k + 1}h`, value: sumTotal(list), note: list.length ? `${list.length} ${list.length === 1 ? 'venda' : 'vendas'}` : undefined } }) }]} />}
                </>)}
              </>)}
              {been.length > 1 && s.place && s.total === top && top > 0 && <span className="note" style={{ alignSelf: 'flex-start' }}>Onde você mais vendeu neste dia</span>}
            </div>
          </li>
        )
      })}
    </ol>
  </>)
}
/** A melhor hora do dia em qualquer parada: todos os gráficos usam a mesma escala, para dar para comparar. */
const topHour = (steps: Step[]) => Math.max(...steps.flatMap(s => Object.values(s.sales.reduce<Record<number, number>>((m, v) => { const h = new Date(v.at).getHours(); m[h] = (m[h] ?? 0) + v.total; return m }, {}))), 0)

function MapaTrilha({ steps }: { steps: Step[] }) {
  const el = useRef<HTMLDivElement>(null), map = useRef<L.Map>(), layer = useRef<L.LayerGroup>()
  const pts = steps.map((s, i) => ({ s, n: i + 1 })).filter(x => x.s.place)
  const sig = pts.map(({ s, n }) => [n, s.place!.id, s.place!.lat, s.place!.lng, span(s), s.total, Math.floor(s.ms / 60000)].join()).join('|')
  const where = pts.map(({ s }) => s.place!.lat + ',' + s.place!.lng).join('|')
  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { zoomControl: false, scrollWheelZoom: false }).setView([-22.93, -43.19], 13)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m)
    layer.current = L.layerGroup().addTo(m); map.current = m
    const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(el.current)
    return () => { ro.disconnect(); m.remove() }
  }, [pts.length > 0])
  useEffect(() => {
    const g = layer.current; if (!g) return
    g.clearLayers()
    // Trecho já feito em linha cheia; o que ainda está só programado, tracejado.
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1].s, b = pts[i].s; L.polyline([[a.place!.lat, a.place!.lng], [b.place!.lat, b.place!.lng]], { color: '#12307F', weight: 4, opacity: 0.85, dashArray: a.start != null && b.start != null ? undefined : '2 9', lineCap: 'round' }).addTo(g) }
    // Voltou ao mesmo local: um ponto só, com os números das duas paradas.
    const byPlace = new Map<string, typeof pts>(); for (const x of pts) byPlace.set(x.s.place!.id, [...(byPlace.get(x.s.place!.id) ?? []), x])
    // Etiqueta para cima nos pontos ao norte e para baixo nos demais, para não se cobrirem.
    const mid = [...byPlace.values()].reduce((t, l) => t + l[0].s.place!.lat, 0) / byPlace.size
    byPlace.forEach(list => {
      const p = list[0].s.place!, down = p.lat < mid - 1e-9, label = document.createElement('div'), name = document.createElement('strong'); name.textContent = p.name; label.append(name)
      for (const { s } of list) { const line = document.createElement('div'); line.textContent = [span(s), s.ms >= 60000 && dur(s.ms), s.start != null && brlShort(s.total)].filter(Boolean).join(' · '); label.append(line) }
      const text = list.map(x => x.n).join('·')
      L.marker([p.lat, p.lng], { keyboard: false, icon: L.divIcon({ className: 'pinn ' + toneOf(p) + (list.some(x => x.s.start != null) ? '' : ' todo'), html: `<span>${text}</span>`, iconSize: [34, 34] }) })
        .bindTooltip(label, { permanent: true, direction: down ? 'bottom' : 'top', offset: [0, down ? 18 : -18], className: 'lbl-tip' }).addTo(g)
    })
  }, [sig])
  useEffect(() => { if (pts.length) map.current?.fitBounds(L.latLngBounds(pts.map(({ s }) => [s.place!.lat, s.place!.lng] as [number, number])), { padding: [70, 70], maxZoom: 15, animate: false }) }, [where])
  if (!pts.length) return null
  return <div className="map trail-map"><div ref={el} style={{ height: '100%' }} /></div>
}
