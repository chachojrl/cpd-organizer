import { memo, useEffect, useRef, useState } from 'react'
import { altoModelo, CATALOGO, montar, type Categoria, type Modelo } from '../catalogo'
import { useCpd } from '../estado'
import type { Cara } from '../tipos'
import { chapa } from '../escena/pintura'

/** Alzado de la cara con más puertos, con los mismos datos que el modelo 3D. */
const Alzado = memo(function Alzado({ m }: { m: Modelo }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const eq = montar({ modelo: m.id, tarjetas: {} })
    const cara: Cara = eq.puertos.filter((p) => p.cara === 'frontal').length * 2 > eq.puertos.length ? 'frontal' : 'trasera'
    const [w, h] = [m.ancho, altoModelo(m)]
    const k = Math.min(2, 260 / h)
    c.width = w * k; c.height = h * k
    g.scale(k, k)
    g.drawImage(chapa(eq, cara).image as HTMLCanvasElement, 0, 0, w, h)
    for (const b of [...eq.cajas].sort((x, y) => x.z - y.z)) if (b.cara === cara) { g.fillStyle = b.color; g.fillRect(b.x, b.y, b.w, b.h) }
  }, [m])
  return <canvas ref={ref} aria-hidden="true" />
})

export function Catalogo({ cerrar }: { cerrar: () => void }) {
  const [q, setQ] = useState('')
  const modo = useCpd((s) => s.modo)
  const ponerModo = useCpd((s) => s.ponerModo)
  const lista = CATALOGO.filter((m) => `${m.nombre} ${m.detalle}`.toLowerCase().includes(q.trim().toLowerCase()))
  const grupos = [...new Set(lista.map((m) => m.categoria))] as Categoria[]
  return (
    <aside className="catalogo" aria-label="Catálogo de equipos">
      <div className="cabeza"><h2>Añadir equipo</h2><button className="suave" onClick={cerrar}>Ocultar</button></div>
      <input type="search" placeholder="Filtrar modelos" aria-label="Filtrar modelos" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="lista">
        {grupos.map((g) => (
          <section key={g}>
            <h3>{g}</h3>
            {lista.filter((m) => m.categoria === g).map((m) => {
              const activo = modo?.hacer === 'colocar' && modo.modelo === m.id
              return (
                <button key={m.id} className="modelo" aria-pressed={activo} onClick={() => ponerModo(activo ? null : { hacer: 'colocar', modelo: m.id })}>
                  <Alzado m={m} />
                  <strong>{m.nombre}</strong><span>{m.detalle}</span>
                </button>
              )
            })}
          </section>
        ))}
        {!lista.length && <p className="nada">Ningún modelo coincide. Usa un servidor genérico y cámbiale el nombre.</p>}
      </div>
    </aside>
  )
}
