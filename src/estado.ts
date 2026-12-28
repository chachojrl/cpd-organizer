import { create } from 'zustand'
import { modelo, montar } from './catalogo'
import { cablesSinPuerto, cableNuevo, equipoNuevo, huecosLibres, nuevoId, proyectoVacio } from './datos/nuevo'
import { migrar } from './datos/migrar'
import type { Cable, Equipo, Extremo, Montaje, Proyecto, Rack } from './tipos'

export type Seleccion = { de: 'equipo'; id: string } | { de: 'puerto'; equipo: string; puerto: string } | { de: 'cable'; id: string } | { de: 'rack'; id: string } | null
export type Modo = { hacer: 'colocar'; modelo: string } | { hacer: 'mover'; equipo: string } | { hacer: 'conectar'; desde: Extremo; cable?: string } | null
export type Vista = 'sala' | 'ips' | 'revisar'

/** Órdenes a la cámara; `n` cambia en cada orden para poder repetirla. */
export type Orden = { n: number; a: 'sala'; cara: 'frontal' | 'trasera' } | { n: number; a: 'equipo'; id: string; cara?: 'frontal' | 'trasera' } | { n: number; a: 'cable'; id: string; inverso: boolean }
type SinN<T> = T extends unknown ? Omit<T, 'n'> : never

interface Estado {
  p: Proyecto
  pasado: Proyecto[]
  futuro: Proyecto[]
  sel: Seleccion
  modo: Modo
  vista: Vista
  orden: Orden | null
  sobre: { equipo: string; puerto?: string } | { cable: string } | null
  aviso: { texto: string; n: number } | null

  abrir: (p: Proyecto) => void
  cambiar: (f: (p: Proyecto) => Proyecto) => void
  deshacer: () => void
  rehacer: () => void
  elegir: (s: Seleccion) => void
  ponerModo: (m: Modo) => void
  ver: (v: Vista) => void
  camara: (o: SinN<Orden>) => void
  avisar: (t: string) => void

  editarEquipo: (id: string, c: Partial<Equipo>) => void
  borrarEquipo: (id: string) => void
  duplicarEquipo: (id: string) => void
  soltar: (m: Montaje) => void
  ponerTarjeta: (id: string, ranura: string, t: string) => void
  conectar: (hasta: Extremo) => void
  editarCable: (id: string, c: Partial<Cable>) => void
  borrarCable: (id: string) => void
  editarRack: (id: string, c: Partial<Rack>) => void
  nuevoRack: () => void
  borrarRack: (id: string) => void
}

const CLAVE = 'cpd-organizer'
declare global { interface Window { __CPD__?: Proyecto } }

export const esProyecto = (x: unknown): x is Proyecto => {
  const p = x as Proyecto
  return !!p && p.version === 1 && [p.racks, p.equipos, p.cables, p.ips].every(Array.isArray)
}

export function cargarGuardado(): Proyecto | null {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    if (esProyecto(x)) return x
  } catch { /* sin almacenamiento o dañado: se empieza de nuevo */ }
  return window.__CPD__ && esProyecto(window.__CPD__) ? window.__CPD__ : null
}

export const cableEn = (p: Proyecto, x: Extremo) =>
  p.cables.find((c) => [c.a, c.b].some((q) => q && q.equipo === x.equipo && q.puerto === x.puerto))

export const puertoDe = (p: Proyecto, x: Extremo) => {
  const e = p.equipos.find((q) => q.id === x.equipo)
  return e && montar(e).porId.get(x.puerto)
}

let n = 0
export const useCpd = create<Estado>((set, get) => ({
  p: proyectoVacio(), pasado: [], futuro: [], sel: null, modo: null, vista: 'sala', orden: null, sobre: null, aviso: null,

  abrir: (p) => {
    set({ p: { ...migrar(p), ping: p.ping ?? {} }, pasado: [], futuro: [], sel: null, modo: null })
    get().camara({ a: 'sala', cara: 'trasera' })
  },
  cambiar: (f) => set((s) => ({ p: f(s.p), pasado: [...s.pasado.slice(-79), s.p], futuro: [] })),
  deshacer: () => set((s) => (s.pasado.length ? { p: s.pasado[s.pasado.length - 1], pasado: s.pasado.slice(0, -1), futuro: [s.p, ...s.futuro], modo: null, sel: vigente(s.pasado[s.pasado.length - 1], s.sel) } : s)),
  rehacer: () => set((s) => (s.futuro.length ? { p: s.futuro[0], futuro: s.futuro.slice(1), pasado: [...s.pasado, s.p], modo: null, sel: vigente(s.futuro[0], s.sel) } : s)),
  elegir: (sel) => set({ sel }),
  ponerModo: (modo) => set({ modo, vista: 'sala', sobre: null }),
  ver: (vista) => set({ vista, modo: null }),
  camara: (o) => set({ orden: { ...o, n: ++n } as Orden, vista: 'sala' }),
  avisar: (texto) => set({ aviso: { texto, n: ++n } }),

  editarEquipo: (id, c) => get().cambiar((p) => ({ ...p, equipos: p.equipos.map((e) => (e.id === id ? { ...e, ...c } : e)) })),
  borrarEquipo: (id) => {
    get().cambiar((p) => ({ ...p, equipos: p.equipos.filter((e) => e.id !== id), cables: p.cables.filter((c) => c.a.equipo !== id && c.b?.equipo !== id) }))
    set({ sel: null })
  },
  duplicarEquipo: (id) => {
    const { p, cambiar, avisar } = get()
    const e = p.equipos.find((x) => x.id === id)
    if (!e) return
    const m = sitioCercano(p, e)
    if (!m) return avisar('No queda sitio libre para otro igual.')
    const copia: Equipo = { ...e, id: nuevoId('eq'), nombre: `${e.nombre} (copia)`, montaje: m, ips: [], serie: '', puertos: {}, particiones: undefined }
    cambiar((q) => ({ ...q, equipos: [...q.equipos, copia] }))
    set({ sel: { de: 'equipo', id: copia.id } })
    get().camara({ a: 'equipo', id: copia.id })
  },
  soltar: (m) => {
    const { modo, cambiar, editarEquipo } = get()
    if (modo?.hacer === 'colocar') {
      const e = equipoNuevo(modo.modelo, m)
      cambiar((p) => ({ ...p, equipos: [...p.equipos, e] }))
      set({ sel: { de: 'equipo', id: e.id }, modo: null })
    } else if (modo?.hacer === 'mover') {
      editarEquipo(modo.equipo, { montaje: m })
      set({ modo: null })
    }
  },
  ponerTarjeta: (id, ranura, t) => {
    const { p, cambiar, avisar } = get()
    const e = p.equipos.find((x) => x.id === id)
    if (!e) return
    const nuevo = { ...e, tarjetas: { ...e.tarjetas, [ranura]: t } }
    const sobran = cablesSinPuerto(p, nuevo)
    cambiar((q) => ({ ...q, equipos: q.equipos.map((x) => (x.id === id ? nuevo : x)), cables: q.cables.filter((c) => !sobran.includes(c)) }))
    if (sobran.length) avisar(`Se ${sobran.length === 1 ? 'ha quitado 1 cable' : `han quitado ${sobran.length} cables`} de los puertos que ya no existen. Puedes deshacerlo.`)
  },
  conectar: (hasta) => {
    const { p, modo, cambiar } = get()
    if (modo?.hacer !== 'conectar') return
    const c = modo.cable
      ? { ...p.cables.find((x) => x.id === modo.cable)!, a: modo.desde, b: hasta, destino: undefined, verificado: true }
      : cableNuevo(p, modo.desde, hasta)
    cambiar((q) => ({ ...q, cables: modo.cable ? q.cables.map((x) => (x.id === c.id ? c : x)) : [...q.cables, c] }))
    set({ modo: null, sel: { de: 'cable', id: c.id } })
  },
  editarCable: (id, c) => get().cambiar((p) => ({ ...p, cables: p.cables.map((x) => (x.id === id ? { ...x, ...c } : x)) })),
  borrarCable: (id) => { get().cambiar((p) => ({ ...p, cables: p.cables.filter((c) => c.id !== id) })); set({ sel: null }) },
  editarRack: (id, c) => get().cambiar((p) => ({ ...p, racks: p.racks.map((r) => (r.id === id ? { ...r, ...c } : r)) })),
  nuevoRack: () => {
    const { p, cambiar } = get()
    const hueco = huecosSuelo(p)[0]
    const r: Rack = { id: nuevoId('rack'), nombre: `Rack ${hueco + 1}`, hueco, alturaU: 42 }
    cambiar((q) => ({ ...q, racks: [...q.racks, r] }))
    set({ sel: { de: 'rack', id: r.id } })
    get().camara({ a: 'sala', cara: 'trasera' })
  },
  borrarRack: (id) => {
    get().cambiar((p) => {
      const fuera = new Set(p.equipos.filter((e) => e.montaje.en !== 'suelo' && e.montaje.rack === id).map((e) => e.id))
      return { ...p, racks: p.racks.filter((r) => r.id !== id), equipos: p.equipos.filter((e) => !fuera.has(e.id)), cables: p.cables.filter((c) => !fuera.has(c.a.equipo) && !(c.b && fuera.has(c.b.equipo))) }
    })
    set({ sel: null })
  },
}))

function vigente(p: Proyecto, s: Seleccion): Seleccion {
  if (!s) return null
  const hay = s.de === 'cable' ? p.cables.some((c) => c.id === s.id) : s.de === 'rack' ? p.racks.some((r) => r.id === s.id) : p.equipos.some((e) => e.id === (s.de === 'puerto' ? s.equipo : s.id))
  return hay ? s : null
}

export function huecosSuelo(p: Proyecto, salvo?: string): number[] {
  const usados = new Set([...p.racks.map((r) => r.hueco), ...p.equipos.flatMap((e) => (e.montaje.en === 'suelo' && e.id !== salvo ? [e.montaje.hueco] : []))])
  const max = Math.max(-1, ...usados)
  return Array.from({ length: max + 3 }, (_, i) => i).filter((i) => !usados.has(i))
}

export const lateralesLibres = (p: Proyecto, salvo?: string): Montaje[] =>
  p.racks.flatMap((r) => (['izq', 'der'] as const).flatMap((lado) => (['arriba', 'abajo'] as const).map((zona) => ({ en: 'lateral' as const, rack: r.id, lado, zona }))))
    .filter((m) => !p.equipos.some((e) => e.id !== salvo && e.montaje.en === 'lateral' && e.montaje.rack === m.rack && e.montaje.lado === m.lado && e.montaje.zona === m.zona))

function sitioCercano(p: Proyecto, e: Equipo): Montaje | null {
  const m = modelo(e.modelo)
  if (m.suelo) return { en: 'suelo', hueco: huecosSuelo(p)[0] }
  if (e.montaje.en === 'lateral') return lateralesLibres(p)[0] ?? null
  const { rack, u } = e.montaje as { rack: string; u: number }
  for (const r of [rack, ...p.racks.map((x) => x.id)]) {
    const l = huecosLibres(p, r, m.alturaU).sort((a, b) => Math.abs(a - u) - Math.abs(b - u))
    if (l.length) return { en: 'rack', rack: r, u: l[0] }
  }
  return null
}

let espera: ReturnType<typeof setTimeout>
useCpd.subscribe((s, antes) => {
  if (s.p === antes.p) return
  clearTimeout(espera)
  espera = setTimeout(() => {
    try { localStorage.setItem(CLAVE, JSON.stringify(s.p)) }
    catch { if (!antes.aviso) s.avisar('Este navegador no deja guardar. Usa "Guardar copia" antes de cerrar.') }
  }, 400)
})
