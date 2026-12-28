import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-sans-condensed/latin-500.css'
import '@fontsource/ibm-plex-sans-condensed/latin-600.css'
import '@fontsource/ibm-plex-sans-condensed/latin-700.css'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { hojasDemo } from './datos/demo'
import { borradorDesdeExcel } from './datos/importar'
import { cargarGuardado, useCpd } from './estado'
import './estilos.css'

const guardado = cargarGuardado()
useCpd.getState().abrir(guardado ?? { ...borradorDesdeExcel(hojasDemo), nombre: 'CPD de ejemplo' })

// Las etiquetas 3D se dibujan en un canvas: la letra tiene que estar cargada antes.
Promise.all([500, 600, 700].map((w) => document.fonts.load(`${w} 20px "IBM Plex Sans Condensed"`)))
  .finally(() => createRoot(document.getElementById('root')!).render(<App />))
