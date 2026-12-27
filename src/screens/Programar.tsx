import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Icon } from '../icons'
import { Sheet } from '../ui'
import { clearDay, newStop, placesOf, planDay, type Place, type State } from '../store'
import { ddmm, dowName, dur, hoursOf, minutesOf, planOf, timeOf, toneOf, type Stop } from '../format'
import { NovoLocal } from './Local'

const LAST = 23 * 60 + 30, DAWN = 5 * 60, STEP = 30
const PRESETS: [string, string, string][] = [['Manhã', '08:00', '12:00'], ['Tarde', '13:00', '18:00'], ['Noite', '18:00', '22:00'], ['Dia todo', '08:00', '17:00']]
const toneFor = (places: Place[], id: string) => { const p = places.find(x => x.id === id); return p ? toneOf(p) : 'none' }

/** Régua do dia: arraste as pontas para mudar a chegada e a saída, ou o meio para mover o período inteiro. */
function Regua({ stop, others, places, onChange }: { stop: Stop; others: Stop[]; places: Place[]; onChange: (from: number, to: number) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const drag = useRef<{ part: 'from' | 'to' | 'all'; x: number; from: number; to: number } | null>(null)
  const from = minutesOf(stop.from!), to = minutesOf(stop.to!), t0 = Math.min(DAWN, Math.floor(from / 60) * 60), t1 = 24 * 60
  const at = (m: number) => ((m - t0) * 100) / (t1 - t0) + '%'
  const size = (a: number, z: number) => ({ left: at(a), width: `${((z - a) * 100) / (t1 - t0)}%` })
  const apply = (part: 'from' | 'to' | 'all', a: number, z: number, d: number) => {
    const snap = (m: number) => Math.round(m / STEP) * STEP
    if (part === 'from') onChange(Math.max(t0, Math.min(snap(a + d), z - STEP)), z)
    else if (part === 'to') onChange(a, Math.min(LAST, Math.max(snap(z + d), a + STEP)))
    else { const n = Math.max(t0, Math.min(snap(a + d), LAST - (z - a))); onChange(n, n + z - a) }
  }
  const grab = (part: 'from' | 'to' | 'all') => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { part, x: e.clientX, from, to } },
    onPointerMove: (e: PointerEvent<HTMLElement>) => { const g = drag.current; if (g) apply(g.part, g.from, g.to, ((e.clientX - g.x) * (t1 - t0)) / track.current!.offsetWidth) },
    onPointerUp: () => { drag.current = null }, onPointerCancel: () => { drag.current = null },
  })
  const keys = (part: 'from' | 'to') => (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? STEP : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -STEP : 0; if (d) { e.preventDefault(); apply(part, from, to, d) } }
  const marks = [6, 9, 12, 15, 18, 21].filter(h => h * 60 >= t0)
  return (
    <div className="ruler">
      <div ref={track} className="track">
        {marks.map(h => <i key={h} style={{ left: at(h * 60) }} />)}
        {others.filter(o => o.from && o.to).map(o => <span key={o.id} className={'other ' + toneFor(places, o.placeId)} style={size(minutesOf(o.from!), minutesOf(o.to!))} />)}
        <span className={'span ' + toneFor(places, stop.placeId)} style={size(from, to)} {...grab('all')}>
          <button type="button" role="slider" aria-label="Chegada" aria-valuemin={t0} aria-valuemax={to - STEP} aria-valuenow={from} aria-valuetext={stop.from} onKeyDown={keys('from')} {...grab('from')} />
          <button type="button" role="slider" aria-label="Saída" aria-valuemin={from + STEP} aria-valuemax={LAST} aria-valuenow={to} aria-valuetext={stop.to} onKeyDown={keys('to')} {...grab('to')} />
        </span>
      </div>
      <div className="hours num" aria-hidden="true">{marks.map(h => <span key={h} style={{ left: at(h * 60) }}>{h}h</span>)}</div>
    </div>
  )
}

/** Hora com menos e mais, de 15 em 15 minutos. */
function Hora({ label, value, min, max, onChange }: { label: string; value: string; min: number; max: number; onChange: (m: number) => void }) {
  const m = minutesOf(value), down = Math.max(min, Math.ceil(m / 15) * 15 - 15), up = Math.min(max, Math.floor(m / 15) * 15 + 15)
  return (
    <div className="hour" role="group" aria-label={label}>
      <span className="lbl">{label}</span>
      <span className="row between" style={{ gap: 0 }}>
        <button type="button" className="round" aria-label={`${label} mais cedo`} disabled={m <= min} onClick={() => onChange(down)}><Icon name="minus" size={18} sw={2.4} /></button>
        <strong className="num" aria-live="polite">{value}</strong>
        <button type="button" className="round" aria-label={`${label} mais tarde`} disabled={m >= max} onClick={() => onChange(up)}><Icon name="plus" size={18} sw={2.4} /></button>
      </span>
    </div>
  )
}

/** Programar o dia: em que local ficar, de que horas até que horas, e para onde ir depois. */
export function ProgramarDia({ state, date, onClose }: { state: State; date: Date; onClose: () => void }) {
  const places = placesOf(state), plan = planOf(date)
  const [stops, setStops] = useState<Stop[]>(() => plan.stops.map(({ place: _p, ...s }) => s))
  const [open, setOpen] = useState<string | undefined>(plan.stops[0]?.id)
  const [weeks, setWeeks] = useState(0); const [adding, setAdding] = useState(places.length === 0)
  const patch = (id: string, v: Partial<Stop>) => setStops(l => l.map(s => (s.id === id ? { ...s, ...v } : s)))

  /** O horário que a pessoa costuma fazer neste local, pela última vez que o programou. */
  const usual = (placeId: string) => [...state.days].sort((a, b) => b.id.localeCompare(a.id)).flatMap(d => d.stops ?? []).find(s => s.placeId === placeId && s.from && s.to)
  const append = (placeId?: string) => {
    const last = stops[stops.length - 1], id = placeId ?? places.find(p => !stops.some(s => s.placeId === p.id))?.id ?? places.find(p => p.id !== last?.placeId)?.id ?? places[0]?.id
    if (!id) return setAdding(true)
    const u = usual(id), min = last?.to ? Math.min(LAST - 30, minutesOf(last.to) + 30) : 9 * 60
    const from = u && (!last?.to || u.from! >= last.to) ? minutesOf(u.from!) : min
    const long = u ? minutesOf(u.to!) - minutesOf(u.from!) : 240
    const s = newStop(id, timeOf(from), timeOf(Math.min(LAST, from + long)))
    setStops(l => [...l, s]); setOpen(s.id)
  }
  const sorted = [...stops].sort((a, b) => (a.from ?? '99').localeCompare(b.from ?? '99'))
  const name = (s: Stop) => places.find(p => p.id === s.placeId)?.name ?? ''
  const crash = sorted.findIndex((s, i) => i > 0 && !!s.from && !!sorted[i - 1].to && s.from < sorted[i - 1].to!)
  const save = () => { if (crash < 0) { planDay(date, sorted, stops.length ? weeks : 0); onClose() } }

  return (
    <Sheet title="Programar o dia" onClose={onClose}>
      <div className="row between">
        <span className="col" style={{ gap: 2 }}><span className="lbl">{dowName(date)}, {ddmm(date)}</span><h2>Programar o dia</h2></span>
        <button type="button" className="round" aria-label="Fechar" onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      {stops.length === 0 && !adding && <span className="mut" style={{ fontSize: 14 }}>Escolha onde você vai ficar e em que horário. Se for mudar de lugar, adicione a próxima parada.</span>}
      {stops.map((s, i) => {
        const prev = stops[i - 1], wait = prev?.to && s.from ? minutesOf(s.from) - minutesOf(prev.to) : 0, on = s.id === open, timed = !!s.from
        const end = s.to ?? (s.from && timeOf(Math.min(LAST, minutesOf(s.from) + 60)))
        return (
          <div key={s.id} className="col" style={{ gap: 0 }}>
            {i > 0 && <span className="between-stops num">{wait > 0 ? `${dur(wait * 60000)} para mudar de lugar` : 'depois vai para'}</span>}
            <div className={'stop-card' + (on ? ' on' : '')}>
              <div className="row">
                <button type="button" className="row grow head" aria-expanded={on} onClick={() => setOpen(on ? undefined : s.id)}>
                  <span className={'stepn ' + toneFor(places, s.placeId)}>{i + 1}</span>
                  <span className="col grow" style={{ gap: 1, minWidth: 0 }}><strong className="ell">{name(s)}</strong><span className="mut num">{timed ? `${hoursOf(s)}${s.to ? ' · ' + dur((minutesOf(s.to) - minutesOf(s.from!)) * 60000) : ''}` : 'Sem horário'}</span></span>
                </button>
                <button type="button" className="round" aria-label={`Tirar ${name(s)}`} title="Tirar parada" onClick={() => setStops(l => l.filter(x => x.id !== s.id))}><Icon name="trash" size={18} /></button>
              </div>
              {on && (<>
                <div className="picks" role="group" aria-label="Local">{places.map(p => <button key={p.id} type="button" className={toneOf(p)} aria-pressed={p.id === s.placeId} onClick={() => patch(s.id, { placeId: p.id })}><i className={'tone ' + toneOf(p)} />{p.name}</button>)}</div>
                {timed && (<>
                  <div className="hours-row">
                    <Hora label="Chega" value={s.from!} min={0} max={minutesOf(end!) - 15} onChange={m => patch(s.id, { from: timeOf(m), to: end })} />
                    <Hora label="Sai" value={end!} min={minutesOf(s.from!) + 15} max={LAST} onChange={m => patch(s.id, { to: timeOf(m) })} />
                  </div>
                  <Regua stop={{ ...s, to: end }} others={stops.filter(x => x.id !== s.id)} places={places} onChange={(from, to) => patch(s.id, { from: timeOf(from), to: timeOf(to) })} />
                </>)}
                <div className="picks small" role="group" aria-label="Horários prontos">
                  {PRESETS.map(([l, from, to]) => <button key={l} type="button" aria-pressed={s.from === from && s.to === to} onClick={() => patch(s.id, { from, to })}>{l}</button>)}
                  <button type="button" aria-pressed={!timed} onClick={() => patch(s.id, { from: undefined, to: undefined })}>Sem horário</button>
                </div>
              </>)}
            </div>
          </div>
        )
      })}
      {adding ? <NovoLocal onCancel={places.length ? () => setAdding(false) : undefined} onSaved={id => { setAdding(false); append(id) }} /> : (
        <button type="button" className="add-var" onClick={() => append()}><Icon name="plus" size={20} sw={2.4} /><strong>{stops.length ? 'Adicionar próxima parada' : 'Adicionar local'}</strong></button>
      )}
      {!adding && <button type="button" className="link" onClick={() => setAdding(true)}>Cadastrar um local novo</button>}
      {stops.length > 0 && (
        <div className="col" style={{ gap: 8 }}>
          <span className="lbl">Repetir toda {dowName(date).toLowerCase()}</span>
          <div className="seg" role="group" aria-label="Repetir">{[[0, 'Só este dia'], [4, '4 sem.'], [8, '8 sem.'], [12, '12 sem.']].map(([n, l]) => <button key={n} type="button" aria-pressed={weeks === n} onClick={() => setWeeks(Number(n))}>{l}</button>)}</div>
          {weeks > 0 && <span className="mut" style={{ fontSize: 13 }}>Vale também nas próximas {weeks} semanas. Dias que você já programou não mudam.</span>}
        </div>
      )}
      {crash >= 0 && <span className="warn" role="alert">Os horários de {name(sorted[crash - 1])} e {name(sorted[crash])} se cruzam. Ajuste um dos dois.</span>}
      <button type="button" className="btn block stick" disabled={crash >= 0} onClick={save}>{stops.length ? 'Salvar roteiro' : 'Salvar sem feira'}</button>
      {plan.marked && places.some(p => p.dow === date.getDay()) && <button type="button" className="link quiet" onClick={() => { clearDay(date); onClose() }}>Voltar ao dia fixo da semana</button>}
    </Sheet>
  )
}
