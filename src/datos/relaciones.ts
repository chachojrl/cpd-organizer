import type { Equipo, FilaIp } from '../tipos'

const norma = (s: string) => s.toLowerCase().replace(/[\s_\-.]+/g, '')

/** "esx95-06" y "esx91/02/03" son varios hosts escritos juntos. */
export function anfitriones(texto: string): string[] {
  const m = /^([a-z]+)\s?(\d+)((?:\s*[-/]\s*(?:[a-z]+)?\d+)*)[a-z]?$/i.exec(texto.trim())
  if (!m) return [norma(texto)]
  return [m[2], ...(m[3].match(/\d+/g) ?? [])].map((n) => norma(m[1]) + n)
}

/** Máquinas del inventario que corren sobre este equipo. */
export const alojadas = (e: Equipo, ips: FilaIp[]) => {
  const yo = norma(e.nombre)
  return ips.filter((f) => f.estado !== 'libre' && f.equipo && !e.ips.includes(f.ip) && norma(f.nombre) !== yo && anfitriones(f.equipo).includes(yo))
}
export const tituloIp = (f: FilaIp) => f.nombre || f.hostname || f.equipo || f.entorno
