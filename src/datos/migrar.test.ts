import { describe, expect, it } from 'vitest'
import { montar } from '../catalogo'
import { equipoNuevo, proyectoVacio } from './nuevo'
import { migrar } from './migrar'

describe('migrar', () => {
  it.each(['s1022', 's1124', 's822l'])('%s: los cables guardados con S1, S2… conservan su puerto', (id) => {
    const e = equipoNuevo(id, { en: 'suelo', hueco: 0 }, { tarjetas: { S4: 'sfp2' }, puertos: { 'S2/P1': { etiqueta: 'x' } } })
    const cable = (puerto: string, k: number) => ({ id: `c${k}`, a: { equipo: 'otro', puerto: 'S1/P1' }, b: { equipo: e.id, puerto }, tipo: 'fibra' as const, etiqueta: '', notas: '', verificado: true })
    const viejo = { ...proyectoVacio(), equipos: [e], cables: ['S1/P1', 'S1/P2', 'S2/P1', 'S3/P2', 'S4/P1', 'HMC1'].map(cable) }
    const p = migrar(viejo)
    const { porId } = montar(p.equipos[0])
    expect(new Set(p.cables.map((c) => c.b!.puerto)).size).toBe(6)
    for (const c of p.cables) {
      expect(porId.has(c.b!.puerto), c.b!.puerto).toBe(true)
      expect(c.a.puerto).toBe('S1/P1')
    }
    expect(porId.has(Object.keys(p.equipos[0].puertos)[0])).toBe(true)
    expect(migrar(p)).toBe(p)
  })
})
