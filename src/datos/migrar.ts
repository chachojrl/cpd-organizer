import type { Equipo, Extremo, Proyecto } from '../tipos'

/** Estos modelos nombraban sus ranuras S1, S2…; ahora usan los nombres de la HMC. */
const RANURAS: Record<string, { nombres: string[]; antes: string[] }> = {
  s1022: { nombres: ['C2', 'C8', 'C0', 'C1', 'C3', 'C4', 'C7'], antes: ['fc2', 'fc2', 'rj4'] },
  s1124: { nombres: ['C1', 'C8', 'C0', 'C3', 'C2', 'C4', 'C7', 'C9'], antes: ['fc2', 'fc2', 'sfp2', 'rj4'] },
  s822l: { nombres: ['C3', 'C6', 'C10', 'C2', 'C5', 'C7', 'C9'], antes: ['fc2', 'fc2', 'rj4'] },
}

/** Adapta un proyecto guardado con una versión anterior del catálogo. */
export function migrar(p: Proyecto): Proyecto {
  const viejos = new Map<string, Equipo>()
  const usa = (e: Equipo) =>
    [...Object.keys(e.tarjetas), ...Object.keys(e.puertos), ...p.cables.flatMap((c) => [c.a, c.b]).filter((x) => x?.equipo === e.id).map((x) => x!.puerto)]
      .some((k) => /^S\d/.test(k))
  for (const e of p.equipos) if (RANURAS[e.modelo] && usa(e)) viejos.set(e.id, e)
  if (!viejos.size) return p

  const clave = (modelo: string, k: string) => k.replace(/^S(\d+)/, (s, n: string) => RANURAS[modelo].nombres[Number(n) - 1] ?? s)
  const extremo = <T extends Extremo | null>(x: T): T => {
    const e = x && viejos.get(x.equipo)
    return e ? { ...x, puerto: clave(e.modelo, x.puerto) } : x
  }
  const cambia = <T,>(modelo: string, o: Record<string, T>) => Object.fromEntries(Object.entries(o).map(([k, x]) => [clave(modelo, k), x]))
  return {
    ...p,
    equipos: p.equipos.map((e) => {
      if (!viejos.has(e.id)) return e
      const { nombres, antes } = RANURAS[e.modelo]
      // Se fijan también las tarjetas que venían de serie, para que ningún cable pierda su puerto.
      const serie = Object.fromEntries(nombres.map((n, i) => [n, antes[i] ?? 'vacia']))
      return { ...e, tarjetas: { ...serie, ...cambia(e.modelo, e.tarjetas) }, puertos: cambia(e.modelo, e.puertos) }
    }),
    cables: p.cables.map((c) => ({ ...c, a: extremo(c.a), b: extremo(c.b) })),
  }
}
