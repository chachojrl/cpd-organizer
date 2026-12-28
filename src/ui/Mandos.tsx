import { modelo, NOMBRE_TIPO } from '../catalogo'
import { cableEn, puertoDe, useCpd } from '../estado'
import { COLOR_CABLE } from '../escena/geometria'
import type { Cable, TipoCable } from '../tipos'

export const TIPOS: [TipoCable, string][] = [['fibra', 'Fibra'], ['cobre', 'Cobre'], ['dac', 'DAC'], ['corriente', 'Corriente']]

export function Mandos({ visibles, setVisibles, catalogo, abrirCatalogo }: { visibles: Set<Cable['tipo']>; setVisibles: (v: Set<Cable['tipo']>) => void; catalogo: boolean; abrirCatalogo: () => void }) {
  const { p, modo, sobre, ponerModo, camara, nuevoRack } = useCpd()
  let guia = ''
  if (modo?.hacer === 'colocar') guia = `${modelo(modo.modelo).nombre}: haz clic en el hueco donde va.`
  if (modo?.hacer === 'mover') guia = `Haz clic en el nuevo hueco para ${p.equipos.find((e) => e.id === modo.equipo)?.nombre}.`
  if (modo?.hacer === 'conectar') guia = `Cable desde ${p.equipos.find((e) => e.id === modo.desde.equipo)?.nombre}, puerto ${modo.desde.puerto}. Haz clic en el puerto de destino; en verde, los que encajan.`

  let pie = ''
  if (sobre && 'cable' in sobre) {
    const c = p.cables.find((x) => x.id === sobre.cable)
    if (c) pie = extremos(p, c).join(' ↔ ')
  } else if (sobre) {
    const e = p.equipos.find((x) => x.id === sobre.equipo)
    const pu = e && sobre.puerto ? puertoDe(p, { equipo: e.id, puerto: sobre.puerto }) : undefined
    if (e) pie = e.nombre
    if (e && pu) {
      const c = cableEn(p, { equipo: e.id, puerto: pu.id })
      pie += `, puerto ${pu.id} (${NOMBRE_TIPO[pu.tipo]})`
      pie += c ? `: ${extremos(p, c)[c.a.equipo === e.id && c.a.puerto === pu.id ? 1 : 0]}` : ': libre'
    }
  }
  return (
    <>
      <div className="mandos arriba">
        {!catalogo && <button onClick={abrirCatalogo}>Añadir equipo</button>}
        <button onClick={nuevoRack}>Añadir rack</button>
        <span className="grupo" role="group" aria-label="Punto de vista">
          <button onClick={() => camara({ a: 'sala', cara: 'frontal' })}>Ver por delante</button>
          <button onClick={() => camara({ a: 'sala', cara: 'trasera' })}>Ver por detrás</button>
        </span>
      </div>
      {guia && <div className="guia" role="status"><p>{guia}</p><button onClick={() => ponerModo(null)}>Cancelar</button></div>}
      <div className="mandos abajo">
        <fieldset>
          <legend className="oculto">Cables visibles</legend>
          {TIPOS.map(([t, n]) => (
            <label key={t}>
              <input type="checkbox" checked={visibles.has(t)} onChange={() => { const v = new Set(visibles); if (!v.delete(t)) v.add(t); setVisibles(v) }} />
              <i style={{ background: COLOR_CABLE[t] }} />{n}
            </label>
          ))}
        </fieldset>
        {pie && <p className="pie">{pie}</p>}
      </div>
    </>
  )
}

export function extremos(p: ReturnType<typeof useCpd.getState>['p'], c: Cable): [string, string] {
  const n = (x: Cable['a'] | null) => (x ? `${p.equipos.find((e) => e.id === x.equipo)?.nombre ?? '?'}, puerto ${x.puerto}` : `${c.destino || 'destino'} (puerto sin definir)`)
  return [n(c.a), n(c.b)]
}
