import { memo, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import type { Cable, Proyecto } from '../tipos'
import { useCpd } from '../estado'
import { colorCable, GROSOR, punta, trazado } from './geometria'
import { esClic } from './Equipo3D'

export const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const nada = (() => null) as never
const VACIO = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })

const Cable3D = memo(function Cable3D({ c, p, estado }: { c: Cable; p: Proyecto; estado: 'normal' | 'elegido' | 'tenue' }) {
  const ea = p.equipos.find((e) => e.id === c.a.equipo)
  const eb = c.b && p.equipos.find((e) => e.id === c.b!.equipo)
  const g = useMemo(() => {
    const curva = trazado(p, c)
    if (!curva) return null
    const n = Math.min(160, 16 + Math.round(curva.getLength() * 45))
    const r = GROSOR[c.tipo]
    const centro = curva.points.length > 6 ? new THREE.CatmullRomCurve3(curva.points.slice(2, -2), false, 'centripetal') : curva
    return {
      fino: new THREE.TubeGeometry(curva, n, r, 7), grueso: new THREE.TubeGeometry(curva, n, r * 1.4, 8),
      tacto: new THREE.TubeGeometry(centro, Math.ceil(n / 2), 0.006, 4),
      puntas: [punta(p, c.a.equipo, c.a.puerto), c.b && punta(p, c.b.equipo, c.b.puerto)].filter((x) => !!x),
    }
    // Solo depende de lo que mueve este cable, no de todo el proyecto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, ea, eb, p.racks])
  useEffect(() => () => { g?.fino.dispose(); g?.grueso.dispose(); g?.tacto.dispose() }, [g])
  if (!g) return null
  const color = colorCable(c)
  const material = <meshStandardMaterial key={estado} color={color} roughness={0.5} transparent={estado === 'tenue'} opacity={estado === 'tenue' ? 0.1 : 1} depthWrite={estado !== 'tenue'}
    emissive={color} emissiveIntensity={estado === 'elegido' ? 0.3 : 0.04} />
  return (
    <group>
      <mesh geometry={estado === 'elegido' ? g.grueso : g.fino} raycast={nada}>{material}</mesh>
      <mesh geometry={g.tacto} material={VACIO}
        onPointerMove={(e) => { e.stopPropagation(); const s = useCpd.getState().sobre; if (!s || !('cable' in s) || s.cable !== c.id) useCpd.setState({ sobre: { cable: c.id } }) }}
        onPointerOut={() => useCpd.setState({ sobre: null })}
        onClick={(e) => { if (esClic(e) && !useCpd.getState().modo) { e.stopPropagation(); useCpd.getState().elegir({ de: 'cable', id: c.id }) } }} />
      {g.puntas.map((q, i) => (
        <mesh key={i} position={q!.pos.clone().addScaledVector(q!.dir, 0.009)} raycast={nada}>
          <boxGeometry args={c.tipo === 'corriente' ? [0.02, 0.015, 0.026] : [0.0085, 0.0072, 0.02]} />{material}
        </mesh>
      ))}
    </group>
  )
})

/** Una luz que recorre el cable elegido para ver por dónde va. */
function Pulso({ c }: { c: Cable }) {
  const p = useCpd((s) => s.p)
  const ref = useRef<THREE.Mesh>(null)
  const curva = useMemo(() => trazado(p, c), [p, c])
  const invalidar = useThree((s) => s.invalidate)
  const quieto = useMemo(sinMovimiento, [])
  const t = useRef(0)
  useEffect(() => { if (!quieto) invalidar() }, [quieto, invalidar])
  useFrame((_, d) => {
    if (!curva || !ref.current || quieto) return
    t.current = (t.current + Math.min(d, 0.05) / Math.max(1.2, curva.getLength() * 0.9)) % 1
    ref.current.position.copy(curva.getPointAt(t.current))
    invalidar()
  })
  if (!curva || quieto) return null
  return <mesh ref={ref} raycast={nada}><sphereGeometry args={[0.009, 16, 12]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
}

export function Cables3D({ visibles }: { visibles: Set<Cable['tipo']> }) {
  const p = useCpd((s) => s.p)
  const sel = useCpd((s) => s.sel)
  const propio = (c: Cable) =>
    sel?.de === 'cable' ? sel.id === c.id
      : sel?.de === 'equipo' ? c.a.equipo === sel.id || c.b?.equipo === sel.id
        : sel?.de === 'puerto' ? [c.a, c.b].some((x) => x && x.equipo === sel.equipo && x.puerto === sel.puerto) : false
  const hay = p.cables.some(propio)
  const elegido = sel?.de === 'cable' ? p.cables.find((c) => c.id === sel.id) : undefined
  return (
    <>
      {p.cables.map((c) => {
        const mio = propio(c)
        if (!visibles.has(c.tipo) && !mio) return null
        return <Cable3D key={c.id} c={c} p={p} estado={mio ? 'elegido' : hay ? 'tenue' : 'normal'} />
      })}
      {elegido && <Pulso key={elegido.id} c={elegido} />}
    </>
  )
}
