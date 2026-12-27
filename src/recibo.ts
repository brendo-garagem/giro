import { PAYMENTS, type Sale } from './store'
import { brl, ddmm, hhmm } from './format'

// Recibo para fora do app: o mesmo desenho da tela, em imagem (compartilhar no celular) ou PDF (salvar no computador).
const inApp = '__TAURI_INTERNALS__' in window
/** No celular compartilha; no computador salva em PDF. */
export const sharesReceipt = /Android|iPhone|iPad/i.test(navigator.userAgent)

const W = 320, PAD = 22, SCALE = 4
const COB = '#1E47C9', TINTA = '#1B1A17', MUT = '#6B645B', LINHA = '#E6DED0'
const TITULO = "800 %px 'Bricolage Grotesque Variable', sans-serif"
const texto = (px: number, weight = 400) => `${weight} ${px}px 'Inter Variable', sans-serif`
const titulo = (px: number) => TITULO.replace('%', String(px))

function wrap(c: CanvasRenderingContext2D, s: string, max: number): string[] {
  const out: string[] = []; let line = ''
  for (const word of s.split(' ')) {
    const next = line ? line + ' ' + word : word
    if (line && c.measureText(next).width > max) { out.push(line); line = word } else line = next
  }
  return [...out, line]
}

/** Desenha o recibo. `margin` põe o papel sobre o azul do Giro, com o picote; sem margem, o papel ocupa a página (para imprimir). */
async function draw(sale: Sale, margin: number): Promise<HTMLCanvasElement> {
  await Promise.all([titulo(28), texto(14), texto(14, 700)].map(f => document.fonts.load(f)))
  const canvas = document.createElement('canvas'); const c = canvas.getContext('2d')!
  const R = W - PAD
  const year = new Date(sale.at).getFullYear()
  const change = sale.received != null && sale.received > sale.total ? sale.received - sale.total : 0
  // Passa duas vezes: a primeira só mede a altura, a segunda desenha.
  const layout = (paint: boolean) => {
    let y = PAD
    const put = (s: string, x: number, font: string, color: string, right = false) => { if (!paint) return; c.font = font; c.fillStyle = color; c.textAlign = right ? 'right' : 'left'; c.fillText(s, x, y) }
    const dash = () => { y += 12; if (paint) { c.strokeStyle = LINHA; c.lineWidth = 2; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(PAD, y); c.lineTo(R, y); c.stroke(); c.setLineDash([]) } y += 22 }
    y += 16; put('giro', PAD, titulo(28), COB); put(`Venda nº ${sale.n}`, R, texto(12), MUT, true)
    y += 20; put(`${ddmm(sale.at)}/${year} · ${hhmm(sale.at)}${sale.placeId ? ' · ' + sale.place : ''}`, PAD, texto(12), MUT)
    dash()
    sale.items.forEach((i, k) => {
      if (k) y += 21
      const price = brl(i.price * i.qty)
      c.font = texto(14); const lines = wrap(c, `${i.qty}× ${i.name}`, R - PAD - c.measureText(price).width - 14)
      put(price, R, texto(14), TINTA, true)
      lines.forEach((l, n) => { if (n) y += 18; put(l, PAD, texto(14), TINTA) })
    })
    dash()
    put(PAYMENTS.find(p => p.id === sale.payment)!.label + (change ? ` · recebeu ${brl(sale.received!)}` : ''), PAD, texto(12), MUT)
    if (change) put(`troco ${brl(change)}`, R, texto(12), MUT, true)
    y += 34; put('Total', PAD, texto(15, 700), TINTA); put(brl(sale.total), R, titulo(28), TINTA, true)
    return y + PAD
  }
  const h = layout(false)
  canvas.width = (W + margin * 2) * SCALE; canvas.height = (h + margin * 2 + (margin ? 8 : 0)) * SCALE
  c.scale(SCALE, SCALE)
  c.fillStyle = margin ? COB : '#fff'; c.fillRect(0, 0, canvas.width, canvas.height)
  c.translate(margin, margin)
  if (margin) {
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, 0, W, h, [18, 18, 0, 0]); c.fill(); c.fillRect(0, h - 1, W, 9)
    c.fillStyle = COB; for (let x = 8; x < W; x += 16) { c.beginPath(); c.arc(x, h + 8, 7, 0, 7); c.fill() }
  }
  layout(true)
  return canvas
}

const bytesOf = (canvas: HTMLCanvasElement, type: string) => new Promise<Uint8Array>((ok, fail) =>
  canvas.toBlob(async b => (b ? ok(new Uint8Array(await b.arrayBuffer())) : fail(new Error('imagem'))), type, 0.95))

/** PDF de uma página, na largura de papel de recibo (80 mm), com o desenho dentro. */
function pdf(jpeg: Uint8Array, w: number, h: number): Uint8Array {
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const at: number[] = []; let size = 0
  const add = (p: string | Uint8Array) => { const b = typeof p === 'string' ? enc.encode(p) : p; parts.push(b); size += b.length }
  const obj = (n: number, body: () => void) => { at[n] = size; add(`${n} 0 obj\n`); body(); add('\nendobj\n') }
  const pw = 226.77, ph = +((pw * h) / w).toFixed(2), draw = `q ${pw} 0 0 ${ph} 0 0 cm /R Do Q`
  add('%PDF-1.4\n')
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'))
  obj(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'))
  obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /R 5 0 R >> >> /Contents 4 0 R >>`))
  obj(4, () => add(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`))
  obj(5, () => { add(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); add(jpeg); add('\nendstream') })
  const xref = size
  add(`xref\n0 6\n0000000000 65535 f \n${at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`)
  const out = new Uint8Array(size); let o = 0; for (const p of parts) { out.set(p, o); o += p.length }
  return out
}

function download(name: string, bytes: Uint8Array, type: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

/** Compartilha (celular) ou salva em PDF (computador). */
export async function sendReceipt(sale: Sale): Promise<void> {
  const d = new Date(sale.at)
  const name = `recibo-giro-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-venda-${sale.n}`
  try {
    if (sharesReceipt) {
      const png = await bytesOf(await draw(sale, 24), 'image/png')
      if (inApp) {
        const { invoke } = await import('@tauri-apps/api/core')
        const url = await invoke<string>('prepare_receipt', { name: name + '.png', bytes: Array.from(png) })
        // Fechar a folha de compartilhar sem escolher nada também cai no erro; não é falha.
        await invoke('plugin:sharekit|share_file', { url, mimeType: 'image/png', title: `Recibo · venda nº ${sale.n}` }).catch(e => { if (!/cancel/i.test(String(e))) throw e })
        return
      }
      const file = new File([png as BlobPart], name + '.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(e => { if (e?.name !== 'AbortError') throw e })
      else download(name + '.png', png, 'image/png')
      return
    }
    const page = await draw(sale, 0)
    const bytes = pdf(await bytesOf(page, 'image/jpeg'), page.width, page.height)
    if (inApp) { const { invoke } = await import('@tauri-apps/api/core'); await invoke('save_receipt', { name: name + '.pdf', bytes: Array.from(bytes) }) }
    else download(name + '.pdf', bytes, 'application/pdf')
  } catch (e) {
    console.error('recibo', e)
    alert(sharesReceipt ? 'Não foi possível compartilhar o recibo. Tente de novo.' : 'Não foi possível salvar o PDF. Tente de novo.')
  }
}
