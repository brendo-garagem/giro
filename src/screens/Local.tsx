import { useState } from 'react'
import { Icon } from '../icons'
import { Sheet } from '../ui'
import { clearDay, moveTo, placesOf, savePlace, setDay, type State } from '../store'
import { dayKey, ddmm, dowName, planOf, toneOf } from '../format'
import { distance, gpsAvailable, locate, type Point } from '../gps'

const NEAR = 400 // metros: até aqui o GPS considera que você está num local já cadastrado
const RIO: Point = { lat: -22.9068, lng: -43.1729 }

/**
 * Locais de um dia da agenda. Em dia futuro (ou passado), marca onde vai ser a feira.
 * Hoje, também diz onde a pessoa está agora, para trocar de local no meio do dia.
 */
export function LocalDoDia({ state, date, onClose }: { state: State; date: Date; onClose: () => void }) {
  const today = dayKey(date) === dayKey(Date.now())
  const places = placesOf(state)
  const plan = planOf(date)
  const ids = plan.places.map(p => p.id)
  const hasFixed = places.some(p => p.dow === date.getDay())
  const [adding, setAdding] = useState<{ name: string; area: string; at?: Point } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const toggle = (id: string) => setDay(date, ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])
  const gpsError = (e: unknown) => setMsg((e as Error)?.message === 'negado' || (e as GeolocationPositionError)?.code === 1
    ? 'O Giro não tem permissão para usar a localização. Libere nas configurações do aparelho.'
    : 'Não foi possível achar a sua localização. Tente de novo em um lugar aberto.')

  // Hoje: acha o local cadastrado mais perto; se não houver nenhum por perto, oferece cadastrar o ponto atual.
  const whereAmI = async () => {
    setBusy(true); setMsg(null)
    try {
      const at = await locate()
      const near = places.map(p => ({ p, m: distance(at, p) })).sort((a, b) => a.m - b.m)[0]
      if (near && near.m <= NEAR) { moveTo(near.p.id); setMsg(`Você está em ${near.p.name}.`) }
      else { setAdding({ name: '', area: '', at }); setMsg('Nenhum local cadastrado aqui perto. Dê um nome a este lugar.') }
    } catch (e) { gpsError(e) }
    setBusy(false)
  }
  const pin = async () => {
    setBusy(true); setMsg(null)
    try { const at = await locate(); setAdding(a => a && { ...a, at }) } catch (e) { gpsError(e) }
    setBusy(false)
  }
  const add = () => {
    if (!adding?.name.trim()) return
    const id = savePlace({ name: adding.name.trim(), area: adding.area.trim(), ...(adding.at ?? RIO) })
    if (today) moveTo(id); else setDay(date, [...ids, id])
    setMsg(adding.at ? null : 'Local criado no centro do mapa. Abra ele na aba Mapa e toque no ponto certo.')
    setAdding(null)
  }

  return (
    <Sheet title="Locais do dia" onClose={onClose}>
      <div className="row between">
        <span className="col" style={{ gap: 2 }}>
          <span className="lbl">{today ? 'Hoje' : 'Dia'} · {dowName(date)}, {ddmm(date)}</span>
          <h2>{today ? 'Onde você está agora?' : 'Onde vai ser a feira?'}</h2>
        </span>
        <button type="button" className="round" aria-label="Fechar" onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      {today && gpsAvailable && <button type="button" className="btn ghost block" disabled={busy} onClick={whereAmI}><Icon name="mapa" size={20} />{busy ? 'Procurando…' : 'Usar minha localização'}</button>}
      {msg && <span role="status" style={{ fontSize: 14, fontWeight: 600, color: 'var(--cob)' }}>{msg}</span>}

      {places.length === 0 && !adding && <span className="mut" style={{ fontSize: 14 }}>Você ainda não cadastrou nenhum local. Crie o primeiro em "Novo local".</span>}
      <div className="col" style={{ gap: 8 }}>
        {places.map(p => {
          const on = ids.includes(p.id); const here = today && plan.currentId === p.id
          return (
            <div key={p.id} className="card row" style={{ gap: 12, padding: '10px 12px', borderRadius: 18, boxShadow: here ? '0 0 0 3px var(--tinta)' : undefined }}>
              <span className={'daybadge ' + toneOf(p)} style={{ opacity: on ? 1 : 0.35 }}><Icon name="mapa" size={20} /></span>
              <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
                <span className="ell" style={{ fontSize: 15, fontWeight: 700 }}>{p.name}</span>
                <span className="mut ell" style={{ fontSize: 12 }}>{here ? 'Você está aqui' : on ? (today ? 'Já esteve hoje' : 'Marcado neste dia') : p.area || 'Não marcado'}</span>
              </span>
              {today
                ? (here ? <span className="pill" style={{ background: 'var(--tinta)', color: '#fff' }}>Aqui</span>
                  : <button type="button" className="btn sm" onClick={() => { moveTo(p.id); setMsg(null) }}>{ids.length ? 'Mudar para cá' : 'Estou aqui'}</button>)
                : <button type="button" className={'btn sm' + (on ? ' dark' : '')} aria-pressed={on} onClick={() => toggle(p.id)}>{on ? 'Marcado' : 'Marcar'}</button>}
            </div>
          )
        })}
      </div>

      {adding ? (
        <div className="card col" style={{ gap: 10, borderRadius: 20 }}>
          <label className="field">Nome do local<span className="box" style={{ background: 'var(--creme)' }}><input autoFocus style={{ fontSize: 16, fontWeight: 500 }} placeholder="Ex.: Feira da Praça XV" value={adding.name} onChange={e => setAdding({ ...adding, name: e.target.value })} /></span></label>
          <label className="field">Bairro (opcional)<span className="box" style={{ background: 'var(--creme)' }}><input style={{ fontSize: 16, fontWeight: 500 }} value={adding.area} onChange={e => setAdding({ ...adding, area: e.target.value })} /></span></label>
          {gpsAvailable && <button type="button" className="btn ghost block" disabled={busy} onClick={pin}><Icon name="mapa" size={20} />{adding.at ? 'Posição marcada pelo GPS' : busy ? 'Procurando…' : 'Marcar posição pelo GPS'}</button>}
          <div className="row" style={{ gap: 10 }}>
            <button type="button" className="btn ghost grow" onClick={() => setAdding(null)}>Cancelar</button>
            <button type="button" className="btn grow" disabled={!adding.name.trim()} onClick={add}>Salvar local</button>
          </div>
        </div>
      ) : <button type="button" className="link" onClick={() => { setAdding({ name: '', area: '' }); setMsg(null) }}><Icon name="plus" size={18} sw={2.4} />Novo local</button>}

      <div className="row between" style={{ flexWrap: 'wrap' }}>
        {ids.length > 0 && <button type="button" className="link quiet" onClick={() => setDay(date, [])}>{today ? 'Hoje não tem feira' : 'Sem feira neste dia'}</button>}
        {plan.marked && hasFixed && <button type="button" className="link quiet" onClick={() => clearDay(date)}>Voltar ao dia fixo</button>}
      </div>
    </Sheet>
  )
}
