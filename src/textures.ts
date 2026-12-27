// Texturas da direção "Azulejo vivo": padrão de azulejo e grão, geradas em SVG.
const url = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
const tile = (stroke: string, sw: number) => url(
  `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'><g fill='none' stroke='${stroke}' stroke-width='${sw}'>` +
  `<path d='M0 0q40 30 80 0M0 80q40-30 80 0M0 0q30 40 0 80M80 0q-30 40 0 80'/><circle cx='40' cy='40' r='9'/><path d='M40 20l20 20-20 20-20-20z'/>` +
  `<circle cx='0' cy='0' r='12'/><circle cx='80' cy='0' r='12'/><circle cx='0' cy='80' r='12'/><circle cx='80' cy='80' r='12'/></g></svg>`)
const grain = url(
  `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/>` +
  `<feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`)

export function installTextures() {
  const s = document.documentElement.style
  s.setProperty('--pat-page', tile('rgba(30,71,201,0.03)', 1.6))
  s.setProperty('--pat-photo', tile('rgba(30,71,201,0.045)', 1.6))
  s.setProperty('--pat-hero', tile('rgba(255,255,255,0.05)', 1.8))
  s.setProperty('--pat-navy', tile('rgba(255,255,255,0.03)', 1.8))
  s.setProperty('--grain', grain)
}
