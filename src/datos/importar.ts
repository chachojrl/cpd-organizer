import type { Cable, Equipo, Extremo, FilaIp, Proyecto, Puerto, Rack } from '../tipos'
import { montar, modelo } from '../catalogo'
import type { HojaCalculo } from './xlsx'
import { cableNuevo, equipoNuevo, huecosLibres } from './nuevo'

const norma = (s: string) => s.toUpperCase().replace(/[\s_\-.]+/g, '')
const esIp = (s: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s)

// ───────────── Inventario de direcciones IP ─────────────

const CUENTAS = /^(admin|administrator|root|serveradmin|superuser|padmin|hscroot|userid)$/i
const MARCA_CLAVE = /\b(pw|pwd|pass|passwd|password|contraseña|clave|user|usuario)\s*[:=]/i

/**
 * Extrae las IPs. Usuario, contraseña y consola se descartan siempre, y cualquier
 * otro campo que contenga una contraseña de la hoja también se vacía.
 */
export function importarIps(hojas: HojaCalculo[]): FilaIp[] {
  const tablas = hojas.flatMap((h) => {
    const cab = h.filas.findIndex((f, i) => i < 3 && f.some((c) => c?.v.trim().toUpperCase() === 'USO'))
    if (cab < 0) return []
    const col = (re: RegExp) => h.filas[cab].findIndex((c) => !!c && re.test(c.v.trim()))
    return [{ h, cab, c: { ip: col(/^\d+\.\d+\.[\dx.]+/i), uso: col(/^uso$/i), server: col(/^server$/i), host: col(/^hostname$/i), resp: col(/^responsable$/i), ent: col(/^entorno$/i), pwd: col(/^(pwd|passwd|password)$/i) } }]
  })

  const secretos = new Set<string>()
  for (const { h, cab, c } of tablas)
    if (c.pwd >= 0) for (const f of h.filas.slice(cab + 1)) {
      const s = f[c.pwd]?.v.trim() ?? ''
      for (const x of [s, ...s.split(/[\s/]+/)]) if (x.length >= 5) secretos.add(x)
    }
  const limpio = (s: string) => {
    let t = s.replace(/\s+/g, ' ').trim()
    const m = MARCA_CLAVE.exec(t)
    if (m) t = t.slice(0, m.index).trim()
    for (const x of secretos) if (t.includes(x)) return ''
    return t === '?' ? '' : t
  }

  const salida: FilaIp[] = []
  for (const { h, cab, c } of tablas) {
    const filas = h.filas.slice(cab + 1)
    const llenas = (k: number) => (k < 0 ? 0 : filas.filter((f) => f[k]?.v.trim()).length)
    const principal = [c.uso, c.server, c.host].sort((a, b) => llenas(b) - llenas(a))[0]
    const secundaria = principal === c.server ? c.uso : c.server
    filas.forEach((f, i) => {
      const ip = f[c.ip]?.v.trim() ?? ''
      if (!esIp(ip)) return
      const lee = (k: number) => (k < 0 ? '' : limpio(f[k]?.v ?? ''))
      let [nombre, equipo, hostname, responsable, entorno] = [lee(principal), lee(secundaria), lee(c.host), lee(c.resp), lee(c.ent)]
      // Si en "Responsable" hay una cuenta, la columna siguiente es su contraseña.
      if (CUENTAS.test(responsable)) responsable = entorno = ''
      if (CUENTAS.test(entorno)) entorno = ''
      const almohadilla = nombre.indexOf('#')
      if (almohadilla >= 0) { entorno ||= nombre.slice(almohadilla + 1).trim(); nombre = nombre.slice(0, almohadilla).trim() }
      if (hostname.includes('#')) hostname = hostname.split('#')[0].trim()
      const todo = [nombre, equipo, hostname, entorno].join(' ')
      const estado: FilaIp['estado'] =
        !todo.trim() ? 'libre' : /ip libre|\bdisponible\b/i.test(todo) ? 'libre' : /retirad|\boff\b|apagad/i.test(todo) ? 'retirada' : /reserv|dhcp/i.test(todo) ? 'reservada' : 'usada'
      salida.push({ ip, hoja: h.nombre.trim(), fila: cab + i + 2, nombre, equipo, hostname, responsable, entorno, estado })
    })
  }
  return salida
}

/** IPs asignadas más de una vez a cosas distintas. */
export function duplicadas(ips: FilaIp[]): Map<string, FilaIp[]> {
  const m = new Map<string, FilaIp[]>()
  for (const f of ips) if (f.estado !== 'libre') m.set(f.ip, [...(m.get(f.ip) ?? []), f])
  for (const [k, v] of m) if (v.length < 2) m.delete(k)
  return m
}

// ───────────── Mapas de puertos (hojas SAN y RED) ─────────────

interface BloqueSwitch { nombre: string; ip: string; modelo: string; uso: 'fc' | 'eth'; puertos: { id: string; etiqueta: string; apagado: boolean }[] }

export function leerSwitches(hojas: HojaCalculo[]): BloqueSwitch[] {
  const bloques: BloqueSwitch[] = []
  const txt = (h: HojaCalculo, f: number, c: number) => h.filas[f]?.[c]?.v.trim() ?? ''
  const enteros = (h: HojaCalculo, f: number) => (h.filas[f] ?? []).flatMap((c, i) => (c && i > 0 && /^\d{1,2}$/.test(c.v.trim()) ? [i] : []))

  for (const h of hojas) {
    // La leyenda pinta de un color la celda anterior a "Cable - Apagado".
    let apagado: string | undefined
    h.filas.forEach((f) => f.forEach((c, i) => { if (c && /apagado/i.test(c.v)) apagado = f[i - 1]?.relleno }))
    const puerto = (f: number, c: number, id: string) => {
      const cel = h.filas[f]?.[c]
      return { id, etiqueta: cel?.v.trim() ?? '', apagado: !!apagado && cel?.relleno === apagado }
    }
    const cabecera = (f: number) => {
      for (let k = f; k > f - 2 && k >= 0; k--) for (const c of [1, 0]) {
        const v = txt(h, k, c)
        if (v && !/^\d+$/.test(v)) return { nombre: v, ip: [txt(h, k, c + 1), txt(h, k, c + 2)].find(esIp) ?? '' }
      }
      return null
    }

    if (/^san\b/i.test(h.nombre.trim())) {
      let actual = null as BloqueSwitch | null
      for (let f = 0; f < h.filas.length; f++) {
        const cols = enteros(h, f)
        if (cols.length < 8 || cols[0] !== 1) continue
        const cab = cabecera(f - 1)
        const nombre = cab?.nombre.replace(/_[AB]\s*\(\s*fila.*$/i, '')
        // Una fila de números sin cabecera propia continúa el switch anterior.
        const propia = cab && !enteros(h, f - 2).length
        if (propia && nombre !== actual?.nombre) bloques.push((actual = { nombre: nombre!, ip: cab.ip, modelo: 'san24b', uso: 'fc', puertos: [] }))
        actual?.puertos.push(...cols.map((c) => puerto(f + 1, c, txt(h, f, c))))
      }
    } else if (/^red\b/i.test(h.nombre.trim())) {
      for (let f = 0; f + 3 < h.filas.length; f++) {
        const [arriba, abajo] = [enteros(h, f), enteros(h, f + 3)]
        if (arriba.length < 5 || abajo.length < 5) continue
        const cab = cabecera(f - 1)
        if (!cab) continue
        const n = norma(cab.nombre)
        const mod = /8124/.test(n) ? 'g8124e' : /7028/.test(n) ? 'g7028' : /8052/.test(n) ? 'g8052' : /MELLANOX/.test(n) ? (arriba.length > 6 ? 'sn2100' : 'sx6012') : 'vdx6740'
        bloques.push({ nombre: cab.nombre, ip: cab.ip, modelo: mod, uso: 'eth', puertos: [...arriba.map((c) => puerto(f + 1, c, txt(h, f, c))), ...abajo.map((c) => puerto(f + 2, c, txt(h, f + 3, c)))] })
        f += 3
      }
    }
  }
  for (const b of bloques) if (b.uso === 'fc' && b.puertos.length > 24) b.modelo = 'san48b'
  return bloques
}

// ───────────── Qué equipo hay detrás de una etiqueta ─────────────

interface Pista { clave: string; nombre: string; ctrl?: string; adaptador?: number; puerto?: number; u?: number }

export function interpretar(etiqueta: string): Pista {
  const p: Pista = { clave: '', nombre: '' }
  let s = etiqueta.trim().toUpperCase().replace(/\s+_/g, '_')
  const ru = /\(RU(\d+)/.exec(s)
  if (ru) { p.u = Number(ru[1]); s = s.replace(/_?\(RU.*$/, '') }
  const paren = /\((UP|DOWN)_P(\d)\)$/.exec(s)
  if (paren) { p.ctrl = paren[1] === 'UP' ? 'C1' : 'C2'; p.puerto = Number(paren[2]); s = s.slice(0, paren.index) }
  const lohi = /_(LO|UP)_(\d)$/.exec(s)
  if (lohi) { p.ctrl = lohi[1] === 'UP' ? 'C1' : 'C2'; p.puerto = Number(lohi[2]); s = s.slice(0, lohi.index) }
  const tres = /^3K_(UP|DO)/.exec(s)
  if (tres) return { clave: 'ESS3000', nombre: 'ESS3000', ctrl: tres[1] === 'UP' ? 'C1' : 'C2' }
  for (let m; (m = /(?:[\s_-]P(\d)|_(VIOS|FCS|NODE|C)(\d)|_(\d)|_(IZQ|DER))$/.exec(s)); s = s.slice(0, m.index)) {
    if (m[1]) p.puerto = Number(m[1])
    else if (m[2] === 'VIOS') p.adaptador = Number(m[3])
    else if (m[2] === 'NODE' || m[2] === 'C') p.ctrl = `C${m[3]}`
    else if (m[4]) p.puerto ??= Number(m[4])
    else if (m[5]) p.puerto = m[5] === 'IZQ' ? 1 : 2
  }
  p.clave = /^(Z_RACK\d|Z\d\d)$/.test(s) ? 'Z15' : /^\d{4}$/.test(s) ? `S${s}` : s
  // Como está escrito en el Excel, sin pasar a mayúsculas.
  p.nombre = p.clave === s ? etiqueta.trim().replace(/\s+_/g, '_').slice(0, s.length) : p.clave.replace('Z15', 'z15')
  return p
}

const MODELOS: [RegExp, string][] = [
  [/FS91|FS92/, 'fs9110'], [/FS73/, 'fs7300'], [/FS72|FS5/, 'fs7200'], [/V5[01]/, 'v5100'], [/V7000/, 'v7000'], [/^SVC/, 'svc'], [/ESS3000/, 'ess3000'],
  [/S1124|^P11$/, 's1124'], [/S1022/, 's1022'], [/S924/, 's924'], [/S812/, 's812l'], [/S822LC|MINSKY/, 's822lc'], [/S822|^TSM|^EMS/, 's822l'],
  [/S821/, 's821lc'], [/IC922/, 'ic922'], [/AC922|NEWELL/, 'ac922'], [/E980/, 'e980'], [/^Z15/, 'z15'], [/^HMC/, 'hmc'], [/8052/, 'g8052'],
  [/^ESX/, 'supermicro2u'], [/^WORKER-?BM|R650|^DELL \d/, 'r650'], [/R710|^DELL OLD/, 'r710'], [/^HP/, 'dl380p'],
]
const modeloDe = (clave: string) => MODELOS.find(([re]) => re.test(clave))?.[1] ?? 'x86-2u'

/** Primer puerto libre que encaja con la pista; si no queda ninguno, añade una tarjeta. */
function elegirPuerto(e: Equipo, usados: Set<string>, uso: 'fc' | 'eth', tipo: Puerto['tipo'], pista: Pista): string | null {
  const libre = (filtros: ((p: Puerto) => boolean)[]) =>
    montar(e).puertos.find((p) => p.tipo === tipo && p.uso === uso && !usados.has(`${e.id}|${p.id}`) && filtros.every((f) => f(p)))
  const enCtrl = (p: Puerto) => !pista.ctrl || p.id.startsWith(`${pista.ctrl}/`)
  const enAdap = (p: Puerto) => !pista.adaptador || p.id.startsWith(`S${pista.adaptador}/`)
  const enNum = (p: Puerto) => !pista.puerto || p.id.endsWith(`P${pista.puerto}`)
  for (const filtros of [[enCtrl, enAdap, enNum], [enCtrl, enAdap], [enCtrl]]) {
    const p = libre(filtros)
    if (p) return p.id
  }
  const vacia = montar(e).ranuras.find((r) => r.tarjeta === 'vacia' && (!pista.ctrl || r.id.startsWith(pista.ctrl)))
  if (!vacia) return libre([])?.id ?? null
  e.tarjetas = { ...e.tarjetas, [vacia.id]: tipo === 'rj45' ? 'rj4' : tipo === 'qsfp' ? 'qsfp2' : uso === 'fc' ? 'fc2' : 'sfp2' }
  return libre([enCtrl])?.id ?? null
}

/**
 * Convierte el Excel en un borrador de CPD. Nada de lo que sale de aquí se da
 * por bueno: todos los equipos y cables llegan con `verificado: false`.
 */
export function borradorDesdeExcel(hojas: HojaCalculo[]): Proyecto {
  const ips = importarIps(hojas)
  const p: Proyecto = { version: 1, nombre: 'CPD', racks: [], equipos: [], cables: [], ips, ping: {} }
  const equipos = new Map<string, Equipo>()
  const sitio = new Map<string, { rack?: number; u?: number; lateral?: ['izq' | 'der', 'arriba' | 'abajo'] }>()
  const conCable = new Set<string>()
  const crear = (clave: string, nombre: string, mod: string, notas = '') => {
    const k = norma(clave)
    let e = equipos.get(k)
    if (!e) equipos.set(k, (e = equipoNuevo(mod, { en: 'suelo', hueco: 0 }, { nombre, notas, verificado: false })))
    return e
  }
  const sumaIp = (e: Equipo, ip: string) => { if (!e.ips.includes(ip)) e.ips.push(ip) }

  // 1. Switches con mapa de puertos
  const switches = leerSwitches(hojas).map((b) => {
    const e = crear(b.nombre, b.nombre, b.modelo)
    if (b.ip) sumaIp(e, b.ip)
    conCable.add(e.id)
    return { b, e }
  })

  // 2. Equipos físicos que solo aparecen en las hojas de IPs
  const x86: { marca: string; e: Equipo }[] = []
  for (const f of ips) {
    if (f.estado === 'libre') continue
    const textos = [f.nombre, f.equipo, f.hostname, f.entorno]
    const junto = textos.join(' | ')
    const pdu = /PDU rack\s*(\d)\s+(horizontal|arriba|abajo)\s*(izq|dcha|der)?/i.exec(junto)
    if (pdu) {
      const e = crear(`pdu${f.ip}`, `PDU R${pdu[1]} ${pdu[2].toLowerCase()}${pdu[3] ? (/izq/i.test(pdu[3]) ? ' izqda' : ' dcha') : ''}`, 'pdu12')
      sitio.set(e.id, { rack: Number(pdu[1]), lateral: pdu[3] ? [/izq/i.test(pdu[3]) ? 'izq' : 'der', /arriba/i.test(pdu[2]) ? 'arriba' : 'abajo'] : undefined })
      sumaIp(e, f.ip); conCable.add(e.id)
      continue
    }
    const pos = /\bU(\d{1,2})\b.*?\bR(?:ack)?\s?(\d)\b/i.exec(junto) ?? null
    if (pos && /R650|R710|DL380|baremetal/i.test(junto)) {
      const host = textos.map((t) => /\b[a-z]+-bm\d+/i.exec(t)?.[0]).find(Boolean)
      const clave = host ?? `${f.equipo}`
      const e = crear(clave, host ?? f.equipo, modeloDe(clave.toUpperCase().replace(/^.*(R710|HP).*$/, '$1')))
      sitio.set(e.id, { u: Number(pos[1]), rack: Number(pos[2]) })
      sumaIp(e, f.ip)
      if (!x86.some((x) => x.e === e)) x86.push({ marca: /^HP/i.test(f.equipo) ? 'HP' : 'DELL', e })
      continue
    }
    const bmc = textos.map((t) => /^bmc[\s_-]*(.+)$/i.exec(t)?.[1]).find(Boolean)
    if (bmc && /\d/.test(bmc)) {
      const apodo = /\b(newell|minsky)\s?(\w+)/i.exec(junto)
      const nodo = /nutanix node\s?\d/i.exec(junto)
      const nombre = apodo ? `${apodo[1][0].toUpperCase()}${apodo[1].slice(1).toLowerCase()} ${apodo[2]}` : nodo ? nodo[0] : bmc
      // Los S812L ya salen por su letra en el mapa SAN; el número es su BMC.
      if (/^S812L-\d/i.test(bmc)) continue
      sumaIp(crear(nombre, nombre, modeloDe(nombre.toUpperCase())), f.ip)
      continue
    }
    const hmc = textos.find((t) => /^HMC([ -](f[ií]sica \d|[\w-]+))$/i.test(t))
    if (hmc) sumaIp(crear(hmc, hmc, 'hmc'), f.ip)
    if (/\bE980\b/.test(junto)) crear('E980', 'E980', 'e980')
  }

  // 3. Etiquetas de los puertos
  const alias = new Map<string, Equipo>()
  const equipoDe = (pista: Pista) => {
    const k = pista.clave + (pista.u ? ` RU${pista.u}` : '')
    if (alias.has(k)) return alias.get(k)!
    // "Dell 1", "HP2" o "Dell old" son los x86 que las hojas de IPs llaman por su nombre.
    const m = /^(DELL|HP)\s?(\d|OLD)$/.exec(pista.clave)
    if (m) {
      const deMarca = x86.filter((x) => x.marca === m[1]).map((x) => x.e)
      const e = m[2] === 'OLD' ? deMarca.find((x) => !/\d$/.test(x.nombre) || x.modelo === 'r710') : deMarca.find((x) => x.nombre.endsWith(m[2]) && x.modelo !== 'r710') ?? (m[1] === 'HP' ? deMarca[Number(m[2]) - 1] : undefined)
      if (e) {
        e.notas = `Deducido: "${pista.clave}" en el mapa de puertos es este equipo. Confírmalo.`
        alias.set(k, e)
        return e
      }
    }
    const e = crear(k, pista.nombre.replace(/^POWER_(?=S\d)/i, '') + (pista.u ? ` (U${pista.u})` : ''), modeloDe(pista.clave.replace(/^POWER_/, '')))
    const rack = /_R(\d)$/.exec(pista.clave)
    if (!sitio.has(e.id)) sitio.set(e.id, { u: pista.u, rack: rack ? Number(rack[1]) : undefined })
    alias.set(k, e)
    return e
  }

  interface Cabo { a: Extremo; etiqueta: string; notas: string; uso: 'fc' | 'eth'; b?: Extremo | null; destino?: string; haciaSwitch?: Equipo; suPuerto?: string; isl?: string }
  const usados = new Set<string>()
  const cabos: Cabo[] = []
  for (const { b, e } of switches) for (const pu of b.puertos) {
    if (!pu.etiqueta || !montar(e).porId.has(pu.id)) continue
    usados.add(`${e.id}|${pu.id}`)
    const cabo: Cabo = { a: { equipo: e.id, puerto: pu.id }, etiqueta: pu.etiqueta, notas: pu.apagado ? 'En el Excel figura como cable apagado.' : '', uso: b.uso }
    const t = pu.etiqueta.toUpperCase()
    if (/^ISL/.test(t)) cabo.isl = /_(UP|DO)/.exec(t)?.[1] ?? (/UP$/i.test(b.nombre) ? 'UP' : 'DO')
    else {
      const hacia = switches.find((s) => s.e !== e && s.b.uso === b.uso && (norma(t.replace(/-\d+$/, '')).replace(/^G/, '') === norma(s.b.nombre).replace(/^G/, '') || (/MELLANOX/.test(t) && /MELLANOX/i.test(s.b.nombre))))
      if (hacia) { cabo.haciaSwitch = hacia.e; cabo.suPuerto = /-(\d+)$/.exec(t)?.[1] }
      else if (t === '?') cabo.destino = 'Sin identificar'
      else if (/^INTERNET$|^POWER$/.test(t)) cabo.destino = pu.etiqueta
    }
    cabos.push(cabo)
  }

  const guardar = (c: Cabo, b: Extremo | null) => {
    if (b) usados.add(`${b.equipo}|${b.puerto}`)
    p.cables.push(cableNuevo({ ...p, equipos: [...equipos.values()] }, c.a, b, { etiqueta: c.etiqueta, notas: c.notas, destino: b ? undefined : (c.destino ?? c.haciaSwitch?.nombre ?? c.etiqueta), verificado: false }))
  }
  const hechos = new Set<Cabo>()
  for (const c of cabos) {
    if (hechos.has(c)) continue
    hechos.add(c)
    if (c.destino) { guardar(c, null); continue }
    if (c.isl || c.haciaSwitch) {
      const par = cabos.find((d) => !hechos.has(d) && d.a.equipo !== c.a.equipo && (c.isl
        ? d.isl === c.isl
        : d.a.equipo === c.haciaSwitch!.id && d.haciaSwitch?.id === c.a.equipo && (c.suPuerto ? d.a.puerto === c.suPuerto : d.suPuerto ? d.suPuerto === c.a.puerto : true)))
      if (par) { hechos.add(par); guardar(c, par.a) }
      else if (c.suPuerto && montar(c.haciaSwitch!).porId.has(c.suPuerto) && !usados.has(`${c.haciaSwitch!.id}|${c.suPuerto}`)) guardar(c, { equipo: c.haciaSwitch!.id, puerto: c.suPuerto })
      else guardar(c, null)
      continue
    }
    const pista = interpretar(c.etiqueta)
    const e = equipoDe(pista)
    const origen = montar(switches.find((s) => s.e.id === c.a.equipo)!.e).porId.get(c.a.puerto)!
    const puerto = elegirPuerto(e, usados, c.uso, origen.tipo, pista)
    conCable.add(e.id)
    guardar(c, puerto ? { equipo: e.id, puerto } : null)
  }

  // 4. IPs de cada equipo: solo coincidencias exactas de nombre
  const porClave = new Map<string, Equipo>()
  for (const [k, e] of equipos) { porClave.set(k, e); porClave.set(norma(e.nombre), e) }
  for (const f of ips) {
    if (f.estado === 'libre') continue
    for (const t of [f.nombre, f.hostname]) {
      const e = porClave.get(norma(t.replace(/^(iDRAC|iLO)\s*-\s*/i, '')))
      if (!e) continue
      sumaIp(e, f.ip)
      if (!e.responsable) e.responsable = f.responsable
      const rk = /^rack(\d)-(\d+)$/i.exec(f.equipo)
      if (rk) sitio.set(e.id, { rack: Number(rk[1]), u: Number(rk[2]) })
    }
  }
  for (const f of ips) {
    const rk = /^rack(\d)-(\d+)$/i.exec(f.equipo)
    const e = rk && [...equipos.values()].find((x) => x.ips.includes(f.ip))
    if (e) sitio.set(e.id, { rack: Number(rk[1]), u: Number(rk[2]) })
  }

  colocar(p, [...equipos.values()], sitio, conCable)
  return p
}

/** Respeta los racks y U que diga el Excel; el resto se reparte de abajo arriba. */
function colocar(p: Proyecto, equipos: Equipo[], sitio: Map<string, { rack?: number; u?: number; lateral?: ['izq' | 'der', 'arriba' | 'abajo'] }>, conCable: Set<string>) {
  const rack = (n: number) => {
    const id = `rack-${n}`
    if (!p.racks.some((r) => r.id === id)) p.racks.push({ id, nombre: `Rack ${n}`, hueco: n - 1, alturaU: 42 })
    return id
  }
  const conocidos = [...sitio.values()].flatMap((s) => s.rack ?? [])
  const total = Math.max(1, ...conocidos)
  for (let i = 1; i <= total; i++) rack(i)
  let extra = 0
  const reserva = (): Rack => {
    const usados = new Set([...p.racks.map((r) => r.hueco), ...equipos.flatMap((e) => (e.montaje.en === 'suelo' && modelo(e.modelo).suelo ? [e.montaje.hueco] : []))])
    let hueco = total
    while (usados.has(hueco)) hueco++
    const r: Rack = { id: `reserva-${++extra}`, nombre: extra > 1 ? `Sin ubicar ${extra}` : 'Sin ubicar', hueco, alturaU: 42 }
    p.racks.push(r)
    return r
  }
  const poner = (e: Equipo, racks: string[], u?: number, arriba = false) => {
    const alto = modelo(e.modelo).alturaU
    for (const r of racks) {
      const libres = huecosLibres(p, r, alto)
      const elegido = u === undefined ? libres[arriba ? libres.length - 1 : 0] : libres.includes(u) ? u : undefined
      if (elegido === undefined) continue
      e.montaje = { en: 'rack', rack: r, u: elegido }
      p.equipos.push(e)
      return true
    }
    return false
  }

  const suelo = equipos.filter((e) => modelo(e.modelo).suelo)
  suelo.forEach((e, i) => { e.montaje = { en: 'suelo', hueco: total + 1 + i }; p.equipos.push(e) })
  const resto = equipos.filter((e) => !modelo(e.modelo).suelo)
  const s = (e: Equipo) => sitio.get(e.id) ?? {}
  const pendientes: Equipo[] = []
  for (const e of resto) {
    const { rack: r, u, lateral } = s(e)
    if (lateral && r) { e.montaje = { en: 'lateral', rack: rack(r), lado: lateral[0], zona: lateral[1] }; p.equipos.push(e) }
    else if (!(r && u && poner(e, [rack(r)], u))) pendientes.push(e)
  }
  const numerados = Array.from({ length: total }, (_, i) => `rack-${i + 1}`)
  const orden = (e: Equipo) => (s(e).u ? 0 : modelo(e.modelo).categoria === 'Switches' ? 1 : 2)
  const alturas = (e: Equipo) => modelo(e.modelo).alturaU
  for (const e of pendientes.sort((a, b) => orden(a) - orden(b) || alturas(b) - alturas(a))) {
    const { rack: r, u } = s(e)
    // Con U conocida pero rack sin concretar se prueba en los que no se citan expresamente.
    if (u && poner(e, r ? [rack(r)] : [...numerados].reverse(), u)) continue
    const aqui = r ? [rack(r)] : conCable.has(e.id) ? numerados : []
    if (poner(e, aqui, undefined, modelo(e.modelo).categoria === 'Switches' || modelo(e.modelo).lateral)) continue
    const reservas = () => p.racks.filter((x) => x.id.startsWith('reserva-')).map((x) => x.id)
    if (!poner(e, reservas())) { reserva(); poner(e, reservas()) }
  }
}

/** Un nuevo Excel solo refresca las IPs; lo que ya has construido no se toca. */
export const refrescarIps = (p: Proyecto, hojas: HojaCalculo[]): Proyecto => ({ ...p, ips: importarIps(hojas) })
export type { Cable }
