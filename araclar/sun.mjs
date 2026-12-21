/* Derlenmiş uygulamayı bu bilgisayarda açar (yalnız 127.0.0.1): node araclar/sun.mjs <klasör> <port> */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'

const kok = resolve(process.argv[2] ?? 'dist')
const port = Number(process.argv[3] ?? 4300)
const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' }

createServer(async (istek, yanit) => {
  try {
    const yol = decodeURIComponent(new URL(istek.url, 'http://x').pathname)
    let dosya = normalize(join(kok, yol))
    if (dosya !== kok && !dosya.startsWith(kok + sep)) return yanit.writeHead(403).end()
    const var_ = await stat(dosya).then((s) => s.isFile(), () => false)
    if (!var_) {
      if (extname(yol)) return yanit.writeHead(404).end()
      dosya = join(kok, 'index.html') // sayfa adresleri uygulamanın kendisine gider
    }
    yanit.writeHead(200, { 'content-type': TUR[extname(dosya)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(await readFile(dosya))
  } catch {
    yanit.writeHead(500).end()
  }
}).listen(port, '127.0.0.1', () => console.log(`Hazır: http://127.0.0.1:${port}`))
