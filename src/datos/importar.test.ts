import { describe, expect, it } from 'vitest'
import { CATALOGO, altoModelo, incompatibles, montar } from '../catalogo'
import type { Equipo } from '../tipos'
import { hojasDemo } from './demo'
import { borradorDesdeExcel, duplicadas, importarIps, interpretar } from './importar'

const p = borradorDesdeExcel(hojasDemo)
const eq = (n: string) => p.equipos.find((e) => e.nombre === n)!

describe('importar', () => {
  it('no deja pasar ninguna credencial', () => {
    const todo = JSON.stringify(p)
    expect(todo).not.toContain('ClaveDemo')
    expect(todo).not.toContain('"root"')
  })
  it('clasifica las IPs y encuentra las duplicadas', () => {
    const ips = importarIps(hojasDemo)
    const de = (ip: string) => ips.find((f) => f.ip === ip)!.estado
    expect([de('192.0.2.90'), de('192.0.2.112'), de('192.0.2.100'), de('192.0.2.22')]).toEqual(['libre', 'libre', 'reservada', 'usada'])
    expect([...duplicadas(ips).keys()]).toEqual(['192.0.2.111'])
  })
  it('interpreta las etiquetas de los puertos', () => {
    expect(interpretar('FS9110_R3_LO_2')).toMatchObject({ clave: 'FS9110_R3', ctrl: 'C2', puerto: 2 })
    expect(interpretar('FS7200_UP_NODE1_P2')).toMatchObject({ clave: 'FS7200_UP', ctrl: 'C1', puerto: 2 })
    expect(interpretar('V5100_UP(Down_p3)')).toMatchObject({ clave: 'V5100_UP', ctrl: 'C2', puerto: 3 })
    expect(interpretar('S812L-E _1_VIOS2')).toMatchObject({ clave: 'S812L-E', adaptador: 2, puerto: 1 })
    expect(interpretar('Power_S924_(RU17-19)_P0_C8)')).toMatchObject({ clave: 'POWER_S924', u: 17 })
    expect(interpretar('SVC_1b_1')).toMatchObject({ clave: 'SVC_1B' })
  })
  it('respeta la posición que da el Excel', () => {
    expect(eq('lab-bm1').montaje).toEqual({ en: 'rack', rack: 'rack-2', u: 38 })
    expect(eq('demo10up').montaje).toEqual({ en: 'rack', rack: 'rack-2', u: 30 })
  })
  it('no duplica un servidor porque su iDRAC tenga otra IP', () => {
    expect(p.equipos.filter((e) => /lab-bm1/.test(e.nombre))).toHaveLength(1)
    expect(eq('lab-bm1').ips).toEqual(['192.0.2.17', '192.0.2.117'])
  })
  it('une las dos puntas de los enlaces entre switches una sola vez', () => {
    const entre = (a: string, b: string) => p.cables.filter((c) => c.b && [c.a.equipo, c.b.equipo].sort().join() === [eq(a).id, eq(b).id].sort().join())
    expect(entre('demo10up', 'demo20do')).toHaveLength(1)
    expect(entre('VDX6740', 'G7028')).toHaveLength(1)
  })
  it('cada cable usa puertos que existen, compatibles y sin repetir', () => {
    const usados = new Set<string>()
    for (const c of p.cables) {
      const pu = [c.a, c.b].filter((x) => !!x).map((x) => {
        const clave = `${x!.equipo}|${x!.puerto}`
        expect(usados.has(clave)).toBe(false)
        usados.add(clave)
        const e = p.equipos.find((q) => q.id === x!.equipo)!
        return montar(e).porId.get(x!.puerto)!
      })
      expect(pu.every(Boolean)).toBe(true)
      if (pu.length === 2) expect(incompatibles(pu[0], pu[1])).toBeNull()
    }
    expect(p.cables.length).toBeGreaterThan(20)
    expect(p.cables.every((c) => !c.verificado)).toBe(true)
  })
})

describe('catálogo', () => {
  it.each(CATALOGO.map((m) => [m.id, m] as const))('%s: puertos únicos, dentro de la cara y sin solaparse', (id, m) => {
    const lleno = montar({ modelo: id, tarjetas: Object.fromEntries(m.piezas().ranuras.map((r) => [r.id, 'fc4'])) } as Pick<Equipo, 'modelo' | 'tarjetas'>)
    for (const { puertos } of [montar({ modelo: id, tarjetas: {} }), lleno]) {
      expect(new Set(puertos.map((q) => q.id)).size).toBe(puertos.length)
      for (const q of puertos) {
        expect(q.x - q.w / 2, q.id).toBeGreaterThanOrEqual(-0.5)
        expect(q.x + q.w / 2, q.id).toBeLessThanOrEqual(m.ancho + 0.5)
        expect(q.y - q.h / 2, q.id).toBeGreaterThanOrEqual(0)
        expect(q.y + q.h / 2, q.id).toBeLessThanOrEqual(altoModelo(m))
      }
      for (const a of puertos) for (const b of puertos)
        if (a.id < b.id && a.cara === b.cara)
          expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 0.6 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 0.6, `${a.id} y ${b.id}`).toBe(true)
    }
  })
})
