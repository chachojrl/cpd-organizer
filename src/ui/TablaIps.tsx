import { useEffect, useMemo, useState } from 'react'
import { hacerPing, hayPing } from '../datos/ping'
import { useCpd } from '../estado'
import type { EstadoIp } from '../tipos'

const ESTADOS: [EstadoIp | 'todas', string][] = [['usada', 'En uso'], ['reservada', 'Reservadas'], ['retirada', 'Retiradas o apagadas'], ['libre', 'Libres'], ['todas', 'Todas']]

export function TablaIps() {
  const { p, elegir, camara, avisar } = useCpd()
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState<EstadoIp | 'todas'>('usada')
  const [hoja, setHoja] = useState('')
  const [tope, setTope] = useState(200)
  const [local, setLocal] = useState(false)
  const [marcha, setMarcha] = useState<string | null>(null)
  useEffect(() => { void hayPing().then(setLocal) }, [])

  const hojas = [...new Set(p.ips.map((f) => f.hoja))]
  const enHoja = useMemo(() => p.ips.filter((f) => !hoja || f.hoja === hoja), [p.ips, hoja])
  const filas = useMemo(() => {
    const t = q.trim().toLowerCase()
    return enHoja.filter((f) => (estado === 'todas' || f.estado === estado) && (!t || [f.ip, f.nombre, f.equipo, f.hostname, f.responsable, f.entorno].some((x) => x.toLowerCase().includes(t))))
  }, [enHoja, estado, q])
  const dueno = useMemo(() => new Map(p.equipos.flatMap((e) => e.ips.map((ip) => [ip, e] as const))), [p.equipos])

  const comprobar = async () => {
    const ips = [...new Set(filas.map((f) => f.ip))]
    try {
      setMarcha(`0 de ${ips.length}`)
      await hacerPing(ips, (r, n) => {
        // El resultado del ping no es una edición: no entra en el historial de deshacer.
        useCpd.setState((s) => ({ p: { ...s.p, ping: { ...s.p.ping, ...r } } }))
        setMarcha(`${n} de ${ips.length}`)
      })
    } catch (e) { avisar(e instanceof Error ? e.message : 'El ping ha fallado.') } finally { setMarcha(null) }
  }

  if (!p.ips.length) return <div className="hoja"><h2>Direcciones IP</h2><p>Todavía no hay direcciones. Usa Archivo, Cargar Excel para traer tu lista. Las contraseñas del Excel no se guardan.</p></div>
  return (
    <div className="hoja">
      <h2>Direcciones IP</h2>
      <div className="filtros">
        <input type="search" placeholder="Buscar por IP, nombre o responsable" aria-label="Buscar direcciones" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Red" value={hoja} onChange={(e) => setHoja(e.target.value)}><option value="">Todas las redes</option>{hojas.map((h) => <option key={h}>{h}</option>)}</select>
        <span className="grupo" role="group" aria-label="Estado">
          {ESTADOS.map(([v, t]) => <button key={v} aria-pressed={estado === v} onClick={() => setEstado(v)}>{t} <small>{v === 'todas' ? enHoja.length : enHoja.filter((f) => f.estado === v).length}</small></button>)}
        </span>
        <button className="principal" disabled={!local || !!marcha || !filas.length} onClick={() => void comprobar()}>{marcha ? `Haciendo ping, ${marcha}` : `Hacer ping a ${filas.length}`}</button>
      </div>
      {!local && <p className="sub">El ping solo funciona con la aplicación en marcha en tu ordenador y la VPN conectada.</p>}
      <div className="tabla" tabIndex={0} role="region" aria-label="Lista de direcciones">
        <table>
          <thead><tr><th>IP</th><th>Nombre</th><th>Equipo</th><th>Hostname</th><th>Responsable</th><th>Entorno</th><th>Ping</th></tr></thead>
          <tbody>
            {filas.slice(0, tope).map((f) => {
              const e = dueno.get(f.ip)
              const r = p.ping[f.ip]
              return (
                <tr key={`${f.hoja}|${f.fila}`}>
                  <td><code>{f.ip}</code></td>
                  <td>{e ? <button className="enlace" onClick={() => { elegir({ de: 'equipo', id: e.id }); camara({ a: 'equipo', id: e.id }) }}>{f.nombre || e.nombre}</button> : f.nombre}</td>
                  <td>{f.equipo}</td><td>{f.hostname}</td><td>{f.responsable}</td><td>{f.entorno}</td>
                  <td className={r ? (r.responde ? 'si' : 'no') : 'sin'}>{r ? (r.responde ? `Responde${r.ms !== null ? `, ${r.ms} ms` : ''}` : 'No responde') : 'Sin comprobar'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!filas.length && <p className="nada">Ninguna dirección coincide con estos filtros.</p>}
      </div>
      {filas.length > tope && <button onClick={() => setTope(tope + 500)}>Mostrar más ({filas.length - tope} restantes)</button>}
    </div>
  )
}
