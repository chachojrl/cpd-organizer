import { useMemo, useRef, useState } from 'react'
import { hojasDemo } from '../datos/demo'
import { borradorDesdeExcel, refrescarIps } from '../datos/importar'
import { proyectoVacio } from '../datos/nuevo'
import { leerXlsx, type HojaCalculo } from '../datos/xlsx'
import { esProyecto, useCpd, type Vista } from '../estado'

const VISTAS: [Vista, string][] = [['sala', 'Sala'], ['ips', 'Direcciones IP'], ['revisar', 'Por verificar']]

export function Barra() {
  const s = useCpd()
  const { p, vista } = s
  const [hojas, setHojas] = useState<HojaCalculo[] | null>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const excel = useRef<HTMLInputElement>(null)
  const copia = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDetailsElement>(null)
  const pendientes = p.equipos.filter((e) => !e.verificado).length + p.cables.filter((c) => !c.verificado).length
  const cerrar = () => { if (menu.current) menu.current.open = false }

  const borrador = (h: HojaCalculo[]) => {
    const n = borradorDesdeExcel(h)
    s.cambiar(() => n)
    s.elegir(null); s.ponerModo(null)
    s.camara({ a: 'sala', cara: 'trasera' })
    s.avisar(`Borrador creado: ${n.equipos.length} equipos, ${n.cables.length} cables y ${n.ips.filter((i) => i.estado === 'usada').length} IPs en uso, todo sin verificar.`)
  }
  const abrirExcel = async (f: File) => {
    try {
      const h = leerXlsx(new Uint8Array(await f.arrayBuffer()))
      if (!p.equipos.length || p.nombre === 'CPD de ejemplo') return borrador(h)
      setHojas(h)
      dialogo.current?.showModal()
    } catch (e) { s.avisar(`No se ha podido leer el Excel. ${e instanceof Error ? e.message : ''}`) }
  }
  const abrirCopia = async (f: File) => {
    try {
      const x: unknown = JSON.parse(await f.text())
      if (!esProyecto(x)) throw new Error()
      s.abrir(x)
    } catch { s.avisar('Ese archivo no es una copia de CPD Organizer.') }
  }
  const guardar = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(p)], { type: 'application/json' }))
    a.download = `${p.nombre.replace(/[^\w-]+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.cpd.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return (
    <header className="barra">
      <h1>{p.nombre}</h1>
      <nav aria-label="Vistas">
        {VISTAS.map(([v, t]) => (
          <button key={v} aria-current={vista === v ? 'page' : undefined} onClick={() => s.ver(v)}>
            {t}{v === 'revisar' && pendientes > 0 && <span className="cuenta">{pendientes}</span>}
          </button>
        ))}
      </nav>
      <Buscador />
      <div className="acciones">
        <button className="suave" disabled={!s.pasado.length} onClick={s.deshacer} title="Ctrl+Z">Deshacer</button>
        <button className="suave" disabled={!s.futuro.length} onClick={s.rehacer} title="Ctrl+Mayús+Z">Rehacer</button>
        <details className="menu" ref={menu} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) cerrar() }}>
          <summary>Archivo</summary>
          <div>
            <button onClick={() => { cerrar(); excel.current?.click() }}>Cargar Excel</button>
            <button onClick={() => { cerrar(); guardar() }}>Guardar copia</button>
            <button onClick={() => { cerrar(); copia.current?.click() }}>Abrir copia</button>
            <button onClick={() => { cerrar(); s.cambiar((q) => ({ ...proyectoVacio(), ips: q.nombre === 'CPD de ejemplo' ? [] : q.ips })); s.elegir(null); s.camara({ a: 'sala', cara: 'trasera' }); s.avisar('Sala vacía con tres racks. Puedes deshacerlo.') }}>Empezar con la sala vacía</button>
            <button onClick={() => { cerrar(); s.cambiar(() => ({ ...borradorDesdeExcel(hojasDemo), nombre: 'CPD de ejemplo' })); s.elegir(null); s.camara({ a: 'sala', cara: 'trasera' }) }}>Ver el ejemplo</button>
          </div>
        </details>
      </div>
      <input ref={excel} type="file" accept=".xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void abrirExcel(f) }} />
      <input ref={copia} type="file" accept=".json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void abrirCopia(f) }} />
      <dialog ref={dialogo} onClose={() => setHojas(null)}>
        <h2>¿Qué hago con este Excel?</h2>
        <p>Ya tienes {p.equipos.length} equipos colocados. Actualizar las IPs no toca ni los equipos ni los cables.</p>
        <div className="fila">
          <button className="principal" onClick={() => { if (hojas) { s.cambiar((q) => refrescarIps(q, hojas)); s.avisar('IPs actualizadas.') } dialogo.current?.close() }}>Actualizar solo las IPs</button>
          <button onClick={() => { if (hojas) borrador(hojas); dialogo.current?.close() }}>Crear un borrador nuevo</button>
          <button className="suave" onClick={() => dialogo.current?.close()}>Cancelar</button>
        </div>
      </dialog>
    </header>
  )
}

function Buscador() {
  const p = useCpd((s) => s.p)
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const r = useMemo(() => {
    if (t.length < 2) return []
    const eq = p.equipos.filter((e) => [e.nombre, e.serie, e.responsable, ...e.ips].some((x) => x.toLowerCase().includes(t)))
      .map((e) => ({ k: e.id, titulo: e.nombre, sub: e.ips[0] ?? '', ir: () => { useCpd.getState().elegir({ de: 'equipo', id: e.id }); useCpd.getState().camara({ a: 'equipo', id: e.id }) } }))
    const lp = p.equipos.flatMap((e) => (e.particiones ?? []).filter((x) => [x.nombre, x.ip ?? ''].some((y) => y.toLowerCase().includes(t)))
      .map((x) => ({ k: `${e.id}/${x.nombre}`, titulo: x.nombre, sub: `En ${e.nombre}`, ir: () => { useCpd.getState().elegir({ de: 'equipo', id: e.id }); useCpd.getState().camara({ a: 'equipo', id: e.id }) } })))
    const ca = p.cables.filter((c) => c.etiqueta.toLowerCase().includes(t))
      .map((c) => ({ k: c.id, titulo: c.etiqueta, sub: 'Cable', ir: () => { useCpd.getState().elegir({ de: 'cable', id: c.id }); useCpd.getState().camara({ a: 'cable', id: c.id, inverso: false }) } }))
    return [...eq, ...lp, ...ca].slice(0, 12)
  }, [p, t])
  return (
    <div className="buscador">
      <input type="search" placeholder="Buscar equipo, IP o cable" aria-label="Buscar equipo, IP o cable" value={q} onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && r[0]) { r[0].ir(); setQ('') } if (e.key === 'Escape') setQ('') }} />
      {t.length > 1 && (
        <ul>
          {r.map((x) => <li key={x.k}><button onClick={() => { x.ir(); setQ('') }}><span>{x.titulo}</span><small>{x.sub}</small></button></li>)}
          {!r.length && <li className="nada">Nada en la sala con ese texto. Prueba en Direcciones IP.</li>}
        </ul>
      )}
    </div>
  )
}
