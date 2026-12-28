import { useMemo } from 'react'
import { modelo } from '../catalogo'
import { duplicadas } from '../datos/importar'
import { tituloIp } from '../datos/relaciones'
import { useCpd } from '../estado'
import { extremos } from './Mandos'

export function Revisar() {
  const { p, elegir, camara, editarEquipo, editarCable } = useCpd()
  const dup = useMemo(() => [...duplicadas(p.ips)], [p.ips])
  const equipos = p.equipos.filter((e) => !e.verificado)
  const cables = p.cables.filter((c) => !c.verificado).sort((a, b) => Number(!!a.b) - Number(!!b.b))
  const total = p.equipos.length + p.cables.length
  const hecho = total - equipos.length - cables.length
  const verEquipo = (id: string) => { elegir({ de: 'equipo', id }); camara({ a: 'equipo', id }) }
  return (
    <div className="hoja">
      <h2>Por verificar</h2>
      <p>{total ? `${hecho} de ${total} equipos y cables verificados.` : 'La sala está vacía.'} Ve al CPD, compara y da por bueno lo que coincida.</p>
      {total > 0 && <progress value={hecho} max={total} aria-label="Verificado" />}
      <div className="columnas">
        <section>
          <h3>Equipos ({equipos.length})</h3>
          <ul className="tareas">{equipos.map((e) => (
            <li key={e.id}><button className="enlace grande" onClick={() => verEquipo(e.id)}>{e.nombre}</button><span>{e.notas || modelo(e.modelo).nombre}</span><button onClick={() => editarEquipo(e.id, { verificado: true })}>Está bien</button></li>
          ))}</ul>
          {!equipos.length && <p className="nada">Todos los equipos están verificados.</p>}
        </section>
        <section>
          <h3>Cables ({cables.length})</h3>
          <ul className="tareas">{cables.map((c) => {
            const [a, b] = extremos(p, c)
            return <li key={c.id}><button className="enlace grande" onClick={() => { elegir({ de: 'cable', id: c.id }); camara({ a: 'equipo', id: c.a.equipo }) }}>{a}</button><span>{b}{c.notas && `. ${c.notas}`}</span>{c.b && <button onClick={() => editarCable(c.id, { verificado: true })}>Está bien</button>}</li>
          })}</ul>
          {!cables.length && <p className="nada">Todos los cables están verificados.</p>}
        </section>
        <section>
          <h3>IPs repetidas en el Excel ({dup.length})</h3>
          <ul className="tareas">{dup.map(([ip, f]) => <li key={ip}><code>{ip}</code><span>{f.map((x) => `${tituloIp(x)} (${x.hoja}, fila ${x.fila})`).join(' y ')}</span></li>)}</ul>
          {!dup.length && <p className="nada">Ninguna IP está asignada dos veces.</p>}
        </section>
      </div>
    </div>
  )
}
