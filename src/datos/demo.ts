import type { HojaCalculo } from './xlsx'

/** Excel ficticio con la misma forma que el real. Ninguna IP ni nombre es de verdad. */
const fila = (...v: (string | number)[]) => v.map((x) => (x === '' ? undefined : { v: String(x) }))
const vacias = (n: number) => Array.from({ length: n }, () => [])

const gris = 'demo-apagado'
const san = [
  fila('', 'demo10up', '192.0.2.253'),
  fila('', 0, 1, 2, 3, 8, 9, 10, 11, 16, 17, 18, 19),
  fila('', 'FS9110_LO_1', 'FS9110_UP_1', 'FS7200_NODE1_P1', 'esx92', 'S822L-A_1', 'FS7200_NODE2_P1', 'Dell 1_p1', 'Dell 2_p1', '', '', '', 'esx95'),
  fila('', 4, 5, 6, 7, 12, 13, 14, 15, 20, 21, 22, 23),
  fila('', '', '1124_vios1_fcs0', '', '1124_vios2_fcs0', '', '', '', '', 'SVC_1_1', '', 'ISL_1_UP', ''),
  [],
  fila('', 'demo20do', '192.0.2.254'),
  fila('', 0, 1, 2, 3, 8, 9, 10, 11, 16, 17, 18, 19),
  fila('', 'FS9110_LO_2', 'FS9110_UP_2', 'FS7200_NODE1_P2', 'esx92', 'S822L-A_2', 'FS7200_NODE2_P2', 'Dell 1_p2', 'Dell 2_p2', '', '', '', 'esx95'),
  fila('', 4, 5, 6, 7, 12, 13, 14, 15, 20, 21, 22, 23),
  fila('', '', '1124_vios2_fcs1', '', '1124_vios1_fcs1', '', '', '', '', 'SVC_1_2', '', 'ISL_1_UP', ''),
  [...Array(12), { v: '' }, { v: '', relleno: gris }, { v: 'Cable - Apagado' }],
]
san[2][9] = { v: 'V7000_C1_P1', relleno: gris }

const pares = (a: number, b: number) => Array.from({ length: (b - a) / 2 + 1 }, (_, i) => a + i * 2)
const red = [
  ...vacias(2),
  fila('', 'VDX6740', '192.0.2.95'),
  fila('', ...pares(1, 47)),
  fila('', 'esx92', '', 'TRUNK MELLANOX'),
  fila('', 'esx95', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'G7028'),
  fila('', ...pares(2, 48)),
  [],
  fila('', 'G7028'),
  fila('', ...pares(1, 23), 26, 28),
  fila('', '', '', ''),
  fila('', '', '', '', 'INTERNET', '', '', '', '', '', '', '', '', 'VDX6740'),
  fila('', ...pares(2, 24), 25, 27),
]

const cab = ['192.0.2.x/24', 'USO', 'Server', 'hostname', 'Responsable', 'Entorno', 'Consola', 'User', 'Pwd']
const direcciones = [
  fila(...cab),
  fila('192.0.2.17', 'Worker OpenShift', 'Dell PowerEdge R650-U38-R2', 'lab-bm1', 'Ana', 'OCP'),
  fila('192.0.2.18', 'Worker OpenShift', 'Dell PowerEdge R650-U37-R2', 'lab-bm2', 'Ana', 'OCP'),
  fila('192.0.2.22', 'esx92', 'esx TEC', 'esx92', 'Luis', 'ESXi', '', 'root', 'ClaveDemo01.'),
  fila('192.0.2.25', 'esx95', 'esx TEC', 'esx95', 'Luis', 'ESXi', '', 'root', 'ClaveDemo01.'),
  fila('192.0.2.30', 'vcenter', 'esx92', 'vcenter.demo.example', 'Luis', 'Gestión'),
  fila('192.0.2.31', 'grafana', 'esx95', 'grafana.demo.example', 'Ana', 'ClaveDemo01.'),
  fila('192.0.2.33', '', 'bmcAC922-1', '', '', 'Newell 1'),
  fila('192.0.2.51', 'Consola de gestión', 'HMC fisica 1', '', 'Marta', 'Gestión'),
  fila('192.0.2.76', '', '', '', '', 'PDU rack 1 arriba izqda'),
  fila('192.0.2.77', '', '', '', '', 'PDU rack 1 abajo dcha'),
  fila('192.0.2.78', '', '', '', '', 'PDU rack 2 arriba izqda'),
  fila('192.0.2.90', 'Disponible'),
  fila('192.0.2.100', 'pool DHCP'),
  fila('192.0.2.110', 'FS9110', '', '', 'Marta', 'Almacenamiento'),
  fila('192.0.2.111', 'nextcloud', 'esx95', 'nextcloud.demo.example', 'Ana', 'pw: ClaveDemo02'),
  fila('192.0.2.111', 'pruebas', 'esx92', '', 'Luis', ''),
  fila('192.0.2.112'),
  fila('192.0.2.117', 'BareMetal - iDRAC - U38 - Rack2', 'iDRAC - lab-bm1', '', 'Ana', 'http'),
  fila('192.0.2.253', 'demo10up', 'rack2-30', '', 'Marta', 'Switch SAN'),
  fila('192.0.2.254', 'demo20do', 'rack2-29', '', 'Marta', 'Switch SAN'),
]

export const hojasDemo: HojaCalculo[] = [
  { nombre: '192.0.2.x', filas: direcciones },
  { nombre: 'SAN', filas: san },
  { nombre: 'RED', filas: red },
]
