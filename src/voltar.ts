import { useEffect, useRef } from 'react'

// Botão "voltar" do Android (e do navegador): ele só enxerga o histórico da página. Cada coisa aberta por cima
// põe um passo no histórico; voltar tira o passo e fecha a última que abriu. Sem nada aberto, o app sai da tela.
const open: { close: () => void }[] = []
let steps = 0, ignore = 0, waiting = false

/** Deixa o histórico com um passo para cada coisa aberta. Espera o fim da troca de tela para contar uma vez só. */
function settle() {
  if (waiting) return
  waiting = true
  setTimeout(() => {
    waiting = false
    if (ignore) return // o popstate a caminho chama de novo
    while (steps < open.length) { history.pushState({ giro: ++steps }, '') }
    if (steps > open.length) { ignore = 1; const n = open.length - steps; steps = open.length; history.go(n) }
  }, 0)
}

window.addEventListener('popstate', () => {
  if (ignore) { ignore = 0; settle(); return }
  if (!steps) return
  steps--
  open[open.length - 1]?.close()
  settle()
})

/** Enquanto `active`, o "voltar" chama `close` em vez de sair do app. */
export function useVoltar(active: boolean, close: () => void) {
  const last = useRef(close); last.current = close
  useEffect(() => {
    if (!active) return
    const me = { close: () => last.current() }
    open.push(me); settle()
    return () => { open.splice(open.indexOf(me), 1); settle() }
  }, [active])
}
