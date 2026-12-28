import { memo } from 'react'
import * as THREE from 'three'
import { U } from '../catalogo'
import type { Rack } from '../tipos'
import { useCpd } from '../estado'
import { altoRack, MM, RACK, xHueco } from './geometria'
import { cinta, regla } from './pintura'
import { esClic } from './Equipo3D'

const ACERO = new THREE.MeshStandardMaterial({ color: '#24282b', roughness: 0.55, metalness: 0.5 })
const LATERAL = new THREE.MeshStandardMaterial({ color: '#2c3135', roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
const CUBO = new THREE.BoxGeometry(1, 1, 1)
const nada = (() => null) as never

export const Rack3D = memo(function Rack3D({ r, elegido }: { r: Rack; elegido: boolean }) {
  const h = altoRack(r.alturaU)
  const hu = r.alturaU * U * MM
  const zc = (RACK.frente + RACK.espalda) / 2
  const x = RACK.ancho / 2 - 0.018
  const barra = (k: string, pos: [number, number, number], esc: [number, number, number]) => <mesh key={k} geometry={CUBO} material={ACERO} position={pos} scale={esc} raycast={nada} castShadow />
  const c = cinta(r.nombre, true, 40)
  return (
    <group position={[xHueco(r.hueco), 0, 0]}>
      {[-x, x].flatMap((px) => [RACK.frente - 0.02, RACK.espalda + 0.02].map((pz) => barra(`c${px}${pz}`, [px, h / 2, pz], [0.036, h, 0.036])))}
      {[-0.254, 0.254].flatMap((px) => [RACK.delante - 0.004, RACK.detras + 0.004].map((pz) => barra(`m${px}${pz}`, [px, h / 2, pz], [0.03, h - 0.06, 0.004])))}
      {[0.035, h - 0.02].map((y) => barra(`t${y}`, [0, y, zc], [RACK.ancho, 0.04, RACK.fondo]))}
      {[-RACK.ancho / 2, RACK.ancho / 2].map((px) => (
        <mesh key={px} position={[px, h / 2, zc]} rotation={[0, Math.PI / 2, 0]} material={LATERAL} raycast={nada}><planeGeometry args={[RACK.fondo - 0.08, h - 0.08]} /></mesh>
      ))}
      {[[0.258, RACK.delante + 0.001, 0], [-0.258, RACK.delante + 0.001, 0], [0.258, RACK.detras - 0.001, Math.PI], [-0.258, RACK.detras - 0.001, Math.PI]].map(([px, pz, g]) => (
        <mesh key={`${px}${pz}`} position={[px, RACK.base + hu / 2, pz]} rotation={[0, g, 0]} raycast={nada}>
          <planeGeometry args={[0.02, hu]} /><meshStandardMaterial map={regla(r.alturaU)} roughness={0.8} />
        </mesh>
      ))}
      {[[RACK.frente + 0.003, 0], [RACK.espalda - 0.003, Math.PI]].map(([pz, g]) => (
        <mesh key={pz} position={[0, h + 0.032, pz]} rotation={[0, g, 0]}
          onClick={(e) => { if (esClic(e) && !useCpd.getState().modo) { e.stopPropagation(); useCpd.getState().elegir({ de: 'rack', id: r.id }) } }}>
          <planeGeometry args={[c.ancho * 1.4 * MM, c.alto * 1.4 * MM]} /><meshBasicMaterial map={c.tex} color={elegido ? '#a9c7ff' : '#ffffff'} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
})
