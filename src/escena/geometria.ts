import * as THREE from 'three'
import { altoModelo, modelo, montar, U } from '../catalogo'
import type { Cable, Equipo, Montaje, Proyecto, Puerto } from '../tipos'

/** La escena está en metros; el catálogo, en milímetros. */
export const MM = 0.001
export const PASO = 0.78
export const RACK = { ancho: 0.68, fondo: 1.1, base: 0.09, delante: 0.4, detras: -0.34, frente: 0.5, espalda: -0.6 }
export const altoRack = (u: number) => RACK.base + (u * U) * MM + 0.07
export const xHueco = (h: number) => h * PASO
const yU = (u: number) => RACK.base + (u - 1) * U * MM

export interface Sitio { pos: THREE.Vector3; giro: THREE.Euler }

export function sitio(p: Proyecto, mod: string, m: Montaje, girado: boolean): Sitio | null {
  const md = modelo(mod)
  const alto = altoModelo(md) * MM
  if (m.en === 'suelo') return { pos: new THREE.Vector3(xHueco(m.hueco), alto / 2 + 0.03, (md.fondo * MM) / 2 - 0.05), giro: new THREE.Euler() }
  const r = p.racks.find((x) => x.id === m.rack)
  if (!r) return null
  const x = xHueco(r.hueco)
  if (m.en === 'lateral') {
    // Visto desde detrás, la izquierda queda en +x.
    const lado = m.lado === 'izq' ? 1 : -1
    const h = altoRack(r.alturaU)
    return { pos: new THREE.Vector3(x + lado * 0.292, m.zona === 'arriba' ? h * 0.72 : h * 0.27, RACK.espalda + 0.05), giro: new THREE.Euler(0, Math.PI, Math.PI / 2, 'YXZ') }
  }
  const y = yU(m.u) + (md.alturaU * U * MM) / 2
  return girado
    ? { pos: new THREE.Vector3(x, y, RACK.detras), giro: new THREE.Euler(0, Math.PI, 0) }
    : { pos: new THREE.Vector3(x, y, RACK.delante), giro: new THREE.Euler() }
}

export const sitioDe = (p: Proyecto, e: Equipo) => sitio(p, e.modelo, e.montaje, e.girado)

/** Pasa de mm sobre una cara a coordenadas locales del equipo (frente en z = 0). */
export function local(mod: string, cara: Puerto['cara'], x: number, y: number, z: number): [number, number, number] {
  const m = modelo(mod)
  const [w, h] = [m.ancho, altoModelo(m)]
  return cara === 'frontal' ? [(x - w / 2) * MM, (h / 2 - y) * MM, z * MM] : [(w / 2 - x) * MM, (h / 2 - y) * MM, (-m.fondo - z) * MM]
}

export interface Punta { pos: THREE.Vector3; dir: THREE.Vector3; hueco: number }

export function punta(p: Proyecto, equipo: string, puerto: string): Punta | null {
  const e = p.equipos.find((x) => x.id === equipo)
  const pu = e && montar(e).porId.get(puerto)
  const s = e && sitioDe(p, e)
  if (!e || !pu || !s) return null
  const pos = new THREE.Vector3(...local(e.modelo, pu.cara, pu.x, pu.y, 3)).applyEuler(s.giro).add(s.pos)
  const dir = new THREE.Vector3(0, 0, pu.cara === 'frontal' ? 1 : -1).applyEuler(s.giro)
  const m = e.montaje
  return { pos, dir, hueco: m.en === 'suelo' ? m.hueco : (p.racks.find((r) => r.id === m.rack)?.hueco ?? 0) }
}

const azar = (s: string, k: number) => {
  let h = 2166136261 ^ k
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}

/**
 * Recorrido ordenado: del puerto al guiacables lateral del rack, y por la
 * bandeja superior si el destino está en otro bastidor.
 */
export function trazado(p: Proyecto, c: Cable): THREE.CatmullRomCurve3 | null {
  const a = punta(p, c.a.equipo, c.a.puerto)
  if (!a) return null
  const b = c.b && punta(p, c.b.equipo, c.b.puerto)
  const [j1, j2, j3] = [azar(c.id, 1), azar(c.id, 2), azar(c.id, 3)]
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const techo = Math.max(...p.racks.map((r) => altoRack(r.alturaU)), 2.02) + 0.13 + j3 * 0.07

  const salida = (q: Punta, lado: number) => {
    const s = Math.sign(q.dir.z) || -1
    const zGuia = s < 0 ? RACK.espalda - 0.02 - j1 * 0.05 : RACK.frente + 0.02 + j1 * 0.05
    const x = xHueco(q.hueco) + lado * (0.245 + j2 * 0.045)
    const zFuera = s < 0 ? Math.min(zGuia, q.pos.z - 0.05) : Math.max(zGuia, q.pos.z + 0.05)
    return { x, z: zFuera, puntos: [q.pos.clone(), q.pos.clone().addScaledVector(q.dir, 0.035), V(q.pos.x + (x - q.pos.x) * 0.25, q.pos.y - 0.012, q.pos.z + (zFuera - q.pos.z) * 0.6), V(x - lado * 0.03, q.pos.y - 0.02, zFuera)] }
  }
  const ladoDe = (q: Punta) => (q.pos.x >= xHueco(q.hueco) ? 1 : -1)

  let puntos: THREE.Vector3[]
  if (!b) {
    const s = salida(a, ladoDe(a))
    // Hacia fuera de la sala sube a la bandeja; si no se conoce el destino, queda colgando.
    puntos = /internet/i.test(c.destino ?? '')
      ? [...s.puntos, V(s.x, a.pos.y + 0.08, s.z), V(s.x, techo, s.z), V(s.x, techo + 0.35, s.z)]
      : [a.pos, a.pos.clone().addScaledVector(a.dir, 0.05), a.pos.clone().addScaledVector(a.dir, 0.1).add(V(0, -0.03, 0)), a.pos.clone().addScaledVector(a.dir, 0.12).add(V(0, -0.11, 0))]
  } else {
    const mismo = a.hueco === b.hueco && Math.sign(a.dir.z) === Math.sign(b.dir.z)
    const la = mismo ? ladoDe(a) : a.hueco === b.hueco ? ladoDe(a) : Math.sign(b.hueco - a.hueco)
    const lb = mismo ? la : a.hueco === b.hueco ? la : -la
    const [sa, sb] = [salida(a, la), salida(b, lb)]
    const vb = [...sb.puntos].reverse()
    if (mismo) {
      const dy = b.pos.y - a.pos.y
      const curva = Math.min(0.05, Math.abs(dy) / 3)
      puntos = Math.abs(dy) < 0.03
        ? [sa.puntos[0], sa.puntos[1], V((a.pos.x + b.pos.x) / 2, a.pos.y - 0.05 - j2 * 0.03, a.pos.z + a.dir.z * 0.09), sb.puntos[1], sb.puntos[0]]
        : [...sa.puntos, V(sa.x, a.pos.y + Math.sign(dy) * curva, sa.z), V(sa.x, b.pos.y - Math.sign(dy) * curva, sa.z), ...vb]
    } else
      puntos = [...sa.puntos, V(sa.x, a.pos.y + 0.06, sa.z), V(sa.x, techo - 0.08, sa.z), V(sa.x + (sb.x - sa.x) * 0.12, techo, sa.z), V(sb.x - (sb.x - sa.x) * 0.12, techo, sb.z), V(sb.x, techo - 0.08, sb.z), V(sb.x, b.pos.y + 0.06, sb.z), ...vb]
  }
  return new THREE.CatmullRomCurve3(puntos, false, 'centripetal')
}

export const COLOR_CABLE: Record<Cable['tipo'], string> = { fibra: '#ea7a0a', cobre: '#2f6fdb', dac: '#3b4248', corriente: '#1b1d1f' }
export const colorCable = (c: Cable) => c.color ?? COLOR_CABLE[c.tipo]
export const GROSOR: Record<Cable['tipo'], number> = { fibra: 0.0022, cobre: 0.003, dac: 0.0036, corriente: 0.0042 }
