import { CameraControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { altoModelo, modelo, montar } from '../catalogo'
import { useCpd } from '../estado'
import { MM, sitioDe, trazado, xHueco } from './geometria'
import { sinMovimiento } from './Cables3D'

export function Camara() {
  const ref = useRef<CameraControls>(null)
  const orden = useCpd((s) => s.orden)
  const invalidar = useThree((s) => s.invalidate)
  const estado = useThree((s) => s.get)
  const viaje = useRef<{ curva: THREE.CatmullRomCurve3; t: number; dura: number; inverso: boolean; lado: number } | null>(null)

  useEffect(() => {
    // Abrir la ficha estrecha la escena: se espera a que tenga su tamaño nuevo.
    let marco = requestAnimationFrame(() => { marco = requestAnimationFrame(mover) })
    return () => cancelAnimationFrame(marco)

    function mover() {
    const c = ref.current
    if (!c || !orden) return
    const { p } = useCpd.getState()
    // El tamaño que guarda la escena llega tarde; el del elemento es el bueno.
    const caja = estado().gl.domElement.closest('.escena')
    const aspecto = caja && caja.clientHeight ? caja.clientWidth / caja.clientHeight : 1
    const suave = !sinMovimiento()
    viaje.current = null
    const tan = Math.tan((35 / 2) * (Math.PI / 180))
    if (orden.a === 'sala') {
      const h = [...p.racks.map((r) => r.hueco), ...p.equipos.flatMap((e) => (e.montaje.en === 'suelo' ? [e.montaje.hueco] : []))]
      const [min, max] = h.length ? [Math.min(...h), Math.max(...h)] : [0, 0]
      const cx = xHueco((min + max) / 2)
      const ancho = xHueco(max - min) + 1.15
      const d = Math.max(ancho / 2 / tan / aspecto, 1.3 / tan) + 0.7
      const s = orden.cara === 'trasera' ? -1 : 1
      void c.setLookAt(cx + s * d * 0.16, 1.55, s * d, cx, 1.04, 0, suave)
    } else if (orden.a === 'equipo') {
      const e = p.equipos.find((x) => x.id === orden.id)
      const s = e && sitioDe(p, e)
      if (!e || !s) return
      const m = modelo(e.modelo)
      const cara = orden.cara ?? (montar(e).puertos.filter((q) => q.cara === 'trasera').length > montar(e).puertos.length / 2 ? 'trasera' : 'frontal')
      const dir = new THREE.Vector3(0, 0, cara === 'frontal' ? 1 : -1).applyEuler(s.giro)
      const centro = new THREE.Vector3(0, 0, cara === 'frontal' ? 0 : -m.fondo * MM).applyEuler(s.giro).add(s.pos)
      const [w, h] = e.montaje.en === 'lateral' ? [altoModelo(m), m.ancho] : [m.ancho, altoModelo(m)]
      const d = Math.max((w * MM * 0.62) / tan / aspecto, (h * MM * 0.8) / tan, 0.3)
      const ojo = centro.clone().addScaledVector(dir, d).add(new THREE.Vector3(0, d * 0.16, 0))
      void c.setLookAt(ojo.x, ojo.y, ojo.z, centro.x, centro.y, centro.z, suave)
    } else {
      const ca = p.cables.find((x) => x.id === orden.id)
      const curva = ca && trazado(p, ca)
      if (!curva) return
      viaje.current = { curva, t: suave ? 0 : 1, dura: 1.6 + curva.getLength() * 1.1, inverso: orden.inverso, lado: 0 }
    }
    // Sin animación los controles no avisan del cambio y la escena no se repintaría.
    invalidar()
    }
  }, [orden, invalidar, estado])

  useFrame((_, d) => {
    const v = viaje.current
    if (!v || !ref.current) return
    v.t = Math.min(1, v.t + Math.min(d, 0.05) / v.dura)
    const s = v.t * v.t * (3 - 2 * v.t)
    const en = (x: number) => v.curva.getPointAt(THREE.MathUtils.clamp(v.inverso ? 1 - x : x, 0, 1))
    const q = en(s)
    const mira = en(Math.min(1, s + 0.03))
    const lado = q.z < 0 ? -1 : 1
    v.lado = v.lado === 0 ? lado : THREE.MathUtils.lerp(v.lado, lado, 0.06)
    void ref.current.setLookAt(q.x + 0.05, q.y + 0.09, q.z + v.lado * 0.42, mira.x, mira.y, mira.z, false)
    if (v.t >= 1) viaje.current = null
    invalidar()
  })

  return <CameraControls ref={ref} makeDefault minDistance={0.12} maxDistance={14} maxPolarAngle={Math.PI * 0.56} smoothTime={0.28} dollySpeed={0.6} dollyToCursor onStart={() => { viaje.current = null }} />
}
