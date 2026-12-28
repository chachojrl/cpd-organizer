import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { altoModelo, incompatibles, montar } from '../catalogo'
import type { Cara, Equipo, Puerto } from '../tipos'
import { cableEn, puertoDe, useCpd } from '../estado'
import { local, MM, type Sitio } from './geometria'
import { chapa } from './pintura'

const CUBO = new THREE.BoxGeometry(1, 1, 1)
const PIEZA = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.35 })
const CUERPO = new THREE.MeshStandardMaterial({ color: '#3a4045', roughness: 0.5, metalness: 0.6 })
const INVISIBLE = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
const LIBRE = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.75, depthWrite: false })
const nulo = () => null

export const esClic = (e: ThreeEvent<MouseEvent>) => e.delta < 5

function colocarCajas(malla: THREE.InstancedMesh | null, mod: string, cajas: { cara: Cara; x: number; y: number; w: number; h: number; z: number; d: number; color?: string }[]) {
  if (!malla) return
  const m = new THREE.Matrix4()
  const c = new THREE.Color()
  cajas.forEach((b, i) => {
    const [x, y, z] = local(mod, b.cara, b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2)
    malla.setMatrixAt(i, m.makeScale(b.w * MM, b.h * MM, b.d * MM).setPosition(x, y, z))
    if (b.color) malla.setColorAt(i, c.set(b.color))
  })
  malla.instanceMatrix.needsUpdate = true
  if (malla.instanceColor) malla.instanceColor.needsUpdate = true
  malla.computeBoundingSphere()
}

const zonaPuerto = (p: Puerto, margen: number, z: number, d: number) => ({ cara: p.cara, x: p.x - p.w / 2 - margen, y: p.y - p.h / 2 - margen, w: p.w + margen * 2, h: p.h + margen * 2, z, d })

export const Equipo3D = memo(function Equipo3D({ e, s, elegido, puertoElegido, conectando }: { e: Equipo; s: Sitio; elegido: boolean; puertoElegido: string | null; conectando: boolean }) {
  const m = useMemo(() => montar(e), [e])
  const alto = altoModelo(m.modelo) * MM
  const [ancho, fondo] = [m.modelo.ancho * MM, m.modelo.fondo * MM]
  const piezas = useRef<THREE.InstancedMesh>(null)
  const zonas = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => colocarCajas(piezas.current, e.modelo, m.cajas), [m, e.modelo])
  useLayoutEffect(() => colocarCajas(zonas.current, e.modelo, m.puertos.map((p) => zonaPuerto(p, 0.6, 2, 6))), [m, e.modelo])

  const sobre = (ev: ThreeEvent<PointerEvent>, puerto?: string) => {
    ev.stopPropagation()
    const antes = useCpd.getState().sobre
    if (!antes || !('equipo' in antes) || antes.equipo !== e.id || antes.puerto !== puerto) useCpd.setState({ sobre: { equipo: e.id, puerto } })
  }
  const pulsar = (ev: ThreeEvent<MouseEvent>, puerto?: string) => {
    if (!esClic(ev)) return
    const st = useCpd.getState()
    if (st.modo?.hacer === 'colocar' || st.modo?.hacer === 'mover') return
    ev.stopPropagation()
    if (st.modo?.hacer === 'conectar') {
      if (!puerto) return
      const a = puertoDe(st.p, st.modo.desde)
      const b = m.porId.get(puerto)
      if (!a || !b || (st.modo.desde.equipo === e.id && st.modo.desde.puerto === puerto)) return
      const pega = incompatibles(a, b)
      if (pega) return st.avisar(`${pega}.`)
      if (cableEn(st.p, { equipo: e.id, puerto })) return st.avisar(`El puerto ${puerto} de ${e.nombre} ya tiene un cable.`)
      return st.conectar({ equipo: e.id, puerto })
    }
    if (puerto) {
      const c = cableEn(st.p, { equipo: e.id, puerto })
      st.elegir(c && !(st.sel?.de === 'cable' && st.sel.id === c.id) ? { de: 'cable', id: c.id } : { de: 'puerto', equipo: e.id, puerto })
    } else st.elegir({ de: 'equipo', id: e.id })
  }

  const pe = puertoElegido ? m.porId.get(puertoElegido) : undefined
  return (
    <group position={s.pos} rotation={s.giro}>
      <mesh geometry={CUBO} material={CUERPO} position={[0, 0, -fondo / 2]} scale={[ancho, alto, fondo - 0.0006]} castShadow
        onClick={(ev) => pulsar(ev)} onPointerMove={(ev) => sobre(ev)} onDoubleClick={(ev) => { ev.stopPropagation(); useCpd.getState().camara({ a: 'equipo', id: e.id }) }} />
      {(['frontal', 'trasera'] as const).map((cara) => (
        <mesh key={cara} position={[0, 0, cara === 'frontal' ? 0 : -fondo]} rotation={[0, cara === 'frontal' ? 0 : Math.PI, 0]} raycast={nulo as never}>
          <planeGeometry args={[ancho, alto]} />
          <meshStandardMaterial map={chapa(m, cara)} roughness={0.55} metalness={0.25} />
        </mesh>
      ))}
      <instancedMesh key={`p${m.cajas.length}`} ref={piezas} args={[CUBO, PIEZA, m.cajas.length]} raycast={nulo as never} />
      {m.puertos.length > 0 && (
        <instancedMesh key={`z${m.puertos.length}`} ref={zonas} args={[CUBO, INVISIBLE, m.puertos.length]}
          onPointerMove={(ev) => sobre(ev, m.puertos[ev.instanceId ?? 0]?.id)}
          onPointerOut={() => useCpd.setState({ sobre: null })}
          onClick={(ev) => pulsar(ev, m.puertos[ev.instanceId ?? 0]?.id)} />
      )}
      {conectando && <Compatibles e={e} />}
      {pe && (
        <mesh position={local(e.modelo, pe.cara, pe.x, pe.y, 3)} raycast={nulo as never}>
          <boxGeometry args={[(pe.w + 5) * MM, (pe.h + 5) * MM, 0.004]} />
          <meshBasicMaterial color="#0f62fe" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      )}
      {elegido && (
        <lineSegments position={[0, 0, -fondo / 2]} raycast={nulo as never}>
          <edgesGeometry args={[new THREE.BoxGeometry(ancho + 0.006, alto + 0.004, fondo + 0.02)]} />
          <lineBasicMaterial color="#0f62fe" />
        </lineSegments>
      )}
    </group>
  )
})

/** Marca en verde los puertos libres a los que puede ir el cable que se está tendiendo. */
function Compatibles({ e }: { e: Equipo }) {
  const p = useCpd((s) => s.p)
  const modo = useCpd((s) => s.modo)
  const ref = useRef<THREE.InstancedMesh>(null)
  const lista = useMemo(() => {
    if (modo?.hacer !== 'conectar') return []
    const a = puertoDe(p, modo.desde)
    if (!a) return []
    const ocupados = new Set(p.cables.flatMap((c) => [c.a, c.b]).flatMap((x) => (x?.equipo === e.id ? [x.puerto] : [])))
    return montar(e).puertos.filter((q) => !incompatibles(a, q) && !ocupados.has(q.id) && !(modo.desde.equipo === e.id && modo.desde.puerto === q.id))
  }, [p, modo, e])
  useLayoutEffect(() => colocarCajas(ref.current, e.modelo, lista.map((q) => zonaPuerto(q, 1.2, 1, 2.4))), [lista, e.modelo])
  return lista.length ? <instancedMesh key={lista.length} ref={ref} args={[CUBO, LIBRE, lista.length]} raycast={nulo as never} /> : null
}
