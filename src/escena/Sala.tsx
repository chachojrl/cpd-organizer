import { Environment, Lightformer } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { altoModelo, modelo, U } from '../catalogo'
import { useCpd } from '../estado'
import type { Cable, Equipo, Proyecto } from '../tipos'
import { Cables3D } from './Cables3D'
import { Camara } from './Camara'
import { Colocar } from './Colocar'
import { Equipo3D, esClic } from './Equipo3D'
import { MM, RACK, sitioDe, xHueco } from './geometria'
import { cinta } from './pintura'
import { Rack3D } from './Rack3D'

function Suelo() {
  const mapa = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#d3d9dc'; g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(80,95,105,${Math.random() * 0.12})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2) }
    g.strokeStyle = '#aab3b8'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(50, 50); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return t
  }, [])
  return <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={(() => null) as never}><planeGeometry args={[30, 30]} /><meshStandardMaterial map={mapa} roughness={0.75} metalness={0} /></mesh>
}

/** Nombres junto al margen del rack, alineados como en un esquema de armario. */
function Cintas({ p, e }: { p: Proyecto; e: Equipo }) {
  const c = cinta(e.nombre, e.verificado)
  const s = sitioDe(p, e)
  if (!s) return null
  const elegir = { onClick: (ev: Parameters<typeof esClic>[0]) => { if (esClic(ev) && !useCpd.getState().modo) { ev.stopPropagation(); useCpd.getState().elegir({ de: 'equipo', id: e.id }) } } }
  const k = e.montaje.en === 'rack' ? 2.1 : 1.6
  const plano = <><planeGeometry args={[c.ancho * k * MM, c.alto * k * MM]} /><meshBasicMaterial map={c.tex} toneMapped={false} /></>
  if (e.montaje.en === 'suelo') return <mesh position={[s.pos.x, s.pos.y + (altoModelo(modelo(e.modelo)) * MM) / 2 + 0.03, s.pos.z - modelo(e.modelo).fondo * MM]} rotation={[0, Math.PI, 0]} scale={3} {...elegir}>{plano}</mesh>
  if (e.montaje.en === 'lateral') return <mesh position={[s.pos.x, s.pos.y + 0.262, RACK.espalda - 0.092]} rotation={[0, Math.PI, 0]} {...elegir}>{plano}</mesh>
  const x = 0.252 + (c.ancho * k * MM) / 2
  const y = s.pos.y + ((modelo(e.modelo).alturaU - 1) * U * MM) / 2
  return (
    <>
      <mesh position={[s.pos.x - x, y, RACK.frente + 0.006]} {...elegir}>{plano}</mesh>
      <mesh position={[s.pos.x + x, y, RACK.espalda - 0.09]} rotation={[0, Math.PI, 0]} {...elegir}>{plano}</mesh>
    </>
  )
}

export function Sala({ visibles }: { visibles: Set<Cable['tipo']> }) {
  const p = useCpd((s) => s.p)
  const sel = useCpd((s) => s.sel)
  const modo = useCpd((s) => s.modo)
  const cx = xHueco(p.racks.length / 2)
  return (
    <Canvas frameloop="demand" shadows dpr={[1, 2]} camera={{ fov: 35, near: 0.02, far: 40, position: [cx, 1.6, -5] }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onPointerMissed={(e) => { if (e.type === 'click' && !useCpd.getState().modo) useCpd.getState().elegir(null) }}
      style={{ cursor: modo ? 'crosshair' : undefined }}>
      <color attach="background" args={['#e4e9ec']} />
      <fog attach="fog" args={['#e4e9ec', 9, 18]} />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#9aa5ac']} />
        {[-3, 0, 3].map((x) => <Lightformer key={x} intensity={3.5} position={[x, 4, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.6, 8, 1]} />)}
        <Lightformer intensity={1.6} position={[0, 1.5, -6]} scale={[12, 3, 1]} />
        <Lightformer intensity={1.6} position={[0, 1.5, 6]} rotation={[0, Math.PI, 0]} scale={[12, 3, 1]} />
      </Environment>
      <ambientLight intensity={0.35} />
      <directionalLight position={[cx + 2, 5, -4]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}>
        <orthographicCamera attach="shadow-camera" args={[-5, 5, 5, -5, 0.1, 16]} />
      </directionalLight>
      <directionalLight position={[cx - 2, 4, 5]} intensity={1.1} />
      <Suelo />
      {p.racks.map((r) => <Rack3D key={r.id} r={r} elegido={sel?.de === 'rack' && sel.id === r.id} />)}
      <Equipos />
      {p.equipos.map((e) => <Cintas key={e.id} p={p} e={e} />)}
      <Cables3D visibles={visibles} />
      <Colocar />
      <Camara />
    </Canvas>
  )
}

function Equipos() {
  const p = useCpd((s) => s.p)
  const sel = useCpd((s) => s.sel)
  const modo = useCpd((s) => s.modo)
  const sitios = useMemo(() => new Map(p.equipos.map((e) => [e.id, sitioDe(p, e)])), [p])
  const origen = modo?.hacer === 'conectar' ? modo.desde : null
  return p.equipos.map((e) => {
    const s = sitios.get(e.id)
    if (!s) return null
    const pu = sel?.de === 'puerto' && sel.equipo === e.id ? sel.puerto : origen?.equipo === e.id ? origen.puerto : null
    return <Equipo3D key={e.id} e={e} s={s} elegido={sel?.de === 'equipo' && sel.id === e.id} puertoElegido={pu} conectando={!!origen} />
  })
}
