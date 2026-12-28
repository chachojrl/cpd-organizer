import { useId, useState } from 'react'

/** Campo de texto que guarda al salir o con Intro, para que cada edición sea un solo paso de deshacer. */
export function Campo({ nombre, valor, guardar, largo, lista, pista }: { nombre: string; valor: string; guardar: (v: string) => void; largo?: boolean; lista?: string; pista?: string }) {
  const id = useId()
  const [previo, setPrevio] = useState(valor)
  const [v, setV] = useState(valor)
  if (previo !== valor) { setPrevio(valor); setV(valor) }
  const fin = () => { if (v !== valor) guardar(v) }
  const comun = { id, value: v, placeholder: pista, onBlur: fin }
  return (
    <div className="campo">
      <label htmlFor={id}>{nombre}</label>
      {largo ? <textarea rows={2} {...comun} onChange={(e) => setV(e.target.value)} />
        : <input {...comun} list={lista} autoComplete="off" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') fin() }} />}
    </div>
  )
}
