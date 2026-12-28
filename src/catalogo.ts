import type { Cara, Equipo, Familia, Puerto, TipoCable, TipoPuerto } from './tipos'

/** Todas las medidas del catálogo están en milímetros. */
export const U = 44.45
export const ANCHO = 440

export type Categoria = 'Switches' | 'Power' | 'Almacenamiento' | 'Servidores x86' | 'IBM Z' | 'Gestión y energía'

/** Volumen en relieve sobre una cara. `z` es la altura a la que empieza. */
export interface Caja {
  cara: Cara
  x: number
  y: number
  w: number
  h: number
  z: number
  d: number
  color: string
}

export type Trazo =
  | { t: 'texto'; cara: Cara; x: number; y: number; texto: string; mm: number; color: string; peso?: number; al?: CanvasTextAlign }
  | { t: 'rejilla'; cara: Cara; x: number; y: number; w: number; h: number; color?: string }
  | { t: 'ventilador'; cara: Cara; x: number; y: number; r: number }
  | { t: 'zona'; cara: Cara; x: number; y: number; w: number; h: number; color: string }

export interface Ranura {
  id: string
  cara: Cara
  x: number
  y: number
  w: number
  h: number
  defecto: string
}

export interface Piezas {
  cajas: Caja[]
  trazos: Trazo[]
  puertos: Puerto[]
  ranuras: Ranura[]
}

export interface Modelo {
  id: string
  nombre: string
  detalle: string
  categoria: Categoria
  alturaU: number
  ancho: number
  fondo: number
  /** Los equipos de suelo ocupan el hueco de un rack entero. */
  suelo?: { ancho: number; alto: number; fondo: number }
  /** Se puede montar en vertical en el lateral trasero del rack. */
  lateral?: boolean
  /** Los switches se montan con los puertos hacia la parte trasera. */
  girado?: boolean
  color: string
  piezas: () => Piezas
}

const NEGRO = '#1d2023'
const HUECO = '#050607'
const METAL = '#a9b0b5'
const GRAFITO = '#34393d'
const SERIGRAFIA = '#d5dadd'

const TAM: Record<TipoPuerto, [number, number]> = {
  rj45: [13.5, 11.5], sfp: [14, 9.6], qsfp: [19, 9.6], c13: [27, 20], c14: [27, 20], c19: [31, 24], usb: [13, 6],
}

export const familia = (t: TipoPuerto): Familia =>
  t === 'usb' ? 'usb' : t === 'rj45' ? 'red' : t === 'sfp' || t === 'qsfp' ? 'fibra' : 'corriente'

export const NOMBRE_TIPO: Record<TipoPuerto, string> = {
  rj45: 'RJ45', sfp: 'SFP', qsfp: 'QSFP', c13: 'Toma C13', c14: 'Entrada C14', c19: 'Toma C19', usb: 'USB',
}

export const cablePorDefecto = (a: Puerto, b: Puerto): TipoCable => {
  const f = familia(a.tipo)
  if (f === 'corriente') return 'corriente'
  if (f === 'red') return 'cobre'
  return a.tipo === 'qsfp' && b.tipo === 'qsfp' ? 'dac' : 'fibra'
}

/** Devuelve el motivo por el que dos puertos no encajan, o null si encajan. */
export function incompatibles(a: Puerto, b: Puerto): string | null {
  const [fa, fb] = [familia(a.tipo), familia(b.tipo)]
  if (fa !== fb) return `Un ${NOMBRE_TIPO[a.tipo]} no encaja en un ${NOMBRE_TIPO[b.tipo]}`
  if (fa === 'corriente') {
    const entrada = (t: TipoPuerto) => t === 'c14'
    if (entrada(a.tipo) === entrada(b.tipo)) return 'La corriente va de una toma de la PDU a una entrada del equipo'
  }
  if ((a.uso === 'fc' && b.uso === 'eth') || (a.uso === 'eth' && b.uso === 'fc')) return 'Un puerto es Fibre Channel y el otro es Ethernet'
  return null
}

// ───────────── Tarjetas para las ranuras ─────────────

export interface Tarjeta {
  id: string
  nombre: string
  puertos: { tipo: TipoPuerto; uso: Puerto['uso'] }[]
}

const rep = (n: number, tipo: TipoPuerto, uso: Puerto['uso']) => Array.from({ length: n }, () => ({ tipo, uso }))

export const TARJETAS: Tarjeta[] = [
  { id: 'vacia', nombre: 'Vacía (tapa ciega)', puertos: [] },
  { id: 'fc2', nombre: 'Fibre Channel, 2 puertos', puertos: rep(2, 'sfp', 'fc') },
  { id: 'fc4', nombre: 'Fibre Channel, 4 puertos', puertos: rep(4, 'sfp', 'fc') },
  { id: 'sfp2', nombre: 'Ethernet 10/25 GbE SFP, 2 puertos', puertos: rep(2, 'sfp', 'eth') },
  { id: 'sfp4', nombre: 'Ethernet 10/25 GbE SFP, 4 puertos', puertos: rep(4, 'sfp', 'eth') },
  { id: 'qsfp2', nombre: 'Ethernet 100 GbE QSFP28, 2 puertos', puertos: rep(2, 'qsfp', 'eth') },
  { id: 'rj2', nombre: 'Ethernet RJ45, 2 puertos', puertos: rep(2, 'rj45', 'eth') },
  { id: 'rj4', nombre: 'Ethernet RJ45, 4 puertos', puertos: rep(4, 'rj45', 'eth') },
  { id: 'usb2', nombre: 'USB, 2 puertos', puertos: rep(2, 'usb', 'usb') },
  { id: 'interna', nombre: 'Tarjeta interna, sin puertos', puertos: [] },
]
export const tarjeta = (id: string) => TARJETAS.find((t) => t.id === id) ?? TARJETAS[0]

// ───────────── Constructor de caras ─────────────

class Hoja {
  p: Piezas = { cajas: [], trazos: [], puertos: [], ranuras: [] }
  constructor(readonly alto: number, readonly ancho = ANCHO) {}

  caja(cara: Cara, x: number, y: number, w: number, h: number, d: number, color: string, z = 0) {
    this.p.cajas.push({ cara, x, y, w, h, z, d, color })
    return this
  }
  /** Altura de la chapa en un punto, para que nada quede hundido en ella. */
  relieve(cara: Cara, x: number, y: number) {
    return this.p.cajas.reduce((m, c) => (c.cara === cara && x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h ? Math.max(m, c.z + c.d) : m), 0)
  }
  texto(cara: Cara, x: number, y: number, texto: string, mm = 4, color = SERIGRAFIA, peso = 500, al: CanvasTextAlign = 'left') {
    this.p.trazos.push({ t: 'texto', cara, x, y, texto, mm, color, peso, al })
    return this
  }
  rejilla(cara: Cara, x: number, y: number, w: number, h: number) {
    this.p.trazos.push({ t: 'rejilla', cara, x, y, w, h })
    return this
  }
  zona(cara: Cara, x: number, y: number, w: number, h: number, color: string) {
    this.p.trazos.push({ t: 'zona', cara, x, y, w, h, color })
    return this
  }
  /** Conector con jaula metálica en relieve y su led. (x, y) es el centro. */
  puerto(cara: Cara, id: string, tipo: TipoPuerto, uso: Puerto['uso'], x: number, y: number, girado = false, rotulo?: string, abajo = false) {
    let [w, h] = TAM[tipo]
    if (girado) [w, h] = [h, w]
    this.p.puertos.push({ id, tipo, cara, x, y, w, h, uso })
    dibujarConector(this.p.cajas, cara, tipo, x, y, w, h, this.relieve(cara, x, y))
    if (rotulo) this.texto(cara, x, abajo ? y + h / 2 + 4.6 : y - h / 2 - 2, rotulo, 3.1, SERIGRAFIA, 500, 'center')
    return this
  }
  ranura(id: string, cara: Cara, x: number, y: number, w: number, h: number, defecto = 'vacia') {
    this.p.ranuras.push({ id, cara, x, y, w, h, defecto })
    return this
  }
  /** Fuente extraíble: ventilador, asa y entrada C14. */
  fuente(cara: Cara, id: string, x: number, y: number, w: number, h: number) {
    this.caja(cara, x, y, w, h, 1.5, '#7f878c')
    const vertical = h > w
    const r = Math.min(vertical ? w : h, vertical ? h / 2 : w / 2) / 2 - 3
    const fx = vertical ? x + w / 2 : x + w - r - 5
    const fy = vertical ? y + r + 5 : y + h / 2
    this.caja(cara, fx - r, fy - r, r * 2, r * 2, 0.4, '#2a2e31', 1.5)
    for (let i = -2; i <= 2; i++) this.caja(cara, fx - r, fy + (i * r) / 2.6 - 0.5, r * 2, 1, 0.5, '#8d959a', 1.8)
    const px = vertical ? x + w / 2 : x + 20
    const py = vertical ? y + h - 16 : y + h / 2
    this.puerto(cara, id, 'c14', 'corriente', px, py)
    if (vertical) this.caja(cara, x + 4, y + h / 2 - 2, w - 8, 3.5, 11, '#c05a2b', 1.5)
    else this.caja(cara, x + 37, y + 6, 3.5, h - 12, 11, '#c05a2b', 1.5)
    this.caja(cara, x + w - 5, y + 2.5, 2.2, 2.2, 0.6, '#5fe08a', 1.5)
    return this
  }
  /** Discos de 2,5" en vertical. */
  discos(n: number, x: number, y: number, paso: number, h: number, vacios = 0, color = '#2b3034') {
    for (let i = 0; i < n; i++) {
      const px = x + i * paso
      const lleno = i < n - vacios
      this.caja('frontal', px + 0.5, y, paso - 1, h, 4, lleno ? color : '#17191b')
      if (!lleno) continue
      this.caja('frontal', px + 2, y + 9, paso - 4, h * 0.55, 0.5, '#101214', 4)
      this.caja('frontal', px + paso / 2 - 2, y + h - 14, 4, 11, 2.5, '#5b646a', 4)
      this.caja('frontal', px + paso / 2 - 1, y + 3.5, 2, 2, 0.6, i % 5 === 3 ? '#4aa3ff' : '#5fe08a', 4)
    }
    return this
  }
  orejas(cara: Cara = 'frontal') {
    this.caja(cara, -21, 0, 20.5, this.alto, 3, GRAFITO, -3)
    this.caja(cara, this.ancho + 0.5, 0, 20.5, this.alto, 3, GRAFITO, -3)
    for (const x of [-13, this.ancho + 9])
      for (const y of this.alto < 60 ? [this.alto / 2] : [16, this.alto - 16]) this.caja(cara, x, y - 2, 4, 4, 1.4, METAL)
    return this
  }
}

function dibujarConector(c: Caja[], cara: Cara, tipo: TipoPuerto, x: number, y: number, w: number, h: number, base: number) {
  const add = (dx: number, dy: number, cw: number, ch: number, d: number, color: string, z = 0) =>
    c.push({ cara, x: x - w / 2 + dx, y: y - h / 2 + dy, w: cw, h: ch, z: z + base, d, color })
  add(0, 0, w, h, 0.6, HUECO)
  if (tipo === 'c13' || tipo === 'c14' || tipo === 'c19') {
    const macho = tipo === 'c14'
    add(0, 0, w, 1.8, 3.4, '#0c0d0e'); add(0, h - 1.8, w, 1.8, 3.4, '#0c0d0e')
    add(0, 0, 1.8, h, 3.4, '#0c0d0e'); add(w - 1.8, 0, 1.8, h, 3.4, '#0c0d0e')
    if (!macho) add(3.2, 3.2, w - 6.4, h - 6.4, 2.2, '#26292c')
    for (const [px, py] of [[-6, 2], [0, -3], [6, 2]])
      add(w / 2 + px - 0.9, h / 2 + py - 2.4, 1.8, 4.8, macho ? 2.6 : 0.3, macho ? '#d9dcdd' : '#000', macho ? 0.6 : 2.2)
    return
  }
  if (tipo === 'usb') { add(1.5, h / 2 - 0.9, w - 3, 1.8, 0.8, '#e8e8e8', 0.6); return }
  const m = tipo === 'rj45' ? 1.5 : 0.8
  const color = tipo === 'rj45' ? '#c3c8cb' : '#cfd5d8'
  add(0, 0, w, m, 2.6, color); add(0, h - m, w, m, 2.6, color)
  add(0, 0, m, h, 2.6, color); add(w - m, 0, m, h, 2.6, color)
  if (tipo === 'rj45') {
    for (let i = 0; i < 6; i++) add(3.2 + i * 1.25, 1.5, 0.6, 2.4, 0.5, '#d8b04a', 0.6)
    add(w / 2 - 2.4, h - 3.6, 4.8, 2.2, 0.5, '#3a3f43', 0.6)
  }
}

/** Bloques de puertos en dos filas, con separación cada `grupo` columnas. */
function dosFilas(
  h: Hoja, cara: Cara, columnas: number, x0: number, paso: number, grupo: number, hueco: number,
  tipo: TipoPuerto, uso: Puerto['uso'], id: (col: number, fila: 0 | 1) => string, yArriba = 15, yAbajo = 30,
) {
  for (let c = 0; c < columnas; c++) {
    const x = x0 + c * paso + Math.floor(c / grupo) * hueco
    for (const f of [0, 1] as const) {
      const n = id(c, f)
      h.puerto(cara, n, tipo, uso, x, f ? yAbajo : yArriba, false, n, f === 1)
    }
  }
}

const parImpar = (c: number, f: 0 | 1) => String(c * 2 + 1 + f)
/** Numeración Brocade FC: 0-3 arriba, 4-7 abajo, 8-11 arriba… */
const brocade = (c: number, f: 0 | 1) => String(Math.floor(c / 4) * 8 + (c % 4) + f * 4)

const altoDe = (u: number) => u * U - 0.8

// ───────────── Switches ─────────────

function traseraSwitch(h: Hoja, ancho = ANCHO) {
  h.fuente('trasera', 'PSU1', 8, 3, 108, h.alto - 6)
  h.fuente('trasera', 'PSU2', ancho - 116, 3, 108, h.alto - 6)
  h.rejilla('trasera', 126, 5, ancho - 252, h.alto - 10)
}

function brocadeFc(columnas: number, rotulo: string) {
  return () => {
    const h = new Hoja(altoDe(1)).orejas()
    h.puerto('frontal', 'mgmt', 'rj45', 'gestion', 21, 14, false, undefined).texto('frontal', 21, 26, 'MGMT', 2.8, SERIGRAFIA, 500, 'center')
    h.puerto('frontal', 'consola', 'rj45', 'gestion', 39, 14).texto('frontal', 39, 26, '10101', 2.8, SERIGRAFIA, 500, 'center')
    h.texto('frontal', 9, 38, rotulo, 4, '#ffffff', 600)
    const x0 = columnas === 24 ? 66 : 190
    dosFilas(h, 'frontal', columnas, x0, 14.7, 4, 3.5, 'sfp', 'fc', brocade)
    if (columnas < 24) h.rejilla('frontal', 70, 6, 100, 24)
    traseraSwitch(h)
    return h.p
  }
}

function vdx() {
  const h = new Hoja(altoDe(1)).orejas()
  h.texto('frontal', 6, 39, 'VDX 6740', 4, '#ffffff', 600)
  h.puerto('frontal', 'mgmt', 'rj45', 'gestion', 14, 14).texto('frontal', 14, 26, 'MGMT', 2.6, SERIGRAFIA, 500, 'center')
  dosFilas(h, 'frontal', 24, 32, 14.4, 8, 2.5, 'sfp', 'eth', parImpar)
  dosFilas(h, 'frontal', 2, 392, 21, 9, 0, 'qsfp', 'eth', (c, f) => String(49 + c * 2 + f))
  traseraSwitch(h)
  return h.p
}

function g8124() {
  const h = new Hoja(altoDe(1)).orejas()
  h.texto('frontal', 8, 11, 'IBM', 6.5, '#ffffff', 700).texto('frontal', 8, 39, 'RackSwitch G8124E', 3.8, '#ffffff', 600)
  h.puerto('frontal', 'mgmtA', 'rj45', 'gestion', 78, 15, false, 'MGMT A').puerto('frontal', 'mgmtB', 'rj45', 'gestion', 95, 15, false, 'MGMT B')
  h.rejilla('frontal', 110, 6, 80, 30)
  dosFilas(h, 'frontal', 12, 214, 17.2, 4, 4, 'sfp', 'eth', parImpar)
  traseraSwitch(h)
  return h.p
}

function rackSwitchCobre(columnas: number, nombre: string, ids: string[]) {
  return () => {
    const h = new Hoja(altoDe(1)).orejas()
    h.texto('frontal', 7, 11, 'IBM', 6, '#ffffff', 700).texto('frontal', 7, 39, nombre, 3.6, '#ffffff', 600)
    const ancho = columnas * 14.2
    const x0 = 392 - ancho
    dosFilas(h, 'frontal', columnas, x0, 14.2, 6, 2.2, 'rj45', 'eth', parImpar)
    if (columnas < 20) h.rejilla('frontal', 70, 6, x0 - 90, 30)
    ids.forEach((id, i) => h.puerto('frontal', id, 'sfp', 'eth', 411 + Math.floor(i / 2) * 16, i % 2 ? 30 : 15, false, id, i % 2 === 1))
    traseraSwitch(h)
    return h.p
  }
}

const mellanox12 = (rotulo: string) => () => {
  const w = 200
  const h = new Hoja(altoDe(1), w)
  h.zona('frontal', 32, 1, 136, h.alto - 2, '#8f96c4')
  h.puerto('frontal', 'PSU1', 'c14', 'corriente', 16, 22).puerto('frontal', 'PSU2', 'c14', 'corriente', 184, 22)
  dosFilas(h, 'frontal', 6, 46, 19.6, 6, 0, 'qsfp', 'eth', parImpar)
  h.puerto('frontal', 'mgmt', 'rj45', 'gestion', 161.5, 15).puerto('frontal', 'consola', 'rj45', 'gestion', 161.5, 30)
  h.rejilla('trasera', 8, 5, w - 16, h.alto - 10).texto('trasera', w / 2, 41, rotulo, 3.6, SERIGRAFIA, 600, 'center')
  bandeja(h)
  return h.p
}

function sn2100() {
  const w = 200
  const h = new Hoja(altoDe(1), w)
  dosFilas(h, 'frontal', 8, 17, 21.6, 4, 3, 'qsfp', 'eth', parImpar)
  h.fuente('trasera', 'PSU1', 4, 4, 62, h.alto - 8).fuente('trasera', 'PSU2', w - 66, 4, 62, h.alto - 8)
  h.puerto('trasera', 'mgmt', 'rj45', 'gestion', 90, 15).puerto('trasera', 'consola', 'rj45', 'gestion', 110, 15)
  h.texto('trasera', 100, 38, 'SN2100', 4, SERIGRAFIA, 600, 'center')
  bandeja(h)
  return h.p
}

/** Los equipos de medio ancho van en una bandeja de 19". */
function bandeja(h: Hoja) {
  const lado = (ANCHO + 42 - h.ancho) / 2
  for (const x of [-lado, h.ancho]) {
    h.caja('frontal', x, 0, lado, h.alto, 2.5, '#3b4146', -3)
    h.caja('frontal', x + 6, h.alto / 2 - 1, lado - 12, 2, 0.6, '#2a2f33')
  }
}

// ───────────── Almacenamiento ─────────────

/** Cabina 2U con dos controladoras superpuestas (familia FlashSystem). */
function flash(nombre: string, bezel: string, tarjetas = ['fc4', 'vacia', 'vacia'], discos = 24) {
  return () => {
    const h = new Hoja(altoDe(2)).orejas()
    h.discos(24, 10, 6, 17.5, 72, 24 - discos)
    h.caja('frontal', 0, 0, 9, h.alto, 6, bezel).caja('frontal', 431, 0, 9, h.alto, 6, bezel)
    h.texto('frontal', 14, h.alto - 2.6, nombre, 4.4, '#ffffff', 600)
    h.texto('frontal', 424, h.alto - 2.6, 'IBM', 5, '#ffffff', 700, 'right')
    h.fuente('trasera', 'PSU1', 2, 3, 46, h.alto - 6).fuente('trasera', 'PSU2', 392, 3, 46, h.alto - 6)
    ;['C1', 'C2'].forEach((c, i) => {
      const y = 2 + i * 43
      h.caja('trasera', 51, y, 338, 41, 1.2, '#8b9297')
      h.texto('trasera', 55, y + 7, i ? 'Controladora 2 (abajo)' : 'Controladora 1 (arriba)', 3.6, '#101214', 600)
      controladora(h, c, 55, y + 24, tarjetas)
    })
    return h.p
  }
}

function controladora(h: Hoja, c: string, x: number, y: number, tarjetas: string[]) {
  for (let i = 0; i < 4; i++) h.puerto('trasera', `${c}/E${i + 1}`, 'rj45', 'eth', x + 9 + i * 15.5, y, false, i === 3 ? '4 T' : String(i + 1), true)
  tarjetas.forEach((t, i) => h.ranura(`${c}/S${i + 1}`, 'trasera', x + 72 + i * 86, y - 9, 83, 22, t))
}

/** Cabina 2U con las controladoras una al lado de la otra. */
function v7000() {
  const h = new Hoja(altoDe(2)).orejas()
  h.discos(24, 10, 6, 17.5, 72, 4, '#3a4045')
  h.caja('frontal', 0, 0, 9, h.alto, 6, '#101214').caja('frontal', 431, 0, 9, h.alto, 6, '#101214')
  h.texto('frontal', 14, h.alto - 2.6, 'Storwize V7000', 4.4, '#ffffff', 600)
  ;['C1', 'C2'].forEach((c, i) => {
    const x = 3 + i * 219
    h.caja('trasera', x, 2, 215, 50, 1.2, '#8b9297').texto('trasera', x + 4, 9, `Controladora ${i + 1}`, 3.8, '#101214', 600)
    for (let k = 0; k < 3; k++) h.puerto('trasera', `${c}/E${k + 1}`, 'rj45', 'eth', x + 13 + k * 16, 30, false, String(k + 1), true)
    h.ranura(`${c}/S1`, 'trasera', x + 58, 16, 76, 24, 'fc4').ranura(`${c}/S2`, 'trasera', x + 137, 16, 74, 24)
    h.fuente('trasera', `PSU${i + 1}`, x, 54, 215, 32)
  })
  return h.p
}

function svc() {
  const h = new Hoja(altoDe(2)).orejas()
  h.discos(4, 14, 8, 18, 70, 2).rejilla('frontal', 96, 8, 270, 70)
  h.texto('frontal', 372, 18, 'SAN Volume', 4.4, '#ffffff', 600).texto('frontal', 372, 25, 'Controller', 4.4, '#ffffff', 600)
  h.caja('frontal', 374, 46, 10, 10, 1.4, '#39424a').caja('frontal', 390, 50, 3, 3, 0.8, '#5fe08a')
  h.fuente('trasera', 'PSU1', 4, 4, 100, 38).fuente('trasera', 'PSU2', 4, 45, 100, 38)
  for (let i = 0; i < 3; i++) h.puerto('trasera', `E${i + 1}`, 'rj45', 'eth', 124 + i * 17, 70, false, String(i + 1))
  h.puerto('trasera', 'T', 'rj45', 'gestion', 175, 70, false, 'T')
  for (let i = 0; i < 6; i++) h.ranura(`S${i + 1}`, 'trasera', 190 + (i % 3) * 82, 6 + Math.floor(i / 3) * 40, 78, 34, i === 0 ? 'fc4' : 'vacia')
  return h.p
}

// ───────────── Servidores ─────────────

interface DefServidor {
  u: number
  nombre: string
  marca: string
  frente: 'discos' | 'rejilla' | 'mixto'
  /** Tarjetas de serie, una por ranura. */
  ranuras: string[]
  /** Nombre real de cada ranura; si falta, S1, S2… */
  nombres?: string[]
  /** Fuentes por columna. */
  pila?: number
  vertical?: boolean
  fuentes: number
  /** Puertos integrados: [id, tipo, uso]. */
  integrados: [string, TipoPuerto, Puerto['uso']][]
  acento?: string
}

function servidor(d: DefServidor) {
  return () => {
    const alto = altoDe(d.u)
    const h = new Hoja(alto).orejas()
    const acento = d.acento ?? '#3f464b'

    if (d.frente === 'discos') {
      if (d.u === 1) {
        for (let i = 0; i < 8; i++) {
          h.caja('frontal', 12 + i * 41, 14, 39, 24, 4, '#24282b').caja('frontal', 16 + i * 41, 18, 24, 16, 0.6, '#0f1113', 4)
          h.caja('frontal', 44 + i * 41, 20, 3, 12, 2.4, '#8b949a', 4)
        }
      } else h.discos(16, 14, 10, 20, alto - 20, 6)
    } else if (d.frente === 'mixto') {
      h.rejilla('frontal', 10, 8, 420, alto * 0.5)
      h.discos(d.u > 2 ? 12 : 8, 12, alto * 0.58, 20, alto * 0.38, 2)
      h.zona('frontal', 300, alto * 0.6, 128, alto * 0.34, '#0f1113')
    } else h.rejilla('frontal', 10, 7, 330, alto - 14)
    h.caja('frontal', 352, d.frente === 'mixto' ? alto * 0.62 : 5, 76, 0.8, 0.8, acento)
    const ty = d.frente === 'mixto' ? alto * 0.76 : d.u === 1 ? 17 : 26
    h.texto('frontal', 354, ty, d.marca, d.u === 1 ? 6 : 8, '#ffffff', 700)
    h.texto('frontal', 354, ty + (d.u === 1 ? 8 : 10), d.nombre, d.u === 1 ? 4.6 : 5.6, SERIGRAFIA, 500)
    h.caja('frontal', 418, alto - 14, 8, 8, 1.6, '#cfd5d8').caja('frontal', 410, alto - 11, 2.6, 2.6, 0.8, '#5fe08a')

    // Trasera: fuentes a la izquierda, puertos integrados al centro, ranuras a la derecha.
    const filas = d.pila ?? (d.u === 1 ? 1 : 2)
    const nombre = (i: number) => d.nombres?.[i] ?? `S${i + 1}`
    const pw = d.u === 1 ? 62 : 104
    const ph = d.u === 1 ? alto - 6 : Math.min(40, (alto - 8) / 2)
    for (let i = 0; i < d.fuentes; i++) {
      const col = Math.floor(i / filas)
      h.fuente('trasera', `PSU${i + 1}`, 3 + col * (pw + 3), 3 + (i % filas) * (ph + 2.5), pw, ph)
    }
    const finFuentes = 3 + Math.ceil(d.fuentes / filas) * (pw + 3)
    const porFila = d.u === 1 ? Math.ceil(d.integrados.length / 2) : 4
    d.integrados.forEach(([id, tipo, uso], i) => {
      const x = finFuentes + 12 + (i % porFila) * 19.5
      const y = d.u === 1 ? 14 + Math.floor(i / porFila) * 17 : alto - 14 - (Math.floor((d.integrados.length - 1) / porFila) - Math.floor(i / porFila)) * 21
      h.puerto('trasera', id, tipo, uso, x, y, false, d.u === 1 ? undefined : id)
    })
    const finInt = finFuentes + 6 + Math.min(porFila, d.integrados.length) * 19.5
    const n = d.ranuras.length
    if (d.vertical) {
      const paso = Math.min(30, (ANCHO - finInt - 6) / n)
      const hr = Math.min(alto - 10, 112)
      d.ranuras.forEach((t, i) => h.ranura(nombre(i), 'trasera', ANCHO - 4 - (n - i) * paso, 5, paso - 3, hr, t))
      if (alto - hr > 25) h.rejilla('trasera', finInt + 4, hr + 12, ANCHO - finInt - 12, alto - hr - 18)
    } else {
      const cols = d.u === 1 ? n : Math.ceil(n / 3)
      const fil = d.u === 1 ? 1 : 3
      const wr = Math.min(94, (ANCHO - finInt - 6) / cols - 3)
      const hr = d.u === 1 ? 26 : (alto - 12) / fil - 2
      d.ranuras.forEach((t, i) =>
        h.ranura(nombre(i), 'trasera', ANCHO - 4 - (cols - Math.floor(i / fil)) * (wr + 3), 6 + (i % fil) * (hr + 2), wr, hr, t))
    }
    if (d.u > 1) h.rejilla('trasera', finFuentes + 2, 5, Math.max(20, finInt - finFuentes - 6), alto * 0.42)
    return h.p
  }
}

const hmc = (n = 2): DefServidor['integrados'] => [
  ...Array.from({ length: n }, (_, i) => [`HMC${i + 1}`, 'rj45', 'gestion'] as [string, TipoPuerto, 'gestion']),
  ['USB1', 'usb', 'usb'],
]
const bmcRed = (red: number, bmc = 'BMC'): DefServidor['integrados'] => [
  ...Array.from({ length: red }, (_, i) => [`NIC${i + 1}`, 'rj45', 'eth'] as [string, TipoPuerto, 'eth']),
  [bmc, 'rj45', 'gestion'], ['USB1', 'usb', 'usb'],
]
const v = (n: number) => Array<string>(n).fill('vacia')
/** Ranuras PCIe tal y como las nombra la HMC. */
const C_P10 = ['C0', 'C1', 'C2', 'C3', 'C4', 'C7', 'C8', 'C9', 'C10', 'C11']
const C_P8 = ['C2', 'C3', 'C5', 'C6', 'C7', 'C9', 'C10', 'C11', 'C12']

// ───────────── IBM Z, PDU y gestión ─────────────

const Z_ANCHO = 600
const Z_ALTO = 1980
function z15() {
  const h = new Hoja(Z_ALTO, Z_ANCHO)
  h.caja('frontal', 8, 10, Z_ANCHO - 16, Z_ALTO - 20, 14, '#15181a')
  // Puerta facetada
  for (let i = 0; i < 26; i++) h.caja('frontal', 22 + (i % 2) * 6, 40 + i * 73, Z_ANCHO - 56, 66, 5 + (i % 2) * 5, i % 2 ? '#1f2427' : '#24292d', 14)
  h.caja('frontal', 22, 36, 5, Z_ALTO - 72, 13, '#3d7bff', 14)
  h.caja('frontal', 400, 120, 140, 60, 3, '#0a0b0c', 24)
  h.texto('trasera', 40, 52, 'IBM z15', 26, '#ffffff', 700)
  // Cajones de E/S con adaptadores FICON/FCP y OSA
  for (let c = 0; c < 2; c++) {
    const y = 760 + c * 340
    h.caja('trasera', 40, y - 24, 520, 300, 3, '#50575c').texto('trasera', 48, y - 8, `Cajón de E/S ${c + 1}`, 12, '#ffffff', 600)
    for (let s = 0; s < 8; s++) h.ranura(`IO${c + 1}/S${s + 1}`, 'trasera', 52 + s * 62, y + 4, 54, 250, s < 3 ? 'fc2' : s < 5 ? 'sfp2' : 'vacia')
  }
  h.rejilla('trasera', 40, 90, 520, 560)
  h.puerto('trasera', 'SE1', 'rj45', 'gestion', 80, 690, false, 'SE 1').puerto('trasera', 'SE2', 'rj45', 'gestion', 110, 690, false, 'SE 2')
  for (let i = 0; i < 2; i++) h.fuente('trasera', `PSU${i + 1}`, 60 + i * 260, 1480, 220, 60)
  h.rejilla('trasera', 40, 1600, 520, 320)
  return h.p
}

function pdu(tomas: number, c19 = 0) {
  return () => {
    const h = new Hoja(altoDe(1)).orejas()
    const paso = 366 / (tomas + c19 * 1.25)
    let x = 62
    for (let i = 0; i < c19; i++) { h.puerto('frontal', `C19-${i + 1}`, 'c19', 'corriente', x + paso * 0.6, 23, false, String(i + 1)); x += paso * 1.25 }
    for (let i = 0; i < tomas; i++) { h.puerto('frontal', String(i + 1), 'c13', 'corriente', x + paso / 2, 23, false, String(i + 1)); x += paso }
    h.puerto('frontal', 'red', 'rj45', 'gestion', 44, 16).puerto('frontal', 'consola', 'rj45', 'gestion', 44, 31)
    h.texto('frontal', 5, 12, 'IBM', 5.5, '#ffffff', 700).texto('frontal', 5, 20, 'PDU', 4.5, SERIGRAFIA)
    h.caja('frontal', 8, 28, 3, 3, 0.8, '#5fe08a')
    h.caja('trasera', 180, 8, 80, 28, 10, '#101214')
    return h.p
  }
}

function panel(tipo: 'rj45' | 'sfp') {
  return () => {
    const h = new Hoja(altoDe(1)).orejas()
    for (let i = 0; i < 24; i++)
      h.puerto('frontal', String(i + 1), tipo, tipo === 'rj45' ? 'eth' : 'fc', 20 + i * 17 + Math.floor(i / 6) * 3, 24, false, String(i + 1))
    return h.p
  }
}

function tapa() {
  const h = new Hoja(altoDe(1)).orejas()
  h.caja('frontal', 0, 0, ANCHO, h.alto, 3, '#2a2e31', -3)
  return h.p
}

const P = (id: string, nombre: string, detalle: string, fondo: number, d: Omit<DefServidor, 'nombre' | 'marca'>): Modelo => ({
  id, nombre, detalle, categoria: 'Power', alturaU: d.u, ancho: ANCHO, fondo, color: NEGRO,
  piezas: servidor({ ...d, nombre: nombre.replace('IBM ', ''), marca: 'IBM', acento: '#3d7bff' }),
})
const X = (id: string, nombre: string, marca: string, rotulo: string, detalle: string, d: Omit<DefServidor, 'nombre' | 'marca'>): Modelo => ({
  id, nombre, detalle, categoria: 'Servidores x86', alturaU: d.u, ancho: ANCHO, fondo: 720, color: '#2a2e31',
  piezas: servidor({ ...d, nombre: rotulo, marca }),
})
const S = (id: string, nombre: string, detalle: string, piezas: () => Piezas, ancho = ANCHO, fondo = 440, color = NEGRO): Modelo => ({
  id, nombre, detalle, categoria: 'Switches', alturaU: 1, ancho, fondo, girado: true, color, piezas,
})
const A = (id: string, nombre: string, detalle: string, piezas: () => Piezas): Modelo => ({
  id, nombre, detalle, categoria: 'Almacenamiento', alturaU: 2, ancho: ANCHO, fondo: 760, color: '#25292c', piezas,
})

export const CATALOGO: Modelo[] = [
  S('san24b', 'IBM SAN24B-5', 'Brocade 6505, 24 puertos FC', brocadeFc(12, 'SAN24B-5')),
  S('san24b6', 'IBM SAN24B-6', 'Brocade G610, 24 puertos FC de 32 Gb', brocadeFc(12, 'SAN24B-6')),
  S('san48b', 'IBM SAN48B-5', 'Brocade 6510, 48 puertos FC', brocadeFc(24, 'SAN48B')),
  S('vdx6740', 'Brocade VDX 6740', '48 SFP+ y 4 QSFP+', vdx),
  S('g8124e', 'IBM G8124E', '24 puertos SFP+ de 10 GbE', g8124),
  S('g7028', 'IBM G7028', '24 RJ45 y 4 SFP+', rackSwitchCobre(12, 'RackSwitch G7028', ['26', '25', '28', '27'])),
  S('g8052', 'IBM G8052', '48 RJ45 y 4 SFP+', rackSwitchCobre(24, 'G8052', ['49', '50', '51', '52'])),
  S('sx6012', 'Mellanox SX6012', '12 QSFP, medio ancho', mellanox12('Mellanox SX6012'), 200, 400, '#23262b'),
  S('sx1012', 'Mellanox SX1012', '12 QSFP de 40 GbE, medio ancho', mellanox12('Mellanox SX1012'), 200, 400, '#23262b'),
  S('sn2100', 'Mellanox SN2100', '16 QSFP28 de 100 GbE, medio ancho', sn2100, 200, 508, '#23262b'),

  P('e980', 'IBM Power E980', 'Nodo de 5U, 8 ranuras PCIe', 865, { u: 5, frente: 'mixto', vertical: true, fuentes: 4, ranuras: ['fc2', 'fc2', 'sfp4', 'rj4', ...v(4)], integrados: hmc() }),
  P('s1124', 'IBM Power S1124', 'Power11, 4U', 800, { u: 4, frente: 'mixto', vertical: true, fuentes: 4, pila: 4, ranuras: ['sfp4', 'fc4', 'vacia', 'vacia', 'vacia', 'sfp4', 'fc4', 'vacia', 'interna', 'vacia'], nombres: C_P10, integrados: hmc() }),
  P('s1022', 'IBM Power S1022', 'Power10, 2U', 813, { u: 2, frente: 'mixto', vertical: true, fuentes: 2, ranuras: ['sfp2', 'vacia', 'fc2', 'vacia', 'vacia', 'sfp2', 'fc2', 'vacia', 'interna', 'vacia'], nombres: C_P10, integrados: hmc() }),
  P('s924', 'IBM Power S924', 'Power9, 4U', 769, { u: 4, frente: 'mixto', vertical: true, fuentes: 4, ranuras: ['fc2', 'fc2', 'rj4', ...v(5)], integrados: hmc() }),
  P('s812l', 'IBM Power S812L', 'Power8, 2U', 750, { u: 2, frente: 'mixto', vertical: true, fuentes: 2, ranuras: ['fc2', 'rj4', ...v(4)], integrados: hmc() }),
  P('s822l', 'IBM Power S822L', 'Power8, 2U', 750, { u: 2, frente: 'mixto', vertical: true, fuentes: 2, ranuras: ['vacia', 'fc2', 'vacia', 'fc2', 'vacia', 'vacia', 'rj4', 'vacia', 'vacia'], nombres: C_P8, integrados: hmc() }),
  P('ac922', 'IBM Power AC922', 'Newell, Power9 con GPU, 2U', 845, { u: 2, frente: 'rejilla', vertical: true, fuentes: 2, ranuras: ['sfp2', ...v(3)], integrados: bmcRed(2) }),
  P('ic922', 'IBM Power IC922', 'Power9, 2U', 780, { u: 2, frente: 'discos', vertical: true, fuentes: 2, ranuras: ['sfp2', ...v(5)], integrados: bmcRed(2) }),
  P('s822lc', 'IBM Power S822LC', 'Minsky, Power8 con GPU, 2U', 820, { u: 2, frente: 'rejilla', vertical: true, fuentes: 2, ranuras: ['sfp2', ...v(2)], integrados: bmcRed(2) }),
  P('s821lc', 'IBM Power S821LC', 'Power8, 1U', 750, { u: 1, frente: 'discos', fuentes: 2, ranuras: ['sfp2', 'vacia'], integrados: bmcRed(2) }),

  A('fs9110', 'IBM FlashSystem 9110', '2U, 24 NVMe, dos controladoras', flash('FlashSystem 9110', '#1c4fd6')),
  A('fs7200', 'IBM FlashSystem 7200', '2U, 24 NVMe, dos controladoras', flash('FlashSystem 7200', '#0f1113')),
  A('fs7300', 'IBM FlashSystem 7300', '2U, 24 NVMe, dos controladoras', flash('FlashSystem 7300', '#0f1113')),
  A('v5100', 'IBM Storwize V5100', '2U, dos controladoras', flash('Storwize V5100', '#2c3236', ['fc4', 'vacia'], 16)),
  A('v7000', 'IBM Storwize V7000', '2U, controladoras en paralelo', v7000),
  A('svc', 'IBM SAN Volume Controller', 'Nodo SVC de 2U', svc),
  A('ess3000', 'IBM ESS 3000', '2U, Storage Scale', flash('Elastic Storage System 3000', '#1c4fd6', ['qsfp2', 'qsfp2', 'vacia'])),

  X('supermicro2u', 'Supermicro 2U', 'Supermicro', '2U Server', 'Host ESXi', { u: 2, frente: 'discos', vertical: true, fuentes: 2, ranuras: ['fc2', 'sfp2', ...v(4)], integrados: bmcRed(2, 'IPMI') }),
  X('sys610c', 'Supermicro SYS-610C-TR', 'Supermicro', 'SYS-610C-TR', '1U, la ranura 3 es la segunda AIOM', { u: 1, frente: 'discos', fuentes: 2, ranuras: ['vacia', 'vacia', 'qsfp2'], integrados: bmcRed(2, 'IPMI') }),
  X('x3650m5', 'Lenovo System x3650 M5', 'Lenovo', 'System x3650 M5', '2U', { u: 2, frente: 'discos', fuentes: 2, ranuras: v(8), integrados: bmcRed(4, 'IMM') }),
  X('r650', 'Dell PowerEdge R650', 'DELL', 'R650', '1U', { u: 1, frente: 'discos', fuentes: 2, ranuras: ['fc2', 'sfp2'], integrados: bmcRed(2, 'iDRAC') }),
  X('r710', 'Dell PowerEdge R710', 'DELL', 'R710', '2U', { u: 2, frente: 'discos', fuentes: 2, ranuras: ['fc2', ...v(3)], integrados: bmcRed(4, 'iDRAC') }),
  X('dl380p', 'HP ProLiant DL380p Gen8', 'HP', 'DL380p', '2U', { u: 2, frente: 'discos', fuentes: 2, ranuras: ['fc2', ...v(5)], integrados: bmcRed(4, 'iLO') }),
  X('x86-1u', 'Servidor genérico 1U', 'x86', '1U', 'Para lo que no esté en el catálogo', { u: 1, frente: 'discos', fuentes: 2, ranuras: ['vacia', 'vacia'], integrados: bmcRed(2) }),
  X('x86-2u', 'Servidor genérico 2U', 'x86', '2U', 'Para lo que no esté en el catálogo', { u: 2, frente: 'discos', vertical: true, fuentes: 2, ranuras: v(6), integrados: bmcRed(4) }),

  { id: 'z15', nombre: 'IBM z15', detalle: 'Bastidor completo, ocupa el hueco de un rack', categoria: 'IBM Z', alturaU: 42, ancho: Z_ANCHO, fondo: 1050, suelo: { ancho: Z_ANCHO, alto: Z_ALTO, fondo: 1050 }, color: '#1a1d1f', piezas: z15 },

  { id: 'hmc', nombre: 'IBM HMC', detalle: 'Consola de gestión, 1U', categoria: 'Gestión y energía', alturaU: 1, ancho: ANCHO, fondo: 660, color: NEGRO, piezas: servidor({ u: 1, nombre: 'HMC', marca: 'IBM', frente: 'discos', fuentes: 2, ranuras: ['vacia'], integrados: bmcRed(4) }) },
  { id: 'pdu12', nombre: 'PDU IBM 12×C13', detalle: 'Horizontal o en el lateral del rack', categoria: 'Gestión y energía', alturaU: 1, ancho: ANCHO, fondo: 60, girado: true, lateral: true, color: NEGRO, piezas: pdu(12) },
  { id: 'pdu9', nombre: 'PDU IBM 6×C19 + 3×C13', detalle: 'Horizontal o en el lateral del rack', categoria: 'Gestión y energía', alturaU: 1, ancho: ANCHO, fondo: 60, girado: true, lateral: true, color: NEGRO, piezas: pdu(3, 6) },
  { id: 'panel-rj45', nombre: 'Panel de parcheo RJ45', detalle: '24 tomas', categoria: 'Gestión y energía', alturaU: 1, ancho: ANCHO, fondo: 90, girado: true, color: NEGRO, piezas: panel('rj45') },
  { id: 'panel-lc', nombre: 'Panel de parcheo de fibra', detalle: '24 tomas LC', categoria: 'Gestión y energía', alturaU: 1, ancho: ANCHO, fondo: 90, girado: true, color: NEGRO, piezas: panel('sfp') },
  { id: 'tapa', nombre: 'Tapa ciega', detalle: '1U', categoria: 'Gestión y energía', alturaU: 1, ancho: ANCHO, fondo: 20, color: NEGRO, piezas: tapa },
]

const porId = new Map(CATALOGO.map((m) => [m.id, m]))
export const modelo = (id: string): Modelo => porId.get(id) ?? porId.get('x86-2u')!
export const altoModelo = (m: Modelo) => m.suelo?.alto ?? altoDe(m.alturaU)

// ───────────── Equipo montado: modelo + tarjetas ─────────────

export interface Montado {
  modelo: Modelo
  cajas: Caja[]
  trazos: Trazo[]
  puertos: Puerto[]
  ranuras: (Ranura & { tarjeta: string })[]
  porId: Map<string, Puerto>
}
const cache = new Map<string, Montado>()

export function montar(e: Pick<Equipo, 'modelo' | 'tarjetas'>): Montado {
  const clave = e.modelo + JSON.stringify(Object.entries(e.tarjetas).sort())
  const previo = cache.get(clave)
  if (previo) return previo
  const m = modelo(e.modelo)
  const base = m.piezas()
  const h = new Hoja(altoModelo(m), m.ancho)
  h.p = { ...base, cajas: [...base.cajas], trazos: [...base.trazos], puertos: [...base.puertos] }
  const ranuras = base.ranuras.map((r) => ({ ...r, tarjeta: e.tarjetas[r.id] ?? r.defecto }))
  for (const r of ranuras) instalar(h, r, tarjeta(r.tarjeta))
  const montado: Montado = { modelo: m, cajas: h.p.cajas, trazos: h.p.trazos, puertos: h.p.puertos, ranuras, porId: new Map(h.p.puertos.map((p) => [p.id, p])) }
  cache.set(clave, montado)
  return montado
}

function instalar(h: Hoja, r: Ranura, t: Tarjeta) {
  const vertical = r.h > r.w
  const z = h.relieve(r.cara, r.x + r.w / 2, r.y + r.h / 2)
  h.caja(r.cara, r.x, r.y, r.w, r.h, 0.9, t.puertos.length ? '#b7bdc1' : '#6d757a', z)
  if (!t.puertos.length) {
    for (let i = 1; i < 5; i++)
      vertical
        ? h.caja(r.cara, r.x + 4, r.y + (r.h * i) / 5 - 2, r.w - 8, 4, 0.3, '#2b2f32', z + 0.9)
        : h.caja(r.cara, r.x + (r.w * i) / 5 - 2, r.y + 5, 4, r.h - 10, 0.3, '#2b2f32', z + 0.9)
    return
  }
  const n = t.puertos.length
  const largo = vertical ? r.h : r.w
  const util = Math.min(largo - 4, n * (vertical ? 25 : 21))
  t.puertos.forEach((p, i) => {
    const s = (largo - util) / 2 + (util * (i + 0.5)) / n
    const x = vertical ? r.x + r.w / 2 : r.x + s
    const y = vertical ? r.y + s : r.y + r.h / 2
    // En una ranura vertical los conectores van de canto.
    const [w] = TAM[p.tipo]
    const canto = vertical && (util / n >= w + 1)
    h.puerto(r.cara, `${r.id}/P${i + 1}`, p.tipo, p.uso, x, y, canto)
  })
}
