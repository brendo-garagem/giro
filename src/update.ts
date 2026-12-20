// Aviso de versão nova: o app consulta a última release pública no GitHub
// e, se for mais nova que a instalada, oferece o instalador certo para o aparelho.
const REPO = 'brendo-garagem/giro'
const KEY = 'giro:update-check'
const SIX_HOURS = 6 * 60 * 60 * 1000

export interface Update { version: string; url: string; direct: boolean }
interface Release { tag_name: string; html_url: string; assets: { name: string; browser_download_url: string }[] }

export function isNewer(latest: string, current: string): boolean {
  const a = latest.replace(/^v/, '').split('.').map(Number), b = current.replace(/^v/, '').split('.').map(Number)
  for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0) }
  return false
}

/** Extensão do instalador para este aparelho, ou null se não houver um específico. */
export function installerExt(userAgent: string): string | null {
  if (/Android/i.test(userAgent)) return '.apk'
  if (/Windows/i.test(userAgent)) return '.exe'
  if (/Linux/i.test(userAgent)) return '.deb'
  return null
}

export function pickUpdate(release: Release, current: string, userAgent: string): Update | null {
  if (!isNewer(release.tag_name, current)) return null
  const ext = installerExt(userAgent)
  const asset = ext ? release.assets.find(x => x.name.endsWith(ext)) : undefined
  return { version: release.tag_name.replace(/^v/, ''), url: asset?.browser_download_url ?? release.html_url, direct: !!asset }
}

/** Consulta no máximo uma vez a cada 6 horas; sem internet, usa a última resposta guardada. */
export async function checkUpdate(current: string): Promise<Update | null> {
  let release: Release | null = null
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { at: number; release: Release } | null
    if (saved && Date.now() - saved.at < SIX_HOURS) release = saved.release
    else {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
      if (r.ok) { release = await r.json(); localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), release })) }
      else release = saved?.release ?? null
    }
  } catch { return null }
  return release ? pickUpdate(release, current, navigator.userAgent) : null
}

export async function openUpdate(url: string) {
  if ('__TAURI_INTERNALS__' in window) {
    const { openUrl } = await import('@tauri-apps/plugin-opener')
    await openUrl(url)
  } else window.open(url, '_blank', 'noopener')
}
