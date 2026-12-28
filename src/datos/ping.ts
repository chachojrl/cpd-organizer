import type { RespuestaPing } from '../tipos'

/** El ping lo hace el servidor local (`npm run dev`); en el archivo suelto no existe. */
export const hayPing = async () => {
  if (!location.protocol.startsWith('http')) return false
  try {
    const r = await fetch('/api/ping')
    return r.ok && ((await r.json()) as { listo?: boolean }).listo === true
  } catch { return false }
}

export async function hacerPing(ips: string[], alAvanzar: (parcial: Record<string, RespuestaPing>, hechas: number) => void) {
  for (let i = 0; i < ips.length; i += 40) {
    const lote = ips.slice(i, i + 40)
    const r = await fetch('/api/ping', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ips: lote }) })
    if (!r.ok) throw new Error(r.status === 500 ? 'Este ordenador no puede ejecutar el comando ping.' : 'El servidor local no ha podido hacer el ping.')
    alAvanzar((await r.json()) as Record<string, RespuestaPing>, i + lote.length)
  }
}
