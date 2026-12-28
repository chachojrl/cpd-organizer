import { useMemo, useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { altoModelo, modelo, U } from '../catalogo'
import { huecosLibres } from '../datos/nuevo'
import { huecosSuelo, lateralesLibres, useCpd } from '../estado'
import type { Montaje } from '../tipos'
import { altoRack, MM, RACK, sitio, xHueco } from './geometria'
import { esClic } from './Equipo3D'

/** Mientras se coloca o mueve algo: huecos posibles y silueta del equipo. */
export function Colocar() {
  const p = useCpd((s) => s.p)
  const modo = useCpd((s) => s.modo)
  const soltar = useCpd((s) => s.soltar)
  const [m, setM] = useState<Montaje | null>(null)
  const equipo = modo?.hacer === 'mover' ? p.equipos.find((e) => e.id === modo.equipo) : undefined
  const id = modo?.hacer === 'colocar' ? modo.modelo : equipo?.modelo
  const md = id ? modelo(id) : null
  const racks = useMemo(() => (md && !md.suelo ? p.racks.map((r) => ({ r, libres: huecosLibres(p, r.id, md.alturaU, equipo?.id) })) : []), [p, md, equipo])
  if (!md) return null

  const s = m && sitio(p, md.id, m, equipo?.girado ?? !!md.girado)
  const enRack = (e: ThreeEvent<PointerEvent | MouseEvent>, rack: string, libres: number[]): Montaje | null => {
    const u = Math.round((e.point.y - RACK.base) / (U * MM) - md.alturaU / 2 + 1)
    const cerca = libres.reduce<number | null>((a, b) => (a === null || Math.abs(b - u) < Math.abs(a - u) ? b : a), null)
    return cerca === null ? null : { en: 'rack', rack, u: cerca }
  }
  return (
    <>
      {racks.flatMap(({ r, libres }) => [RACK.frente + 0.02, RACK.espalda - 0.1].map((z) => (
        <mesh key={r.id + z} position={[xHueco(r.hueco), altoRack(r.alturaU) / 2, z]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}
          onPointerMove={(e) => { e.stopPropagation(); setM(enRack(e, r.id, libres)) }} onPointerOut={() => setM(null)}
          onClick={(e) => { const x = enRack(e, r.id, libres); if (esClic(e) && x) { e.stopPropagation(); soltar(x) } }}>
          <planeGeometry args={[0.5, altoRack(r.alturaU)]} /><meshBasicMaterial color="#22c55e" transparent opacity={0.05} depthWrite={false} />
        </mesh>
      )))}
      {md.lateral && lateralesLibres(p, equipo?.id).map((l) => {
        const q = sitio(p, md.id, l, true)!
        const activo = JSON.stringify(m) === JSON.stringify(l)
        return (
          <mesh key={JSON.stringify(l)} position={[q.pos.x, q.pos.y, RACK.espalda - 0.09]} onPointerMove={(e) => { e.stopPropagation(); setM(l) }} onPointerOut={() => setM(null)}
            onClick={(e) => { if (esClic(e)) { e.stopPropagation(); soltar(l) } }}>
            <boxGeometry args={[0.055, 0.46, 0.01]} /><meshBasicMaterial color="#22c55e" transparent opacity={activo ? 0.7 : 0.25} depthWrite={false} />
          </mesh>
        )
      })}
      {md.suelo && huecosSuelo(p, equipo?.id).map((h) => (
        <mesh key={h} position={[xHueco(h), 0.02, 0]} onPointerMove={(e) => { e.stopPropagation(); setM({ en: 'suelo', hueco: h }) }} onPointerOut={() => setM(null)}
          onClick={(e) => { if (esClic(e)) { e.stopPropagation(); soltar({ en: 'suelo', hueco: h }) } }}>
          <boxGeometry args={[0.66, 0.02, 1.05]} /><meshBasicMaterial color="#22c55e" transparent opacity={0.4} />
        </mesh>
      ))}
      {s && (
        <group position={s.pos} rotation={s.giro}>
          <mesh position={[0, 0, (-md.fondo * MM) / 2]} raycast={(() => null) as never}>
            <boxGeometry args={[md.ancho * MM + 0.045, altoModelo(md) * MM, md.fondo * MM + 0.03]} />
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.4} transparent opacity={0.75} />
          </mesh>
        </group>
      )}
    </>
  )
}
