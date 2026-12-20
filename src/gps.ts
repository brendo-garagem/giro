// Localização do aparelho. No celular (APK) usa o GPS pelo plugin do Tauri; no navegador, a API do próprio navegador.
// No app do computador não há GPS confiável, então o botão nem aparece.
const inApp = '__TAURI_INTERNALS__' in window
const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent)
export const gpsAvailable = inApp ? mobile : 'geolocation' in navigator

export interface Point { lat: number; lng: number }

export async function locate(): Promise<Point> {
  if (inApp) {
    const g = await import('@tauri-apps/plugin-geolocation')
    let perm = await g.checkPermissions()
    if (perm.location !== 'granted') perm = await g.requestPermissions(['location'])
    if (perm.location !== 'granted') throw new Error('negado')
    const pos = await g.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 })
    return { lat: pos.coords.latitude, lng: pos.coords.longitude }
  }
  return new Promise((ok, fail) => navigator.geolocation.getCurrentPosition(
    p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), fail, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }))
}

/** Distância em metros entre dois pontos. */
export function distance(a: Point, b: Point): number {
  const rad = (x: number) => (x * Math.PI) / 180
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}
