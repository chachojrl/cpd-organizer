import type { Cable, Equipo, Montaje, Proyecto } from '../tipos'
import { cablePorDefecto, modelo, montar, tarjeta } from '../catalogo'

let n = 0
export const nuevoId = (prefijo: string) => `${prefijo}-${Date.now().toString(36)}${(n++).toString(36)}`

export const equipoNuevo = (mod: string, montaje: Montaje, extra: Partial<Equipo> = {}): Equipo => ({
  id: nuevoId('eq'), modelo: mod, nombre: modelo(mod).nombre.replace(/^IBM /, ''), montaje, girado: !!modelo(mod).girado,
  tarjetas: {}, puertos: {}, ips: [], serie: '', responsable: '', notas: '', verificado: true, ...extra,
})

export const proyectoVacio = (): Proyecto => ({
  version: 1, nombre: 'CPD', equipos: [], cables: [], ips: [], ping: {},
  racks: [1, 2, 3].map((k) => ({ id: `rack-${k}`, nombre: `Rack ${k}`, hueco: k - 1, alturaU: 42 })),
})

/** U inferior de los huecos libres donde cabe un equipo de `alto` U. */
export function huecosLibres(p: Proyecto, rack: string, alto: number, salvo?: string): number[] {
  const r = p.racks.find((x) => x.id === rack)
  if (!r) return []
  const ocupado = new Set<number>()
  for (const e of p.equipos)
    if (e.id !== salvo && e.montaje.en === 'rack' && e.montaje.rack === rack)
      for (let i = 0; i < modelo(e.modelo).alturaU; i++) ocupado.add(e.montaje.u + i)
  const libres: number[] = []
  for (let u = 1; u + alto - 1 <= r.alturaU; u++) {
    let cabe = true
    for (let i = 0; i < alto; i++) if (ocupado.has(u + i)) cabe = false
    if (cabe) libres.push(u)
  }
  return libres
}

export const cableNuevo = (p: Proyecto, a: Cable['a'], b: Cable['b'], extra: Partial<Cable> = {}): Cable => {
  const pu = (x: Cable['a']) => {
    const e = p.equipos.find((q) => q.id === x.equipo)
    return e && montar(e).porId.get(x.puerto)
  }
  const [pa, pb] = [pu(a), b && pu(b)]
  return { id: nuevoId('ca'), a, b, tipo: pa ? cablePorDefecto(pa, pb || pa) : 'cobre', etiqueta: '', notas: '', verificado: true, ...extra }
}

/** Cables que se quedarían sin puerto si `e` cambiase a estas tarjetas. */
export const cablesSinPuerto = (p: Proyecto, e: Equipo) => {
  const puertos = montar(e).porId
  return p.cables.filter((c) => [c.a, c.b].some((x) => x && x.equipo === e.id && !puertos.has(x.puerto)))
}

export const nombreTarjeta = (id: string) => tarjeta(id).nombre
