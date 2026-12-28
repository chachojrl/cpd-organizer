import { useMemo, useState } from 'react'
import { modelo, montar, NOMBRE_TIPO, TARJETAS } from '../catalogo'
import { huecosLibres } from '../datos/nuevo'
import { alojadas, tituloIp } from '../datos/relaciones'
import { cableEn, puertoDe, useCpd } from '../estado'
import type { Cable, Equipo, Extremo, Puerto } from '../tipos'
import { colorCable, COLOR_CABLE } from '../escena/geometria'
import { Campo } from './Campo'
import { extremos, TIPOS } from './Mandos'

export function Ficha() {
  const { p, sel, elegir } = useCpd()
  if (!sel) return null
  const e = sel.de === 'equipo' ? p.equipos.find((x) => x.id === sel.id) : sel.de === 'puerto' ? p.equipos.find((x) => x.id === sel.equipo) : undefined
  const c = sel.de === 'cable' ? p.cables.find((x) => x.id === sel.id) : undefined
  return (
    <aside className="ficha" aria-label="Detalle">
      <button className="suave cierre" onClick={() => elegir(null)}>Cerrar</button>
      {sel.de === 'equipo' && e && <FichaEquipo e={e} />}
      {sel.de === 'puerto' && e && <FichaPuerto e={e} puerto={sel.puerto} />}
      {c && <FichaCable c={c} />}
      {sel.de === 'rack' && <FichaRack id={sel.id} />}
    </aside>
  )
}

const Cinta = ({ texto, ok }: { texto: string; ok: boolean }) => <h2 className={ok ? 'cinta' : 'cinta duda'}>{texto}</h2>

function Verificar({ ok, cambiar }: { ok: boolean; cambiar: (v: boolean) => void }) {
  return ok
    ? <p className="verificado">Verificado <button className="enlace" onClick={() => cambiar(false)}>Marcar como dudoso</button></p>
    : <div className="duda-aviso"><p>Sin verificar: sale del Excel y puede estar desactualizado.</p><button onClick={() => cambiar(true)}>Está bien así</button></div>
}

function FichaEquipo({ e }: { e: Equipo }) {
  const { p, editarEquipo, borrarEquipo, duplicarEquipo, ponerModo, ponerTarjeta, camara, elegir, avisar } = useCpd()
  const [ip, setIp] = useState('')
  const m = modelo(e.modelo)
  const eq = montar(e)
  const lpar = e.particiones ?? []
  const vm = useMemo(() => alojadas(e, p.ips).filter((f) => !e.particiones?.some((x) => x.ip === f.ip)), [e, p.ips])
  const mt = e.montaje
  const rack = mt.en !== 'suelo' ? p.racks.find((r) => r.id === mt.rack) : undefined
  const libres = mt.en === 'rack' ? huecosLibres(p, mt.rack, m.alturaU, e.id) : []
  const anadirIp = () => {
    const v = ip.trim()
    if (!v) return
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return avisar(`"${v}" no es una dirección IPv4.`)
    if (!e.ips.includes(v)) editarEquipo(e.id, { ips: [...e.ips, v] })
    setIp('')
  }
  return (
    <>
      <Cinta texto={e.nombre} ok={e.verificado} />
      <p className="sub">{m.nombre}. {m.detalle}.</p>
      <Verificar ok={e.verificado} cambiar={(v) => editarEquipo(e.id, { verificado: v })} />
      <div className="fila">
        <button onClick={() => camara({ a: 'equipo', id: e.id, cara: 'frontal' })}>Ver frontal</button>
        <button onClick={() => camara({ a: 'equipo', id: e.id, cara: 'trasera' })}>Ver trasera</button>
      </div>

      <section>
        <h3>Identificación</h3>
        <Campo nombre="Nombre" valor={e.nombre} guardar={(v) => editarEquipo(e.id, { nombre: v.trim() || m.nombre })} />
        <Campo nombre="Número de serie" valor={e.serie} guardar={(v) => editarEquipo(e.id, { serie: v })} />
        <Campo nombre="Responsable" valor={e.responsable} guardar={(v) => editarEquipo(e.id, { responsable: v })} />
        <Campo nombre="Notas" valor={e.notas} largo guardar={(v) => editarEquipo(e.id, { notas: v })} />
      </section>

      <section>
        <h3>Direcciones IP</h3>
        <ul className="ips">
          {e.ips.map((x) => {
            const f = p.ips.find((q) => q.ip === x)
            const r = p.ping[x]
            return <li key={x}><code>{x}</code><span>{r ? (r.responde ? 'Responde' : 'No responde') : f ? tituloIp(f) : ''}</span><button className="enlace" aria-label={`Quitar ${x}`} onClick={() => editarEquipo(e.id, { ips: e.ips.filter((q) => q !== x) })}>Quitar</button></li>
          })}
        </ul>
        <form className="fila" onSubmit={(ev) => { ev.preventDefault(); anadirIp() }}>
          <input list="ips-inventario" aria-label="Nueva IP" placeholder="10.0.0.1" value={ip} onChange={(ev) => setIp(ev.target.value)} />
          <button>Añadir IP</button>
        </form>
        <datalist id="ips-inventario">{ip.length > 3 && p.ips.filter((f) => f.ip.startsWith(ip)).slice(0, 30).map((f) => <option key={f.hoja + f.fila} value={f.ip}>{tituloIp(f) || 'Libre'}</option>)}</datalist>
      </section>

      <section>
        <h3>Posición</h3>
        <p>{mt.en === 'suelo' ? 'En el suelo de la sala' : `${rack?.nombre}, ${mt.en === 'rack' ? `U${mt.u}${m.alturaU > 1 ? ` a U${mt.u + m.alturaU - 1}` : ''}` : `lateral ${mt.lado === 'izq' ? 'izquierdo' : 'derecho'}, ${mt.zona}`}`}</p>
        <div className="fila">
          {mt.en === 'rack' && (
            <select aria-label="U inferior" value={mt.u} onChange={(ev) => editarEquipo(e.id, { montaje: { ...mt, u: Number(ev.target.value) } })}>
              {[...new Set([...libres, mt.u])].sort((a, b) => b - a).map((u) => <option key={u} value={u}>U{u}</option>)}
            </select>
          )}
          <button onClick={() => ponerModo({ hacer: 'mover', equipo: e.id })}>Mover</button>
          {mt.en === 'rack' && <button onClick={() => editarEquipo(e.id, { girado: !e.girado })}>Dar la vuelta</button>}
        </div>
      </section>

      {eq.ranuras.length > 0 && (
        <section>
          <h3>Tarjetas</h3>
          {eq.ranuras.map((r) => (
            <div className="campo ranura" key={r.id}>
              <label htmlFor={`r-${r.id}`}>{nombreRanura(r.id)}</label>
              <select id={`r-${r.id}`} value={r.tarjeta} onChange={(ev) => ponerTarjeta(e.id, r.id, ev.target.value)}>
                {TARJETAS.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </select>
            </div>
          ))}
        </section>
      )}

      <section>
        <h3>Puertos</h3>
        <ul className="puertos">
          {eq.puertos.filter((x) => x.uso !== 'usb').map((x) => {
            const c = cableEn(p, { equipo: e.id, puerto: x.id })
            const otro = c && extremos(p, c)[c.a.equipo === e.id && c.a.puerto === x.id ? 1 : 0]
            return (
              <li key={x.id}>
                <button onClick={() => elegir(c ? { de: 'cable', id: c.id } : { de: 'puerto', equipo: e.id, puerto: x.id })}>
                  <i style={{ background: c ? colorCable(c) : 'transparent' }} /><b>{x.id}</b><span>{otro ?? (e.puertos[x.id]?.etiqueta || 'Libre')}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {lpar.length > 0 && (
        <section>
          <h3>Particiones ({lpar.filter((x) => x.activa).length} encendidas de {lpar.length})</h3>
          <ul className="particiones">
            {[...lpar].sort((a, b) => Number(b.activa) - Number(a.activa) || a.nombre.localeCompare(b.nombre)).map((x) => (
              <li key={x.nombre} className={x.activa ? undefined : 'apagada'}>
                <b>{x.nombre}</b><span>{x.sistema}</span><small>{[x.estado ?? (x.activa ? 'Encendida' : 'Apagada'), x.ip].filter(Boolean).join(', ')}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      {vm.length > 0 && (
        <section>
          <h3>Máquinas alojadas ({vm.length})</h3>
          <ul className="ips">{vm.slice(0, 60).map((f) => <li key={f.hoja + f.fila}><code>{f.ip}</code><span>{tituloIp(f)}</span></li>)}</ul>
          {vm.length > 60 && <p className="sub">Y {vm.length - 60} más en Direcciones IP.</p>}
        </section>
      )}

      <div className="fila final">
        <button onClick={() => duplicarEquipo(e.id)}>Duplicar</button>
        <button className="peligro" onClick={() => { borrarEquipo(e.id); avisar(`${e.nombre} eliminado con sus cables. Puedes deshacerlo.`) }}>Eliminar equipo</button>
      </div>
    </>
  )
}

const nombreRanura = (id: string) => id.replace(/^C(\d)\/S(\d)$/, 'Controladora $1, ranura $2').replace(/^IO(\d)\/S(\d)$/, 'Cajón $1, ranura $2').replace(/^S(\d)$/, 'Ranura $1').replace(/^(C\d+)$/, 'Ranura $1')

function ConfigPuerto({ e, x }: { e: Equipo; x: Puerto }) {
  const editarEquipo = useCpd((s) => s.editarEquipo)
  const cfg = e.puertos[x.id] ?? {}
  const poner = (c: Partial<typeof cfg>) => editarEquipo(e.id, { puertos: { ...e.puertos, [x.id]: { ...cfg, ...c } } })
  if (x.uso === 'corriente') return <Campo nombre="Etiqueta" valor={cfg.etiqueta ?? ''} guardar={(v) => poner({ etiqueta: v })} />
  return (
    <>
      <Campo nombre="Etiqueta (portname)" valor={cfg.etiqueta ?? ''} guardar={(v) => poner({ etiqueta: v })} />
      <Campo nombre={x.uso === 'fc' ? 'Zona o VSAN' : 'VLAN'} valor={cfg.vlan ?? ''} guardar={(v) => poner({ vlan: v })} />
      <Campo nombre={x.uso === 'fc' ? 'WWPN' : 'MAC o IP'} valor={cfg.direccion ?? ''} guardar={(v) => poner({ direccion: v })} />
      <Campo nombre="Notas" valor={cfg.notas ?? ''} largo guardar={(v) => poner({ notas: v })} />
    </>
  )
}

function FichaPuerto({ e, puerto }: { e: Equipo; puerto: string }) {
  const { p, elegir, ponerModo } = useCpd()
  const x = puertoDe(p, { equipo: e.id, puerto })
  const c = cableEn(p, { equipo: e.id, puerto })
  if (!x) return <p>Este puerto ya no existe: ha cambiado la tarjeta.</p>
  return (
    <>
      <Cinta texto={`${e.nombre} ${x.id}`} ok={e.verificado} />
      <p className="sub">{NOMBRE_TIPO[x.tipo]}, {{ fc: 'Fibre Channel', eth: 'Ethernet', gestion: 'gestión', corriente: 'corriente', usb: 'USB' }[x.uso]}, cara {x.cara}.</p>
      <div className="fila">
        {c ? <button className="principal" onClick={() => elegir({ de: 'cable', id: c.id })}>Ver el cable</button>
          : <button className="principal" onClick={() => ponerModo({ hacer: 'conectar', desde: { equipo: e.id, puerto } })}>Conectar un cable</button>}
        <button onClick={() => elegir({ de: 'equipo', id: e.id })}>Ver el equipo</button>
      </div>
      <section><h3>Configuración</h3><ConfigPuerto e={e} x={x} /></section>
    </>
  )
}

function FichaCable({ c }: { c: Cable }) {
  const { p, editarCable, borrarCable, camara, elegir, ponerModo, avisar } = useCpd()
  const punta = (x: Extremo | null, titulo: string, fijo: Extremo | null) => {
    const e = x && p.equipos.find((q) => q.id === x.equipo)
    return (
      <li>
        <h3>{titulo}</h3>
        {e && x ? <button className="enlace grande" onClick={() => { elegir({ de: 'equipo', id: e.id }); camara({ a: 'equipo', id: e.id }) }}>{e.nombre}</button> : <p>{c.destino || 'Sin definir'}</p>}
        <p className="sub">{x ? `Puerto ${x.puerto}` : 'Falta indicar el puerto'}</p>
        <div className="fila">
          {fijo && <button onClick={() => ponerModo({ hacer: 'conectar', desde: fijo, cable: c.id })}>{x ? 'Cambiar de puerto' : 'Elegir el puerto'}</button>}
          {x && <button className="suave" onClick={() => elegir({ de: 'puerto', equipo: x.equipo, puerto: x.puerto })}>Configurar puerto</button>}
        </div>
      </li>
    )
  }
  return (
    <>
      <Cinta texto={c.etiqueta || 'Cable'} ok={c.verificado} />
      <Verificar ok={c.verificado} cambiar={(v) => editarCable(c.id, { verificado: v })} />
      {c.b && (
        <div className="fila">
          <button className="principal" onClick={() => camara({ a: 'cable', id: c.id, inverso: false })}>Seguir el cable</button>
          <button onClick={() => camara({ a: 'cable', id: c.id, inverso: true })}>Seguir al revés</button>
        </div>
      )}
      <ol className="puntas" style={{ '--cable': colorCable(c) } as React.CSSProperties}>
        {punta(c.a, 'Origen', c.b)}
        {punta(c.b, 'Destino', c.a)}
      </ol>
      <section>
        <h3>Cable</h3>
        <Campo nombre="Etiqueta" valor={c.etiqueta} guardar={(v) => editarCable(c.id, { etiqueta: v })} />
        <div className="campo"><label htmlFor="tipo-cable">Tipo</label>
          <select id="tipo-cable" value={c.tipo} onChange={(e) => editarCable(c.id, { tipo: e.target.value as Cable['tipo'], color: undefined })}>{TIPOS.map(([t, n]) => <option key={t} value={t}>{n}</option>)}</select>
        </div>
        <div className="campo"><label htmlFor="color-cable">Color</label>
          <input id="color-cable" type="color" key={c.id + (c.color ?? c.tipo)} defaultValue={c.color ?? COLOR_CABLE[c.tipo]} onBlur={(e) => { if (e.target.value !== colorCable(c)) editarCable(c.id, { color: e.target.value }) }} />
        </div>
        <Campo nombre="Notas" valor={c.notas} largo guardar={(v) => editarCable(c.id, { notas: v })} />
      </section>
      <div className="fila final"><button className="peligro" onClick={() => { borrarCable(c.id); avisar('Cable quitado. Puedes deshacerlo.') }}>Quitar cable</button></div>
    </>
  )
}

function FichaRack({ id }: { id: string }) {
  const { p, editarRack, borrarRack, avisar } = useCpd()
  const r = p.racks.find((x) => x.id === id)
  if (!r) return null
  const dentro = p.equipos.filter((e) => e.montaje.en !== 'suelo' && e.montaje.rack === id)
  const ocupadas = dentro.reduce((n, e) => n + (e.montaje.en === 'rack' ? modelo(e.modelo).alturaU : 0), 0)
  const tope = Math.max(1, ...dentro.map((e) => (e.montaje.en === 'rack' ? e.montaje.u + modelo(e.modelo).alturaU - 1 : 1)))
  return (
    <>
      <Cinta texto={r.nombre} ok />
      <p className="sub">{dentro.length} equipos, {ocupadas} de {r.alturaU} U ocupadas.</p>
      <section>
        <Campo nombre="Nombre" valor={r.nombre} guardar={(v) => editarRack(id, { nombre: v.trim() || r.nombre })} />
        <Campo nombre="Altura en U" valor={String(r.alturaU)} guardar={(v) => {
          const n = Number(v)
          if (!Number.isInteger(n) || n < tope || n > 52) return avisar(`La altura tiene que estar entre ${tope} y 52 U.`)
          editarRack(id, { alturaU: n })
        }} />
      </section>
      <div className="fila final"><button className="peligro" onClick={() => { borrarRack(id); avisar(`${r.nombre} eliminado con ${dentro.length} equipos. Puedes deshacerlo.`) }}>Eliminar rack y su contenido</button></div>
    </>
  )
}
