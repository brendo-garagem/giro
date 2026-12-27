import { useEffect, useMemo, useState } from 'react'
import { Icon } from './icons'
import { connectCloud, registerSale, useStore, type Payment, type SaleItem } from './store'
import { cloudEnabled, watchUser } from './cloud'
import { Entrar } from './screens/Entrar'
import { autoUpdate, checkUpdate, openUpdate, selfUpdates, type AutoState, type Update } from './update'
import { ddmm, dowName, fairOf } from './format'
import { Caixa } from './screens/Caixa'
import { Cobrar } from './screens/Cobrar'
import { VendaRegistrada } from './screens/VendaRegistrada'
import { Estoque } from './screens/Estoque'
import { Produto } from './screens/Produto'
import { LocalDeHoje } from './screens/Local'
import { VendasDeHoje } from './screens/VendasDeHoje'
import { Vendas } from './screens/Vendas'
import { Agenda } from './screens/Agenda'
import { Mapa } from './screens/Mapa'
import { useVoltar } from './voltar'

export type Tab = 'caixa' | 'estoque' | 'vendas' | 'agenda' | 'mapa'
const TABS: { id: Tab; label: string }[] = [
  { id: 'caixa', label: 'Caixa' }, { id: 'estoque', label: 'Produtos' }, { id: 'vendas', label: 'Finanças' }, { id: 'agenda', label: 'Agenda' }, { id: 'mapa', label: 'Mapa' },
]
export interface CartLine extends SaleItem { key: string }

function useWide() {
  const q = '(min-width: 1000px)'
  const [wide, setWide] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q); const f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return wide
}

export function App() {
  // undefined = ainda verificando a conta; null = ninguém logado
  const [account, setAccount] = useState<string | null | undefined>(cloudEnabled ? undefined : null)
  useEffect(() => watchUser(u => { connectCloud(u?.uid ?? null); setAccount(u?.email ?? null) }), [])
  return (
    <>
      <Atualizacao />
      {cloudEnabled && account === undefined ? <div className="full blue" />
        : cloudEnabled && account === null ? <Entrar />
        : <Shell account={account ?? null} />}
    </>
  )
}

function Shell({ account }: { account: string | null }) {
  const state = useStore()
  const wide = useWide()
  const [tab, setTab] = useState<Tab>('caixa')
  const [cart, setCart] = useState<CartLine[]>([])
  const [charging, setCharging] = useState(false)
  const [receipt, setReceipt] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [placing, setPlacing] = useState(false)
  const today = new Date(); const fair = fairOf(today)

  const setQty = (line: Omit<CartLine, 'qty'>, qty: number) => setCart(c => {
    const rest = c.filter(l => l.key !== line.key)
    const i = c.findIndex(l => l.key === line.key)
    if (qty <= 0) return rest
    const next = { ...line, qty }
    return i < 0 ? [...c, next] : c.map(l => (l.key === line.key ? next : l))
  })
  const total = useMemo(() => cart.reduce((s, l) => s + l.price * l.qty, 0), [cart])

  const finish = (payment: Payment, received?: number) => {
    const sale = registerSale(cart.map(({ key: _k, ...i }) => i), payment, received)
    setCart([]); setCharging(false); setReceipt(sale.id)
  }
  const go = (t: Tab) => { setTab(t); setEditing(null) }
  useVoltar(tab !== 'caixa', () => go('caixa'))
  useVoltar(charging && !wide && cart.length > 0, () => setCharging(false))
  const cobrar = cart.length > 0 && <Cobrar cart={cart} total={total} setQty={setQty} onClear={() => setCart([])} onConfirm={finish} panel={wide} />
  const receiptSale = receipt ? state.sales.find(s => s.id === receipt) : undefined

  return (
    <div className="app">
      <aside className="side">
        <span className="logo">giro</span>
        <nav aria-label="Navegação principal">
          {TABS.map(t => <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}><Icon name={t.id} size={20} />{t.label}</button>)}
        </nav>
        <button type="button" className="foot" aria-label="Mudar o local de hoje" onClick={() => setPlacing(true)}>
          <span className="row lbl" style={{ gap: 6, color: 'inherit' }}><span className={'dot' + (fair ? '' : ' off')} />{fair ? 'Feira de hoje' : 'Hoje'}</span>
          <strong style={{ fontSize: 16 }}>{fair ? fair.place : 'Sem feira'}</strong>
          <span style={{ textTransform: 'capitalize' }}>{dowName(today)}, {ddmm(today)} · mudar</span>
        </button>
      </aside>

      {tab === 'caixa' && (
        <div className="wide grow">
          <main className="screen"><Caixa state={state} cart={cart} setQty={setQty} total={total} onCharge={() => setCharging(true)} onTotal={() => go('vendas')} onNewProduct={() => setEditing('new')} onPlace={() => setPlacing(true)} /></main>
          {wide && <aside className="panel" aria-label="Venda atual e vendas de hoje">{cobrar}<VendasDeHoje state={state} /></aside>}
        </div>
      )}
      {tab === 'estoque' && <main className="screen"><Estoque state={state} onOpen={setEditing} /></main>}
      {tab === 'vendas' && <main className="screen"><Vendas state={state} /></main>}
      {tab === 'mapa' && <main className="screen"><Mapa state={state} /></main>}
      {tab === 'agenda' && <main className="screen"><Agenda state={state} account={account} onCaixa={() => go('caixa')} /></main>}

      {tab === 'caixa' && cart.length > 0 && !charging && (
        <button type="button" className="cartbar" onClick={() => setCharging(true)}>
          <span className="col grow"><small>{cart.reduce((s, l) => s + l.qty, 0)} {cart.reduce((s, l) => s + l.qty, 0) === 1 ? 'item' : 'itens'} nesta venda</small><strong className="num">{(total / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></span>
          <span className="go">Cobrar<Icon name="next" size={18} sw={2.6} /></span>
        </button>
      )}
      <nav className="nav" aria-label="Navegação principal">
        {TABS.map(t => <button key={t.id} type="button" aria-label={t.label} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}><Icon name={t.id} /><span>{t.label}</span></button>)}
      </nav>

      {charging && !wide && cart.length > 0 && <div className="scrim" onClick={e => e.target === e.currentTarget && setCharging(false)}>{cobrar}</div>}
      {editing && <Produto key={editing} state={state} id={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {placing && <LocalDeHoje state={state} onClose={() => setPlacing(false)} />}
      {receiptSale && <VendaRegistrada sale={receiptSale} state={state} onClose={() => setReceipt(null)} />}
    </div>
  )
}

/** Atualização: no computador instala sozinha ao abrir; no celular mostra o aviso com o instalador. */
function Atualizacao() {
  const [auto, setAuto] = useState<AutoState | null>(null)
  const [update, setUpdate] = useState<Update | null>(null)
  const run = () => { autoUpdate(setAuto) }
  useEffect(() => { if (selfUpdates) run(); else checkUpdate(__APP_VERSION__).then(setUpdate) }, [])

  if (auto) return (
    <div className="update" role="status">
      <span className="col grow" style={{ gap: 2, padding: '4px 0' }}>
        <strong>{auto.step === 'falhou' ? `A versão ${auto.version} não foi instalada` : `Atualizando para a versão ${auto.version}`}</strong>
        <span style={{ fontSize: 12, opacity: 0.8 }}>
          {auto.step === 'baixando' ? 'Baixando…' : auto.step === 'instalando' ? 'Instalando. Se o sistema pedir, digite a senha do computador.' : 'Você continua na versão atual.'}
        </span>
      </span>
      {auto.step === 'falhou' && <>
        <button type="button" className="btn sm" onClick={run}>Tentar de novo</button>
        <button type="button" className="round" aria-label="Fechar aviso" onClick={() => setAuto(null)}><Icon name="close" size={18} /></button>
      </>}
    </div>
  )
  if (!update) return null
  return (
    <div className="update" role="status">
      <span className="col grow" style={{ gap: 2 }}><strong>Versão {update.version} disponível</strong><span style={{ fontSize: 12, opacity: 0.8 }}>Você está na {__APP_VERSION__}. {update.direct ? 'Baixe e abra o instalador.' : 'Veja os instaladores.'}</span></span>
      <button type="button" className="btn sm" onClick={() => openUpdate(update.url)}>Baixar</button>
      <button type="button" className="round" aria-label="Fechar aviso" onClick={() => setUpdate(null)}><Icon name="close" size={18} /></button>
    </div>
  )
}
