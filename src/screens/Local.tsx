import { useState } from 'react'
import { Icon } from '../icons'
import { Sheet } from '../ui'
import { moveTo, placesOf, savePlace, type State } from '../store'
import { ddmm, dowName, hoursOf, planOf, toneOf } from '../format'
import { distance, gpsAvailable, locate, type Point } from '../gps'
import { ProgramarDia } from './Programar'

const NEAR = 400 // metros: até aqui o GPS considera que você está num local já cadastrado
const RIO: Point = { lat: -22.9068, lng: -43.1729 }
const gpsError = (e: unknown) => ((e as Error)?.message === 'negado' || (e as GeolocationPositionError)?.code === 1
  ? 'O Giro não tem permissão para usar a localização. Libere nas configurações do aparelho.'
  : 'Não foi possível achar a sua localização. Tente de novo em um lugar aberto.')

/** Onde a pessoa está agora, para trocar de local no meio do dia. */
export function LocalDeHoje({ state, onClose }: { state: State; onClose: () => void }) {
  const date = new Date(), places = placesOf(state), plan = planOf(date)
  const [adding, setAdding] = useState<{ at?: Point } | null>(null)
  const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [planning, setPlanning] = useState(false)
  if (planning) return <ProgramarDia state={state} date={date} onClose={onClose} />

  // Acha o local cadastrado mais perto; se não houver nenhum por perto, oferece cadastrar o ponto atual.
  const whereAmI = async () => {
    setBusy(true); setMsg(null)
    try {
      const at = await locate()
      const near = places.map(p => ({ p, m: distance(at, p) })).sort((a, b) => a.m - b.m)[0]
      if (near && near.m <= NEAR) { moveTo(near.p.id); setMsg(`Você está em ${near.p.name}.`) }
      else { setAdding({ at }); setMsg('Nenhum local cadastrado aqui perto. Dê um nome a este lugar.') }
    } catch (e) { setMsg(gpsError(e)) }
    setBusy(false)
  }
  return (
    <Sheet title="Onde você está agora" onClose={onClose}>
      <div className="row between">
        <span className="col" style={{ gap: 2 }}><span className="lbl">Hoje · {dowName(date)}, {ddmm(date)}</span><h2>Onde você está agora?</h2></span>
        <button type="button" className="round" aria-label="Fechar" onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      {gpsAvailable && <button type="button" className="btn ghost block" disabled={busy} onClick={whereAmI}><Icon name="mapa" size={20} />{busy ? 'Procurando…' : 'Usar minha localização'}</button>}
      {msg && <span role="status" style={{ fontSize: 14, fontWeight: 600, color: 'var(--cob)' }}>{msg}</span>}
      {places.length === 0 && !adding && <span className="mut" style={{ fontSize: 14 }}>Você ainda não cadastrou nenhum local.</span>}
      <div className="col" style={{ gap: 8 }}>
        {[...places].sort((a, b) => Number(plan.places.some(p => p.id === b.id)) - Number(plan.places.some(p => p.id === a.id))).map(p => {
          const stop = plan.stops.find(s => s.placeId === p.id), here = plan.currentId === p.id
          return (
            <div key={p.id} className="card row" style={{ gap: 12, padding: '10px 12px', borderRadius: 18, boxShadow: here ? '0 0 0 3px var(--tinta)' : undefined }}>
              <span className={'daybadge ' + toneOf(p)} style={{ opacity: stop ? 1 : 0.35 }}><Icon name="mapa" size={20} /></span>
              <span className="col grow" style={{ gap: 2 }}><span className="ell" style={{ fontSize: 15, fontWeight: 700 }}>{p.name}</span><span className="mut num ell" style={{ fontSize: 12 }}>{stop ? hoursOf(stop) || 'No roteiro de hoje' : p.area || 'Fora do roteiro de hoje'}</span></span>
              {here ? <span className="pill" style={{ background: 'var(--tinta)', color: '#fff' }}>Aqui</span> : <button type="button" className="btn sm" onClick={() => { moveTo(p.id); onClose() }}>{plan.places.length ? 'Mudar para cá' : 'Estou aqui'}</button>}
            </div>
          )
        })}
      </div>
      {adding ? <NovoLocal at={adding.at} onCancel={() => setAdding(null)} onSaved={id => { moveTo(id); onClose() }} />
        : <button type="button" className="link" onClick={() => { setAdding({}); setMsg(null) }}><Icon name="plus" size={18} sw={2.4} />Novo local</button>}
      <button type="button" className="btn ghost block" onClick={() => setPlanning(true)}><Icon name="clock" size={20} />Programar os horários de hoje</button>
    </Sheet>
  )
}

/** Cadastro rápido de um local, com a posição pelo GPS quando houver. */
export function NovoLocal({ at: first, onSaved, onCancel }: { at?: Point; onSaved: (id: string) => void; onCancel?: () => void }) {
  const [name, setName] = useState(''); const [area, setArea] = useState(''); const [at, setAt] = useState(first)
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null)
  const pin = async () => { setBusy(true); setMsg(null); try { setAt(await locate()) } catch (e) { setMsg(gpsError(e)) } setBusy(false) }
  return (
    <div className="card col" style={{ gap: 10, borderRadius: 20 }}>
      <label className="field">Nome do local<span className="box" style={{ background: 'var(--creme)' }}><input autoFocus style={{ fontSize: 16, fontWeight: 500 }} placeholder="Ex.: Feira da Praça XV" value={name} onChange={e => setName(e.target.value)} /></span></label>
      <label className="field">Bairro (opcional)<span className="box" style={{ background: 'var(--creme)' }}><input style={{ fontSize: 16, fontWeight: 500 }} value={area} onChange={e => setArea(e.target.value)} /></span></label>
      {gpsAvailable && <button type="button" className="btn ghost block" disabled={busy} onClick={pin}><Icon name="mapa" size={20} />{at ? 'Posição marcada pelo GPS' : busy ? 'Procurando…' : 'Marcar posição pelo GPS'}</button>}
      {msg && <span role="status" style={{ fontSize: 13, fontWeight: 600, color: 'var(--alerta)' }}>{msg}</span>}
      {!at && <span className="mut" style={{ fontSize: 13 }}>Sem a posição, o local fica no centro do Rio até você marcar o ponto certo na aba Mapa.</span>}
      <div className="row">
        {onCancel && <button type="button" className="btn ghost grow" onClick={onCancel}>Cancelar</button>}
        <button type="button" className="btn grow" disabled={!name.trim()} onClick={() => onSaved(savePlace({ name: name.trim(), area: area.trim(), ...(at ?? RIO) }))}>Salvar local</button>
      </div>
    </div>
  )
}
