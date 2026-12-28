import * as THREE from 'three'
import { altoModelo, type Montado } from '../catalogo'
import type { Cara } from '../tipos'

const cache = new Map<string, THREE.CanvasTexture>()
export const LETRA = '"IBM Plex Sans Condensed", "Arial Narrow", sans-serif'

/** Pinta la chapa de una cara: rejillas, serigrafía y zonas de color. */
export function chapa(m: Montado, cara: Cara): THREE.CanvasTexture {
  const clave = `${m.modelo.id}|${cara}`
  const previa = cache.get(clave)
  if (previa) return previa
  const [w, h] = [m.modelo.ancho, altoModelo(m.modelo)]
  const k = h > 500 ? 1.4 : 4
  const c = document.createElement('canvas')
  c.width = Math.round(w * k); c.height = Math.round(h * k)
  const g = c.getContext('2d')!
  g.scale(k, k)
  g.fillStyle = m.modelo.color
  g.fillRect(0, 0, w, h)
  for (const t of m.trazos) {
    if (t.cara !== cara) continue
    if (t.t === 'zona') { g.fillStyle = t.color; g.fillRect(t.x, t.y, t.w, t.h) }
    else if (t.t === 'rejilla') {
      g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(t.x, t.y, t.w, t.h)
      g.fillStyle = '#040505'
      const p = h > 500 ? 14 : 4.2
      const r = p * 0.36
      for (let f = 0, y = t.y + p / 2; y < t.y + t.h - r; f++, y += p * 0.866)
        for (let x = t.x + p / 2 + (f % 2 ? p / 2 : 0); x < t.x + t.w - r; x += p) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
    } else if (t.t === 'texto') {
      g.fillStyle = t.color
      g.font = `${t.peso ?? 500} ${t.mm}px ${LETRA}`
      g.textAlign = t.al ?? 'left'
      g.fillText(t.texto, t.x, t.y)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  cache.set(clave, tex)
  return tex
}

export interface Cinta { tex: THREE.CanvasTexture; ancho: number; alto: number }
const cintas = new Map<string, Cinta>()

/** Etiqueta de cinta impresa: blanca si está verificado, amarilla si no. Medidas en mm. */
export function cinta(texto: string, verificado: boolean, alto = 11): Cinta {
  const clave = `${texto}|${verificado}|${alto}`
  const previa = cintas.get(clave)
  if (previa) return previa
  const k = 8
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  const letra = `600 ${alto * 0.66 * k}px ${LETRA}`
  g.font = letra
  const ancho = Math.min(200, g.measureText(texto).width / k + alto * 0.7)
  c.width = Math.ceil(ancho * k); c.height = Math.ceil(alto * k)
  g.fillStyle = verificado ? '#fdfdfb' : '#ffd84d'
  g.fillRect(0, 0, c.width, c.height)
  g.font = letra; g.fillStyle = '#14181b'; g.textBaseline = 'middle'
  g.fillText(texto, alto * 0.35 * k, c.height * 0.54, c.width - alto * 0.7 * k)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const r = { tex, ancho, alto }
  cintas.set(clave, r)
  return r
}

const reglas = new Map<number, THREE.CanvasTexture>()
/** Números de U del perfil del rack. */
export function regla(u: number): THREE.CanvasTexture {
  const previa = reglas.get(u)
  if (previa) return previa
  const c = document.createElement('canvas')
  c.width = 48; c.height = u * 40
  const g = c.getContext('2d')!
  g.fillStyle = '#23272a'; g.fillRect(0, 0, c.width, c.height)
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d5dadd'
  g.font = `500 22px ${LETRA}`
  for (let i = 0; i < u; i++) {
    const y = c.height - i * 40
    g.fillText(String(i + 1), 24, y - 19)
    g.fillStyle = '#5a6268'; g.fillRect(0, y - 40, 48, 1.5); g.fillStyle = '#d5dadd'
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  reglas.set(u, tex)
  return tex
}
