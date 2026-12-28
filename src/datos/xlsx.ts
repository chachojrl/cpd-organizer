import { strFromU8, unzipSync } from 'fflate'

export interface Celda {
  v: string
  /** Color de relleno: rgb o tema/matiz. Solo sirve para compararlo con la leyenda. */
  relleno?: string
}
export interface HojaCalculo {
  nombre: string
  /** filas[f][c], ambos desde 0; las celdas vacías quedan sin definir. */
  filas: (Celda | undefined)[][]
}

const columna = (ref: string) => {
  let n = 0
  for (const ch of ref) {
    const k = ch.charCodeAt(0) - 64
    if (k < 1 || k > 26) break
    n = n * 26 + k
  }
  return n - 1
}

/** Lee valores y rellenos de un .xlsx en el propio navegador. Los comentarios no se leen nunca. */
export function leerXlsx(datos: Uint8Array): HojaCalculo[] {
  const zip = unzipSync(datos, { filter: (f) => /^xl\/(workbook|styles|sharedStrings|_rels\/|worksheets\/sheet)/.test(f.name) })
  const xml = (ruta: string) => {
    const b = zip[ruta]
    return b ? new DOMParser().parseFromString(strFromU8(b), 'application/xml') : null
  }
  const lista = (d: Document | Element | null, etiqueta: string) => (d ? Array.from(d.getElementsByTagName(etiqueta)) : [])
  const libro = xml('xl/workbook.xml')
  if (!libro) throw new Error('El archivo no es un Excel .xlsx válido.')

  const cadenas = lista(xml('xl/sharedStrings.xml'), 'si').map((si) =>
    lista(si, 't').filter((t) => t.parentElement?.tagName !== 'rPh').map((t) => t.textContent ?? '').join(''))

  const estilos = xml('xl/styles.xml')
  const rellenos = lista(lista(estilos, 'fills')[0] ?? null, 'fill').map((f) => {
    const c = f.getElementsByTagName('fgColor')[0]
    if (!c) return undefined
    return c.getAttribute('rgb') ?? (c.hasAttribute('theme') ? `t${c.getAttribute('theme')}/${Number(c.getAttribute('tint') ?? 0).toFixed(2)}` : undefined)
  })
  const xfs = lista(lista(estilos, 'cellXfs')[0] ?? null, 'xf').map((x) => rellenos[Number(x.getAttribute('fillId') ?? 0)])

  const destinos = new Map(lista(xml('xl/_rels/workbook.xml.rels'), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target') ?? '']))
  return lista(libro, 'sheet').map((s) => {
    const id = s.getAttribute('r:id')
    const ruta = (destinos.get(id) ?? '').replace(/^\/?(xl\/)?/, 'xl/')
    const filas: HojaCalculo['filas'] = []
    for (const c of lista(xml(ruta), 'c')) {
      const ref = c.getAttribute('r') ?? ''
      const f = Number(ref.replace(/^[A-Z]+/, '')) - 1
      if (!(f >= 0)) continue
      const bruto = c.getElementsByTagName('v')[0]?.textContent ?? ''
      const v = c.getAttribute('t') === 's' ? (cadenas[Number(bruto)] ?? '') : c.getAttribute('t') === 'inlineStr' ? lista(c, 't').map((t) => t.textContent ?? '').join('') : bruto
      const relleno = xfs[Number(c.getAttribute('s') ?? 0)]
      if (v === '' && !relleno) continue
      ;(filas[f] ??= [])[columna(ref)] = { v, relleno }
    }
    return { nombre: s.getAttribute('name') ?? '', filas: Array.from(filas, (x) => x ?? []) }
  })
}
