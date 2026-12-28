import { useEffect, useState } from 'react'
import { useCpd } from './estado'
import { Sala } from './escena/Sala'
import type { Cable } from './tipos'
import { Barra } from './ui/Barra'
import { Catalogo } from './ui/Catalogo'
import { Ficha } from './ui/Ficha'
import { Mandos } from './ui/Mandos'
import { Revisar } from './ui/Revisar'
import { TablaIps } from './ui/TablaIps'

export function App() {
  const vista = useCpd((s) => s.vista)
  const sel = useCpd((s) => s.sel)
  const aviso = useCpd((s) => s.aviso)
  const [catalogo, setCatalogo] = useState(() => window.innerWidth > 900)
  const [visibles, setVisibles] = useState(() => new Set<Cable['tipo']>(['fibra', 'cobre', 'dac', 'corriente']))

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const s = useCpd.getState()
      const escribe = (e.target as HTMLElement).closest('input, textarea, select, dialog')
      if (e.key === 'Escape' && !escribe) { if (s.modo) s.ponerModo(null); else s.elegir(null) }
      if (escribe || !(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z') { e.preventDefault(); if (e.shiftKey) s.rehacer(); else s.deshacer() }
      if (k === 'y') { e.preventDefault(); s.rehacer() }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => useCpd.setState({ aviso: null }), 6000)
    return () => clearTimeout(t)
  }, [aviso])

  return (
    <div className="app">
      <Barra />
      <main className="zona">
        {/* La escena sigue montada al cambiar de vista para no perder la cámara. */}
        <div className="sala" hidden={vista !== 'sala'}>
          {catalogo && <Catalogo cerrar={() => setCatalogo(false)} />}
          <div className="escena">
            <Sala visibles={visibles} />
            <Mandos visibles={visibles} setVisibles={setVisibles} catalogo={catalogo} abrirCatalogo={() => setCatalogo(true)} />
          </div>
          {sel && <Ficha key={JSON.stringify(sel)} />}
        </div>
        {vista === 'ips' && <TablaIps />}
        {vista === 'revisar' && <Revisar />}
      </main>
      <div className="avisos" role="status">{aviso && <p>{aviso.texto}</p>}</div>
    </div>
  )
}
