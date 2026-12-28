import { execFile } from 'node:child_process'
import type { IncomingMessage } from 'node:http'
import type { Plugin } from 'vite'

const VALIDA = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/

class SinPing extends Error {}

function ping(ip: string): Promise<{ responde: boolean; ms: number | null; cuando: string }> {
  const args = process.platform === 'win32' ? ['-n', '1', '-w', '1500', ip] : ['-c', '1', '-W', process.platform === 'darwin' ? '1500' : '2', ip]
  return new Promise((ok, mal) =>
    execFile('ping', args, { timeout: 4000 }, (error, salida) => {
      // Sin el programa ping no se sabe nada: no se puede dar la IP por caída.
      if (error && typeof error.code === 'string') return mal(new SinPing())
      // Windows termina bien aunque conteste el router con "destino inaccesible": hace falta el TTL.
      const responde = !error && /ttl=/i.test(salida)
      const ms = /[=<]\s*([\d.,]+)\s*ms/i.exec(salida)
      ok({ responde, ms: responde && ms ? Number(ms[1].replace(',', '.')) : null, cuando: new Date().toISOString() })
    }))
}

const cuerpo = (req: IncomingMessage) =>
  new Promise<string>((ok, mal) => {
    let s = ''
    req.on('data', (d) => { s += d; if (s.length > 20_000) { mal(new Error('demasiado grande')); req.destroy() } })
    req.on('end', () => ok(s)).on('error', mal)
  })

/** API local para comprobar qué IPs responden desde este ordenador (y su VPN). */
export const pluginPing = (): Plugin => ({
  name: 'ping-local',
  configureServer(server) {
    server.middlewares.use('/api/ping', async (req, res) => {
      res.setHeader('content-type', 'application/json')
      if (req.method === 'GET') return res.end('{"listo":true}')
      // Exigir JSON impide que otra web lance pings con un formulario.
      if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) { res.statusCode = 405; return res.end('{}') }
      try {
        const { ips } = JSON.parse(await cuerpo(req)) as { ips: unknown }
        if (!Array.isArray(ips) || ips.length > 50 || !ips.every((x): x is string => typeof x === 'string' && VALIDA.test(x))) throw new Error('lista no válida')
        const r = await Promise.all(ips.map(async (ip) => [ip, await ping(ip)] as const))
        res.end(JSON.stringify(Object.fromEntries(r)))
      } catch (e) { res.statusCode = e instanceof SinPing ? 500 : 400; res.end('{}') }
    })
  },
})
