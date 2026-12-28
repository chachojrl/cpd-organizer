export type Cara = 'frontal' | 'trasera'
export type TipoPuerto = 'rj45' | 'sfp' | 'qsfp' | 'c13' | 'c14' | 'c19' | 'usb'
export type Familia = 'fibra' | 'red' | 'corriente' | 'usb'

/** `gestion` marca los puertos de administración (HMC, BMC, consola). */
export interface Puerto {
  id: string
  tipo: TipoPuerto
  cara: Cara
  /** Centro del conector en mm, desde la esquina superior izquierda de su cara. */
  x: number
  y: number
  w: number
  h: number
  uso: 'fc' | 'eth' | 'gestion' | 'corriente' | 'usb'
}

export type Montaje =
  | { en: 'rack'; rack: string; u: number }
  | { en: 'lateral'; rack: string; lado: 'izq' | 'der'; zona: 'arriba' | 'abajo' }
  | { en: 'suelo'; hueco: number }

export interface ConfigPuerto {
  etiqueta?: string
  vlan?: string
  direccion?: string
  notas?: string
}

/** Partición lógica (LPAR) que corre en un Power. */
export interface Particion {
  nombre: string
  sistema: string
  activa: boolean
  /** Solo si no está simplemente encendida o apagada. */
  estado?: string
  ip?: string
}

export interface Equipo {
  id: string
  modelo: string
  nombre: string
  montaje: Montaje
  /** Montado al revés: su cara frontal mira a la parte trasera del rack. */
  girado: boolean
  /** Tarjeta instalada en cada ranura; si falta la clave se usa la del modelo. */
  tarjetas: Record<string, string>
  puertos: Record<string, ConfigPuerto>
  ips: string[]
  serie: string
  responsable: string
  notas: string
  verificado: boolean
  particiones?: Particion[]
}

export interface Rack {
  id: string
  nombre: string
  hueco: number
  alturaU: number
}

export type TipoCable = 'fibra' | 'cobre' | 'dac' | 'corriente'

export interface Extremo {
  equipo: string
  puerto: string
}

export interface Cable {
  id: string
  a: Extremo
  /** null: el otro extremo no se conoce todavía; `destino` guarda la pista. */
  b: Extremo | null
  destino?: string
  tipo: TipoCable
  color?: string
  etiqueta: string
  notas: string
  verificado: boolean
}

export type EstadoIp = 'usada' | 'libre' | 'reservada' | 'retirada'

export interface FilaIp {
  ip: string
  hoja: string
  fila: number
  nombre: string
  equipo: string
  hostname: string
  responsable: string
  entorno: string
  estado: EstadoIp
}

export interface RespuestaPing {
  responde: boolean
  ms: number | null
  cuando: string
}

export interface Proyecto {
  version: 1
  nombre: string
  racks: Rack[]
  equipos: Equipo[]
  cables: Cable[]
  ips: FilaIp[]
  ping: Record<string, RespuestaPing>
}
